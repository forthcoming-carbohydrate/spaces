import { z } from "zod";

export const nameSchema = z.string().trim().min(1, "Give it a name").max(100);
const instructions = z.string().trim().max(10_000);

export const spaceSchema = z.object({
  id: z.string(),
  name: nameSchema,
  instructions,
  deviceIds: z.array(z.string()),
  // Devices whose actions Klaus may run while watching. The rest it only
  // watches and reports on.
  operableDeviceIds: z.array(z.string()),
  guidelinesAcceptedAt: z.number().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Space = z.infer<typeof spaceSchema>;

export const newSpaceSchema = z.object({
  name: nameSchema,
  instructions: instructions.default(""),
});
export type NewSpaceInput = z.input<typeof newSpaceSchema>;
export type NewSpace = z.output<typeof newSpaceSchema> & {
  deviceIds?: Array<string>;
  operableDeviceIds?: Array<string>;
  guidelinesAcceptedAt?: number;
};
export const spaceUpdateSchema = z
  .object({
    name: nameSchema,
    instructions,
    operableDeviceIds: z.array(z.string()).max(100),
  })
  .partial();
export type SpaceUpdate = z.infer<typeof spaceUpdateSchema>;

export const findingSchema = z.object({
  id: z.string(),
  spaceId: z.string(),
  deviceId: z.string(),
  at: z.number(),
  summary: z.string().trim().min(1).max(2000),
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
});
export type FindingQuery = z.infer<typeof findingQuerySchema>;

export type FindingPageQuery = FindingQuery & {
  limit: number;
  cursor?: string;
};

export type FindingPage = {
  findings: Array<Finding>;
  nextCursor: string | null;
};

// Every model call is billed, so a watch stops on its own this long after the
// app last started it.
export const WATCH_DURATION_MS = 10 * 60_000;

export type StreamStatus = {
  deviceId: string;
  deviceName: string;
  framesSampled: number;
  framesSkipped: number;
  modelCalls: number;
  findings: number;
  lastDelta: number | null;
  lastNotes: string | null;
  lastError: string | null;
  lastObservedAt: number | null;
};

export type WatchStatus = {
  running: boolean;
  startedAt: number | null;
  stopsAt: number | null;
  streams: Array<StreamStatus>;
};

export const stepSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({
    type: z.literal("tool"),
    name: z.string(),
    summary: z.string(),
    input: z.string(),
    output: z.string(),
    isError: z.boolean(),
  }),
]);
export type Step = z.infer<typeof stepSchema>;

export const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string(),
  steps: z.array(stepSchema).optional(),
});
export type Message = z.infer<typeof messageSchema>;

export type Conversation = {
  id: string;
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
