import { z } from "zod";

export const deviceKinds = [
  "camera",
  "sensor",
  "switch",
  "vacuum",
  "arm",
] as const;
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
  serialNumber: z.string(),
  firmwareVersion: z.string(),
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

export const gatewayMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("hello"),
    spaceId: z.string(),
    // Lets a gateway that reconnects replace its own stale connection.
    instanceId: z.string().optional(),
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

export const gatewayCommandSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("action"),
    requestId: z.string(),
    deviceId: z.string(),
    action: z.string(),
    args: z.record(z.string(), z.union([z.string(), z.number()])),
  }),
  // Answered with one binary capture message, or a failed result.
  z.object({
    type: z.literal("capture"),
    requestId: z.string(),
    deviceId: z.string(),
  }),
  // The server accepted the hello; the gateway's devices are online.
  z.object({ type: z.literal("welcome") }),
]);
export type GatewayCommand = z.infer<typeof gatewayCommandSchema>;

// Close code for a gateway whose space another gateway is already serving.
// The first one keeps it, so two simulators can't keep replacing each other.
export const GATEWAY_TAKEN = 4000;

export function parseMessage<T>(schema: z.ZodType<T>, text: string) {
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export type LiveDevice = DeviceDescriptor & { state: DeviceState };

// `instanceof ArrayBuffer`, but realm-independent.
export function isArrayBuffer(value: unknown): value is ArrayBuffer {
  return Object.prototype.toString.call(value) === "[object ArrayBuffer]";
}

// A captured still travels as a binary message:
// [1 byte: id length][request id, utf-8][JPEG bytes].
export function encodeCapture(requestId: string, jpeg: Uint8Array) {
  const id = new TextEncoder().encode(requestId);
  const out = new Uint8Array(1 + id.length + jpeg.length);
  out[0] = id.length;
  out.set(id, 1);
  out.set(jpeg, 1 + id.length);
  return out;
}

export function decodeCapture(data: ArrayBuffer | Uint8Array<ArrayBuffer>) {
  const bytes = ArrayBuffer.isView(data) ? data : new Uint8Array(data);
  const len = bytes[0] ?? 0;
  return {
    requestId: new TextDecoder().decode(bytes.subarray(1, 1 + len)),
    jpeg: bytes.subarray(1 + len),
  };
}
