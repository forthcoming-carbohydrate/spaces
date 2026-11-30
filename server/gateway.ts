import { upgradeWebSocket } from "@hono/bun";
import { Hono } from "hono";
import type { WSContext } from "hono/ws";
import {
  decodeCapture,
  GATEWAY_TAKEN,
  gatewayMessageSchema,
  isArrayBuffer,
  parseMessage,
} from "../src/lib/device-protocol";
import type {
  ActionResult,
  GatewayCommand,
  LiveDevice,
} from "../src/lib/device-protocol";

const ACTION_TIMEOUT_MS = 90_000;
const WS_OPEN = 1;
const CAPTURE_TIMEOUT_MS = 5000;

export type CaptureResult =
  | { ok: true; jpeg: Uint8Array<ArrayBuffer> }
  | { ok: false; error: string };

// A gateway is one connection from hardware (today, one simulator scene) that
// carries several devices. Devices are addressed by id across all gateways.
type Gateway = {
  socket: WSContext;
  instanceId?: string;
  devices: Map<string, LiveDevice>;
};

type Waiter =
  | { kind: "action"; resolve: (r: ActionResult) => void }
  | { kind: "capture"; resolve: (r: CaptureResult) => void };

type Pending = Waiter & { timer: Timer; gatewayId: string };

// In-memory state, fine for a single-process prototype. Kept on globalThis so
// `bun --hot` reloads don't orphan open sockets.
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

function take(requestId: string) {
  const p = pending.get(requestId);
  if (p) {
    clearTimeout(p.timer);
    pending.delete(requestId);
  }
  return p;
}

function takeFrom(gatewayId: string | null, requestId: string) {
  return pending.get(requestId)?.gatewayId === gatewayId
    ? take(requestId)
    : undefined;
}

function settleAll(gatewayId: string, error: string) {
  for (const [id, p] of pending) {
    if (p.gatewayId === gatewayId) {
      take(id)?.resolve({ ok: false, error });
    }
  }
}

function dispatch(
  deviceId: string,
  waiter: Waiter,
  command: (requestId: string) => GatewayCommand,
  timeoutMs: number,
) {
  const found = gatewayFor(deviceId);
  if (!found) {
    waiter.resolve({ ok: false, error: "Device is offline" });
    return;
  }
  const requestId = crypto.randomUUID();
  const timer = setTimeout(() => {
    take(requestId)?.resolve({
      ok: false,
      error: "Timed out waiting for the device",
    });
  }, timeoutMs);
  pending.set(requestId, { ...waiter, timer, gatewayId: found.id });
  found.gateway.socket.send(JSON.stringify(command(requestId)));
}

export function runAction(
  deviceId: string,
  action: string,
  args: Record<string, string | number>,
) {
  return new Promise<ActionResult>((resolve) => {
    dispatch(
      deviceId,
      { kind: "action", resolve },
      (requestId) => ({ type: "action", requestId, deviceId, action, args }),
      ACTION_TIMEOUT_MS,
    );
  });
}

export function captureFrame(deviceId: string) {
  return new Promise<CaptureResult>((resolve) => {
    dispatch(
      deviceId,
      { kind: "capture", resolve },
      (requestId) => ({ type: "capture", requestId, deviceId }),
      CAPTURE_TIMEOUT_MS,
    );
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
            const { requestId, jpeg } = decodeCapture(
              new Uint8Array(event.data),
            );
            const p = takeFrom(gatewayId, requestId);
            if (p?.kind === "capture") {
              p.resolve({ ok: true, jpeg: jpeg.slice() });
            } else {
              p?.resolve({ ok: false, error: "Unexpected image from device" });
            }
          }
          return;
        }
        const msg = parseMessage(gatewayMessageSchema, event.data);
        if (!msg) {
          return;
        }
        if (msg.type === "hello") {
          if (gatewayId) {
            return;
          }
          const existing = gateways.get(msg.spaceId);
          if (existing) {
            const sameGateway =
              msg.instanceId !== undefined &&
              msg.instanceId === existing.instanceId;
            if (!sameGateway && existing.socket.readyState === WS_OPEN) {
              ws.close(GATEWAY_TAKEN, "Another gateway serves this space");
              return;
            }
            gateways.delete(msg.spaceId);
            settleAll(msg.spaceId, "Device reconnected");
            existing.socket.close();
          }
          gatewayId = msg.spaceId;
          gateways.set(gatewayId, {
            socket: ws,
            instanceId: msg.instanceId,
            devices: new Map(
              msg.devices.map((d) => [d.id, { ...d, state: {} }]),
            ),
          });
          ws.send(JSON.stringify({ type: "welcome" } satisfies GatewayCommand));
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
        const p = takeFrom(gatewayId, msg.requestId);
        if (!p) {
          return;
        }
        if (!msg.ok) {
          p.resolve({ ok: false, error: msg.error ?? "Request failed" });
        } else if (p.kind === "action") {
          p.resolve({ ok: true, result: msg.result });
        } else {
          p.resolve({ ok: false, error: "The camera sent no image" });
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
