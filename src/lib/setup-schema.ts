import { z } from "zod";
import { deviceKinds } from "@/lib/device-protocol";

// A device the wizard can put in a new space: a stored device that is online
// and in no space yet. `ref` is the device id; `hub` is the gateway it reports
// through.
export const availableDeviceSchema = z.object({
  ref: z.string(),
  hub: z.string(),
  name: z.string(),
  kind: z.enum(deviceKinds),
  area: z.string(),
  model: z.string(),
  actions: z.array(z.object({ name: z.string(), description: z.string() })),
});
export type AvailableDevice = z.infer<typeof availableDeviceSchema>;

const refs = z
  .array(z.string())
  .describe("Device refs from the available devices list, exactly as given.");

const draftSchema = z
  .object({
    name: z.string().optional().describe("The space's name, once known."),
    deviceRefs: refs.optional(),
    instructions: z
      .array(z.string())
      .optional()
      .describe("Instructions the user has already agreed to, one per item."),
  })
  .describe(
    "The space as agreed so far. The preview beside the question shows it.",
  );
export type SetupDraft = z.infer<typeof draftSchema>;

export const setupOptionSchema = z.object({
  label: z.string().min(1).max(80).describe("Short choice text."),
  description: z
    .string()
    .max(300)
    .optional()
    .describe("One sentence on what choosing this means, or why it's offered."),
  name: z
    .string()
    .max(100)
    .optional()
    .describe("For a place choice: the space name this choice sets."),
  deviceRefs: refs
    .optional()
    .describe(
      "For a place choice: the devices this choice puts in the space. For an instruction: the devices it relies on.",
    ),
  instruction: z
    .string()
    .max(500)
    .optional()
    .describe(
      "For an instruction choice: the instruction as Klaus will store it, a plain sentence.",
    ),
  mode: z
    .enum(["watch", "act"])
    .optional()
    .describe(
      "For an instruction choice: watch = notice and tell the owner; act = operate a device. Use act only when a device has a matching action.",
    ),
});
export type SetupOption = z.infer<typeof setupOptionSchema>;

export const setupQuestionSchema = z.object({
  question: z.string().min(1).max(200).describe("The question, one sentence."),
  detail: z
    .string()
    .max(600)
    .optional()
    .describe(
      "One or two sentences on what you noticed that led to the options.",
    ),
  options: z.array(setupOptionSchema).max(6).default([]),
  multiSelect: z
    .boolean()
    .default(false)
    .describe("True when the user may pick several options."),
  otherPlaceholder: z
    .string()
    .max(120)
    .optional()
    .describe(
      "Placeholder for the free-text answer the user can always type instead.",
    ),
  draft: draftSchema.default({}),
});
export type SetupQuestion = z.infer<typeof setupQuestionSchema>;

export const setupProposalSchema = z.object({
  name: z.string().trim().min(1).max(100).describe("The space's name."),
  instructions: z
    .string()
    .trim()
    .max(10_000)
    .describe(
      "The owner's standing instructions for the space, as plain sentences.",
    ),
  deviceRefs: refs.default([]),
  operableDeviceRefs: refs
    .default([])
    .describe(
      "Devices Klaus may operate on its own: the devices that the agreed act instructions rely on. Leave out devices that are only watched.",
    ),
  summary: z
    .string()
    .max(600)
    .optional()
    .describe("One or two sentences the user reads before creating the space."),
});
export type SetupProposal = z.infer<typeof setupProposalSchema>;

export type SetupStep =
  | { type: "question"; question: SetupQuestion }
  | { type: "proposal"; proposal: SetupProposal };

export type SetupState = {
  id: string;
  devices: Array<AvailableDevice>;
  step: SetupStep;
};

export const setupAnswerSchema = z.object({
  selected: z.array(z.string()).max(6).default([]),
  other: z.string().trim().max(2000).optional(),
});
export type SetupAnswer = z.infer<typeof setupAnswerSchema>;

export const setupCreateSchema = z.object({
  name: z.string().trim().min(1, "Give it a name").max(100),
  instructions: z.string().trim().max(10_000),
  deviceRefs: z
    .array(z.string())
    .max(100)
    .transform((refs) => [...new Set(refs)]),
  operableDeviceRefs: z.array(z.string()).max(100).default([]),
  acceptGuidelines: z.literal(true, {
    error: "Agree to the Klaus Space Guidelines to create a space",
  }),
});
export type SetupCreateDraft = Omit<SetupCreateInput, "acceptGuidelines"> & {
  acceptGuidelines: boolean;
};

export const policyVerdictSchema = z.object({
  allowed: z.boolean(),
  issues: z.array(
    z.object({
      instruction: z.string(),
      rule: z.string(),
      explanation: z.string(),
      suggestion: z.string(),
    }),
  ),
});
export type PolicyVerdict = z.infer<typeof policyVerdictSchema>;
export type SetupCreateInput = z.infer<typeof setupCreateSchema>;
