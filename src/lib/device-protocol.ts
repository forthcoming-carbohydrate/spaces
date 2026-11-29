import { z } from "zod";

// The contract between hardware in a space and the Spaces cloud.
//
// A gateway (a hub in the space; in development, the simulator in sim/) opens a
// WebSocket to /api/gateway and announces its space and devices. Devices then
// stream state and camera frames up, and the cloud sends actions down. Apps
// (and later, Claude) never talk to hardware directly: they go through the
// REST and live endpoints in server/devices.ts.

export const deviceKinds = ["camera", "sensor", "vacuum", "arm"] as const;
export type DeviceKind = (typeof deviceKinds)[number];

const paramSchema = z.object({
  type: z.enum(["string", "number"]),
  description: z.string(),
  enum: z.array(z.string()).optional(),
  optional: z.boolean().optional(),
});
export type ActionParam = z.infer<typeof paramSchema>;

// Actions are self-describing so clients can render controls (and a model can
// call them as tools) without knowing the device in advance.
export const actionSchema = z.object({
  name: z.string(),
  description: z.string(),
  params: z.record(z.string(), paramSchema).default({}),
});
export type DeviceAction = z.infer<typeof actionSchema>;

export const deviceDescriptorSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(deviceKinds),
  area: z.string(),
  model: z.string(),
  // True when the device streams camera frames.
  video: z.boolean().default(false),
  actions: z.array(actionSchema).default([]),
});
export type DeviceDescriptor = z.infer<typeof deviceDescriptorSchema>;

const stateSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
);
export type DeviceState = z.infer<typeof stateSchema>;

export const actionResultSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), result: stateSchema.optional() }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export type ActionResult = z.infer<typeof actionResultSchema>;

// Gateway -> cloud.
export const gatewayMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("hello"),
    spaceId: z.string(),
    devices: z.array(deviceDescriptorSchema),
  }),
  z.object({
    type: z.literal("state"),
    deviceId: z.string(),
    state: stateSchema,
  }),
  z.object({
    type: z.literal("result"),
    requestId: z.string(),
    ok: z.boolean(),
    result: stateSchema.optional(),
    error: z.string().optional(),
  }),
]);
export type GatewayMessage = z.infer<typeof gatewayMessageSchema>;

// Cloud -> gateway.
export const gatewayCommandSchema = z.object({
  type: z.literal("action"),
  requestId: z.string(),
  deviceId: z.string(),
  action: z.string(),
  args: z.record(z.string(), z.union([z.string(), z.number()])),
});
export type GatewayCommand = z.infer<typeof gatewayCommandSchema>;

// Cloud -> app, over /api/spaces/:spaceId/live.
const liveDeviceSchema = deviceDescriptorSchema.extend({ state: stateSchema });
export type LiveDevice = z.infer<typeof liveDeviceSchema>;

export const liveMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("devices"),
    online: z.boolean(),
    devices: z.array(liveDeviceSchema),
  }),
  z.object({
    type: z.literal("state"),
    deviceId: z.string(),
    state: stateSchema,
  }),
]);
export type LiveMessage = z.infer<typeof liveMessageSchema>;

// `instanceof ArrayBuffer`, but realm-independent.
export function isArrayBuffer(value: unknown): value is ArrayBuffer {
  return Object.prototype.toString.call(value) === "[object ArrayBuffer]";
}

// Camera frames travel as binary messages in both directions:
// [1 byte: id length][device id, utf-8][JPEG bytes].
export function encodeFrame(deviceId: string, jpeg: Uint8Array) {
  const id = new TextEncoder().encode(deviceId);
  const out = new Uint8Array(1 + id.length + jpeg.length);
  out[0] = id.length;
  out.set(id, 1);
  out.set(jpeg, 1 + id.length);
  return out;
}

export function decodeFrame(data: ArrayBuffer | Uint8Array<ArrayBuffer>) {
  const bytes = ArrayBuffer.isView(data) ? data : new Uint8Array(data);
  const len = bytes[0] ?? 0;
  return {
    deviceId: new TextDecoder().decode(bytes.subarray(1, 1 + len)),
    jpeg: bytes.subarray(1 + len),
  };
}
