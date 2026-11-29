import { z } from "zod";

const name = z.string().trim().min(1, "Give it a name").max(100);
const instructions = z.string().trim().max(10_000);
const mcpUrl = z.url({
  protocol: /^https?$/,
  error: "Enter an http(s) MCP server URL",
});

// `source` names the gateway device this record stands for. Without it, the
// device reports through the gateway whose id is the space id.
const deviceSourceSchema = z.object({ hub: z.string(), deviceId: z.string() });

export const deviceSchema = z.object({
  id: z.string(),
  name,
  mcpUrl,
  source: deviceSourceSchema.optional(),
});
export type Device = z.infer<typeof deviceSchema>;

export const newDeviceSchema = deviceSchema.omit({ id: true, source: true });
export type NewDeviceInput = z.infer<typeof newDeviceSchema>;
export const deviceUpdateSchema = newDeviceSchema.partial();

export const spaceSchema = z.object({
  id: z.string(),
  name,
  instructions,
  devices: z.array(deviceSchema),
  guidelinesAcceptedAt: z.number().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Space = z.infer<typeof spaceSchema>;

export const newSpaceSchema = z.object({
  name,
  instructions: instructions.default(""),
});
export type NewSpaceInput = z.input<typeof newSpaceSchema>;
// Only the setup wizard adds gateway devices, after checking the guidelines and
// which devices are free; the public create route can't.
export type NewSpace = z.output<typeof newSpaceSchema> & {
  devices?: Array<Omit<Device, "id">>;
  guidelinesAcceptedAt?: number;
};
export const spaceUpdateSchema = z.object({ name, instructions }).partial();
export type SpaceUpdate = z.infer<typeof spaceUpdateSchema>;

export const findingSchema = z.object({
  id: z.string(),
  spaceId: z.string(),
  deviceId: z.string(),
  at: z.number(),
  summary: z.string().trim().min(1).max(2000),
  seen: z.boolean(),
});
export type Finding = z.infer<typeof findingSchema>;

export const newFindingSchema = findingSchema
  .pick({ deviceId: true, summary: true })
  .extend({ at: z.number().int().nonnegative().optional() });
export type NewFindingInput = z.infer<typeof newFindingSchema>;

export const findingQuerySchema = z.object({
  deviceId: z.string().optional(),
  from: z.coerce.number().optional(),
  to: z.coerce.number().optional(),
  unseen: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});
export type FindingQuery = z.infer<typeof findingQuerySchema>;

export const findingUpdateSchema = z.object({ seen: z.boolean() });

export const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string(),
});
export type Message = z.infer<typeof messageSchema>;

export type Conversation = {
  id: string;
  spaceId: string;
  title: string;
  sessionId?: string;
  createdAt: number;
  updatedAt: number;
  messages: Array<Message>;
};
export type ConversationSummary = Omit<Conversation, "messages">;

export const promptSchema = z.object({
  text: z.string().trim().min(1).max(20_000),
});
