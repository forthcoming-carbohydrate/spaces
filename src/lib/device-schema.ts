import { z } from "zod";
import { nameSchema } from "./space-schema";

export const deviceKinds = [
  "camera",
  "arm",
  "vacuum",
  "sensor",
  "thermostat",
  "switch",
] as const;
export type DeviceKind = (typeof deviceKinds)[number];

export const deviceTypeSchema = z.object({
  id: z.string(),
  kind: z.enum(deviceKinds),
  manufacturer: z.string(),
  model: z.string(),
  description: z.string(),
});
export type DeviceType = z.infer<typeof deviceTypeSchema>;

export const deviceSchema = z.object({
  id: z.string(),
  name: nameSchema,
  typeId: z.string().min(1),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Device = z.infer<typeof deviceSchema>;

export const newDeviceSchema = deviceSchema.pick({ name: true, typeId: true });
export type NewDeviceInput = z.infer<typeof newDeviceSchema>;

export const deviceUpdateSchema = deviceSchema.pick({ name: true }).partial();
export type DeviceUpdate = z.infer<typeof deviceUpdateSchema>;

export const deviceQuerySchema = z.object({ spaceId: z.string().optional() });
export type DeviceQuery = z.infer<typeof deviceQuerySchema>;

export const toolInfoSchema = z.object({
  name: z.string(),
  description: z.string(),
  inputSchema: z.record(z.string(), z.unknown()),
});
export type ToolInfo = z.infer<typeof toolInfoSchema>;

// Every device type must answer the `device_info` tool with this shape.
export const deviceInfoSchema = z.object({
  manufacturer: z.string(),
  model: z.string(),
  serialNumber: z.string(),
  firmwareVersion: z.string(),
});
export type DeviceInfo = z.infer<typeof deviceInfoSchema>;

export type DeviceSnapshot = {
  id: string;
  name: string;
  kind: DeviceKind | null;
  manufacturer: string | null;
  model: string | null;
  description: string | null;
  online: boolean;
  serialNumber: string | null;
  firmwareVersion: string | null;
  area: string | null;
  state: Record<string, string | number | boolean | null> | null;
  capabilities: Array<{ name: string; description: string }>;
};

export type DeviceStatus = {
  online: boolean;
  info: DeviceInfo | null;
  tools: Array<ToolInfo>;
  // The actions Klaus can run on its own while watching, if allowed to.
  actions: Array<{ name: string; description: string }>;
};

export const toolCallSchema = z.object({
  args: z.record(z.string(), z.unknown()).default({}),
});

export const toolContentSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({
    type: z.literal("image"),
    data: z.string(),
    mimeType: z.string(),
  }),
]);
export type ToolContent = z.infer<typeof toolContentSchema>;

export type ToolResult = {
  content: Array<ToolContent>;
  structuredContent?: Record<string, string | number | boolean | null>;
  isError?: boolean;
};

export const mcpPath = (deviceId: string) =>
  `/api/devices/${encodeURIComponent(deviceId)}/mcp`;
