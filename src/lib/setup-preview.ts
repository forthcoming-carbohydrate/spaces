import type {
  SetupOption,
  SetupQuestion,
} from "@/lib/setup-schema";

export type PreviewInstruction = {
  text: string;
  mode?: "watch" | "act";
  pending?: boolean;
};

export type Preview = {
  name?: string;
  deviceRefs: Array<string>;
  instructions: Array<PreviewInstruction>;
};

export type QuestionInput = {
  selected: Array<string>;
  focused?: string;
  other: string;
};

const isInstruction = (o: SetupOption) => o.instruction !== undefined;
const isPlace = (o: SetupOption) =>
  !isInstruction(o) && (o.name !== undefined || o.deviceRefs !== undefined);

// What the space would look like if the user answered the question with
// `input`: the agent's draft (or, where it left fields out, what earlier
// answers agreed) plus whatever the chosen or hovered options add.
export function previewQuestion(
  question: SetupQuestion,
  { selected, focused, other }: QuestionInput,
  agreed: Preview = { deviceRefs: [], instructions: [] },
): Preview {
  const { draft, options } = question;
  const preview: Preview = {
    name: draft.name ?? agreed.name,
    deviceRefs: draft.deviceRefs ?? agreed.deviceRefs,
    instructions: draft.instructions
      ? draft.instructions.map((text) => ({ text }))
      : agreed.instructions.filter((i) => !i.pending),
  };
  const chosen = options.filter((o) => selected.includes(o.label));
  const hovered = options.find((o) => o.label === focused);
  const typed = other.trim();

  const place =
    (hovered && isPlace(hovered) ? hovered : undefined) ??
    chosen.find(isPlace);
  if (place && !typed) {
    preview.name = place.name ?? place.label;
    preview.deviceRefs = place.deviceRefs ?? [];
  }

  const asksForPlace =
    options.length === 0 ? !preview.name : options.some(isPlace);
  if (typed && asksForPlace) {
    preview.name = typed;
    preview.deviceRefs = [];
  }

  for (const option of chosen.filter(isInstruction)) {
    preview.instructions.push({
      text: option.instruction ?? option.label,
      mode: option.mode,
    });
  }
  if (hovered && isInstruction(hovered) && !chosen.includes(hovered)) {
    preview.instructions.push({
      text: hovered.instruction ?? hovered.label,
      mode: hovered.mode,
      pending: true,
    });
  }
  if (typed && !asksForPlace) {
    preview.instructions.push({ text: typed });
  }
  return preview;
}

export function splitInstructions(
  text: string,
  modes: ReadonlyMap<string, "watch" | "act"> = new Map(),
) {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*[-*•]\s*/, "").trim())
    .filter(Boolean)
    .map((line): PreviewInstruction => ({ text: line, mode: modes.get(line) }));
}

export function instructionModes(question: SetupQuestion) {
  return question.options.flatMap((o) =>
    o.instruction && o.mode ? [[o.instruction, o.mode] as const] : [],
  );
}
