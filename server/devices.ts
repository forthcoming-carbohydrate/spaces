import { upgradeWebSocket } from "@hono/bun";
import { Hono } from "hono";
import type { WSContext } from "hono/ws";
import { z } from "zod";
import {
  decodeFrame,
  encodeFrame,
  gatewayMessageSchema,
  isArrayBuffer,
} from "../src/lib/device-protocol";
import type {
  ActionResult,
  GatewayCommand,
  LiveDevice,
  LiveMessage,
} from "../src/lib/device-protocol";

// Device hub: the cloud side of the device protocol. Gateways (one per space)
// connect over /api/gateway; apps read and drive devices through the routes
// below. State is in memory, which is fine for a single-process prototype.

const ACTION_TIMEOUT_MS = 90_000;

type Socket = WSContext;

type SpaceHub = {
  gateway: Socket | null;
  devices: Map<string, LiveDevice>;
  frames: Map<string, Uint8Array<ArrayBuffer>>;
  viewers: Map<unknown, Socket>;
};

type Pending = {
  resolve: (r: ActionResult) => void;
  timer: Timer;
  spaceId: string;
};

// Kept on globalThis so `bun --hot` reloads don't orphan open sockets.
const store = globalThis as typeof globalThis & {
  __deviceHubs?: Map<string, SpaceHub>;
  __devicePending?: Map<string, Pending>;
};
store.__deviceHubs ??= new Map();
store.__devicePending ??= new Map();
const hubs = store.__deviceHubs;
const pending = store.__devicePending;

function hub(spaceId: string): SpaceHub {
  let h = hubs.get(spaceId);
  if (!h) {
    h = {
      gateway: null,
      devices: new Map(),
      frames: new Map(),
      viewers: new Map(),
    };
    hubs.set(spaceId, h);
  }
  return h;
}

function snapshot(h: SpaceHub): LiveMessage {
  return {
    type: "devices",
    online: h.gateway !== null,
    devices: [...h.devices.values()],
  };
}

function broadcast(
  h: SpaceHub,
  message: LiveMessage | Uint8Array<ArrayBuffer>,
) {
  const data = ArrayBuffer.isView(message) ? message : JSON.stringify(message);
  for (const viewer of h.viewers.values()) {
    viewer.send(data);
  }
}

function settleAll(spaceId: string, error: string) {
  for (const [id, p] of pending) {
    if (p.spaceId === spaceId) {
      clearTimeout(p.timer);
      pending.delete(id);
      p.resolve({ ok: false, error });
    }
  }
}

export function runAction(
  spaceId: string,
  deviceId: string,
  action: string,
  args: Record<string, string | number>,
): Promise<ActionResult> {
  const h = hubs.get(spaceId);
  if (!h?.gateway) {
    return Promise.resolve({ ok: false, error: "Space hardware is offline" });
  }
  const device = h.devices.get(deviceId);
  if (!device) {
    return Promise.resolve({ ok: false, error: `Unknown device ${deviceId}` });
  }
  if (!device.actions.some((a) => a.name === action)) {
    return Promise.resolve({
      ok: false,
      error: `${device.name} has no action "${action}"`,
    });
  }
  const requestId = crypto.randomUUID();
  const command: GatewayCommand = {
    type: "action",
    requestId,
    deviceId,
    action,
    args,
  };
  const gateway = h.gateway;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      resolve({ ok: false, error: "Timed out waiting for the device" });
    }, ACTION_TIMEOUT_MS);
    pending.set(requestId, { resolve, timer, spaceId });
    gateway.send(JSON.stringify(command));
  });
}

const argsSchema = z.record(z.string(), z.union([z.string(), z.number()]));

export const devices = new Hono()
  .get(
    "/gateway",
    upgradeWebSocket(() => {
      let spaceId: string | null = null;
      return {
        onMessage(event, ws) {
          if (typeof event.data !== "string") {
            if (!spaceId || !isArrayBuffer(event.data)) {
              return;
            }
            const bytes = new Uint8Array(event.data);
            const { deviceId, jpeg } = decodeFrame(bytes);
            const h = hub(spaceId);
            h.frames.set(deviceId, jpeg.slice());
            broadcast(h, bytes);
            return;
          }
          const parsed = gatewayMessageSchema.safeParse(JSON.parse(event.data));
          if (!parsed.success) {
            return;
          }
          const msg = parsed.data;
          if (msg.type === "hello") {
            spaceId = msg.spaceId;
            const h = hub(spaceId);
            if (h.gateway && h.gateway.raw !== ws.raw) {
              h.gateway.close(4000, "Replaced by a newer gateway");
            }
            h.gateway = ws;
            h.devices = new Map(
              msg.devices.map((d) => [d.id, { ...d, state: {} }]),
            );
            h.frames.clear();
            broadcast(h, snapshot(h));
            return;
          }
          if (!spaceId) {
            return;
          }
          const h = hub(spaceId);
          if (msg.type === "state") {
            const device = h.devices.get(msg.deviceId);
            if (device) {
              device.state = { ...device.state, ...msg.state };
              broadcast(h, {
                type: "state",
                deviceId: msg.deviceId,
                state: device.state,
              });
            }
          } else {
            const p = pending.get(msg.requestId);
            if (p) {
              clearTimeout(p.timer);
              pending.delete(msg.requestId);
              p.resolve(
                msg.ok
                  ? { ok: true, result: msg.result }
                  : { ok: false, error: msg.error ?? "Action failed" },
              );
            }
          }
        },
        onClose(_event, ws) {
          if (!spaceId) {
            return;
          }
          const h = hub(spaceId);
          if (h.gateway?.raw === ws.raw) {
            h.gateway = null;
            settleAll(spaceId, "Space hardware disconnected");
            broadcast(h, snapshot(h));
          }
        },
      };
    }),
  )
  .get(
    "/spaces/:spaceId/live",
    upgradeWebSocket((c) => {
      const h = hub(c.req.param("spaceId") ?? "");
      return {
        onOpen(_event, ws) {
          h.viewers.set(ws.raw, ws);
          ws.send(JSON.stringify(snapshot(h)));
          for (const [deviceId, jpeg] of h.frames) {
            ws.send(encodeFrame(deviceId, jpeg));
          }
        },
        onClose(_event, ws) {
          h.viewers.delete(ws.raw);
        },
      };
    }),
  )
  .get("/spaces/:spaceId/devices", (c) => {
    const h = hubs.get(c.req.param("spaceId"));
    return c.json(
      h ? snapshot(h) : { type: "devices", online: false, devices: [] },
    );
  })
  .get("/spaces/:spaceId/devices/:deviceId/snapshot.jpg", (c) => {
    const jpeg = hubs
      .get(c.req.param("spaceId"))
      ?.frames.get(c.req.param("deviceId"));
    if (!jpeg) {
      return c.notFound();
    }
    return c.body(jpeg.slice().buffer, 200, {
      "content-type": "image/jpeg",
      "cache-control": "no-store",
    });
  })
  .post("/spaces/:spaceId/devices/:deviceId/actions/:action", async (c) => {
    const body = argsSchema.safeParse(await c.req.json().catch(() => ({})));
    if (!body.success) {
      return c.json({ ok: false, error: "Invalid arguments" } as const, 400);
    }
    const { spaceId, deviceId, action } = c.req.param();
    const result = await runAction(spaceId, deviceId, action, body.data);
    return c.json(result, result.ok ? 200 : 409);
  });
