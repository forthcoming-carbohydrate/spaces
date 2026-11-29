import { upgradeWebSocket } from "@hono/bun";
import { Hono } from "hono";
import type { WSContext } from "hono/ws";
import {
  decodeFrame,
  gatewayMessageSchema,
  isArrayBuffer,
} from "../src/lib/device-protocol";
import type {
  ActionResult,
  GatewayCommand,
  LiveDevice,
} from "../src/lib/device-protocol";

// In-memory state: fine for a single-process prototype.

const ACTION_TIMEOUT_MS = 90_000;

// A gateway is one connection from hardware (today, one simulator scene) that
// carries several devices. Devices are addressed by id across all gateways.
type Gateway = {
  socket: WSContext;
  devices: Map<string, LiveDevice>;
  frames: Map<string, Uint8Array<ArrayBuffer>>;
};

type Pending = {
  resolve: (r: ActionResult) => void;
  timer: Timer;
  gatewayId: string;
};

// Kept on globalThis so `bun --hot` reloads don't orphan open sockets.
const store = globalThis as typeof globalThis & {
  __gateways?: Map<string, Gateway>;
  __gatewayPending?: Map<string, Pending>;
};
store.__gateways ??= new Map();
store.__gatewayPending ??= new Map();
const gateways = store.__gateways;
const pending = store.__gatewayPending;

function gatewayFor(deviceId: string) {
  for (const [id, gateway] of gateways) {
    if (gateway.devices.has(deviceId)) {
      return { id, gateway };
    }
  }
  return undefined;
}

export function connectedDevice(deviceId: string) {
  const found = gatewayFor(deviceId);
  const device = found?.gateway.devices.get(deviceId);
  return found && device && { hub: found.id, device };
}

export function liveDevice(deviceId: string) {
  return gatewayFor(deviceId)?.gateway.devices.get(deviceId);
}

export function latestFrame(deviceId: string) {
  return gatewayFor(deviceId)?.gateway.frames.get(deviceId);
}

function settleAll(gatewayId: string, error: string) {
  for (const [id, p] of pending) {
    if (p.gatewayId === gatewayId) {
      clearTimeout(p.timer);
      pending.delete(id);
      p.resolve({ ok: false, error });
    }
  }
}

export function runAction(
  deviceId: string,
  action: string,
  args: Record<string, string | number>,
): Promise<ActionResult> {
  const found = gatewayFor(deviceId);
  if (!found) {
    return Promise.resolve({ ok: false, error: "Device is offline" });
  }
  const requestId = crypto.randomUUID();
  const command: GatewayCommand = {
    type: "action",
    requestId,
    deviceId,
    action,
    args,
  };
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      resolve({ ok: false, error: "Timed out waiting for the device" });
    }, ACTION_TIMEOUT_MS);
    pending.set(requestId, { resolve, timer, gatewayId: found.id });
    found.gateway.socket.send(JSON.stringify(command));
  });
}

export const gatewayRoutes = new Hono().get(
  "/gateway",
  upgradeWebSocket(() => {
    let gatewayId: string | null = null;
    return {
      onMessage(event, ws) {
        const gateway = gatewayId ? gateways.get(gatewayId) : undefined;
        if (typeof event.data !== "string") {
          if (gateway && isArrayBuffer(event.data)) {
            const { deviceId, jpeg } = decodeFrame(new Uint8Array(event.data));
            gateway.frames.set(deviceId, jpeg.slice());
          }
          return;
        }
        const parsed = gatewayMessageSchema.safeParse(JSON.parse(event.data));
        if (!parsed.success) {
          return;
        }
        const msg = parsed.data;
        if (msg.type === "hello") {
          gatewayId = msg.spaceId;
          const previous = gateways.get(gatewayId);
          if (previous && previous.socket.raw !== ws.raw) {
            previous.socket.close(4000, "Replaced by a newer gateway");
          }
          gateways.set(gatewayId, {
            socket: ws,
            devices: new Map(
              msg.devices.map((d) => [d.id, { ...d, state: {} }]),
            ),
            frames: new Map(),
          });
          return;
        }
        if (!gateway) {
          return;
        }
        if (msg.type === "state") {
          const device = gateway.devices.get(msg.deviceId);
          if (device) {
            device.state = { ...device.state, ...msg.state };
          }
          return;
        }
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
      },
      onClose(_event, ws) {
        if (gatewayId && gateways.get(gatewayId)?.socket.raw === ws.raw) {
          gateways.delete(gatewayId);
          settleAll(gatewayId, "Device disconnected");
        }
      },
    };
  }),
);
