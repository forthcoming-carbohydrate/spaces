import { z } from "zod";
import type { Step } from "../src/lib/space-schema";

// Long tool output (a whole file) is cut so stored chats stay small.
const MAX_OUTPUT_CHARS = 4000;

type ToolStep = Extract<Step, { type: "tool" }>;

const basename = (path: string) =>
  path.split("/").filter(Boolean).at(-1) ?? path;

const fileToolInput = z.object({
  file_path: z.string().optional(),
  pattern: z.string().optional(),
  path: z.string().optional(),
});

const deviceReadInput = z.object({ device_id: z.string(), tool: z.string() });

function deviceReadSummary(input: unknown) {
  const parsed = deviceReadInput.safeParse(input);
  if (!parsed.success) {
    return "Read a device";
  }
  const { device_id, tool } = parsed.data;
  return tool === "capture_frame"
    ? `Captured a frame from ${device_id}`
    : `Read ${device_id}`;
}

export function summarizeTool(name: string, input: unknown) {
  const parsed = fileToolInput.safeParse(input);
  const { file_path, pattern, path } = parsed.success ? parsed.data : {};
  const where = path ? ` in ${basename(path)}` : "";
  switch (name) {
    case "read":
      return file_path ? `Read ${basename(file_path)}` : "Read a file";
    case "glob":
      return `Listed ${pattern ?? "files"}${where}`;
    case "grep":
      return `Searched for "${pattern ?? ""}"${where}`;
    case "list_spaces":
      return "Listed spaces";
    case "space_status":
      return "Checked the space's status";
    case "space_findings":
      return "Read findings";
    case "space_devices":
      return "Listed devices";
    case "device_read":
      return deviceReadSummary(input);
    default:
      return name;
  }
}

function truncate(text: string) {
  return text.length > MAX_OUTPUT_CHARS
    ? `${text.slice(0, MAX_OUTPUT_CHARS)}\n…`
    : text;
}

// The reply is the text after the agent's last tool call; anything before it
// is narration, kept as a step. A turn that ends on a tool call has no such
// text, so its last narration is the reply.
export class TurnRecorder {
  private timeline: Array<Step> = [];
  private tools = new Map<string, ToolStep>();

  text(text: string) {
    this.timeline.push({ type: "text", text });
  }

  toolUse(id: string, name: string, input: unknown) {
    const step: ToolStep = {
      type: "tool",
      name,
      summary: summarizeTool(name, input),
      input: JSON.stringify(input ?? {}, null, 2),
      output: "",
      isError: false,
    };
    this.tools.set(id, step);
    this.timeline.push(step);
  }

  toolResult(toolUseId: string, output: string, isError: boolean) {
    const step = this.tools.get(toolUseId);
    if (step) {
      step.output = truncate(output);
      step.isError = isError;
    }
  }

  finish() {
    let afterLastTool = 0;
    let lastText = -1;
    this.timeline.forEach((step, i) => {
      if (step.type === "tool") {
        afterLastTool = i + 1;
      } else {
        lastText = i;
      }
    });
    if (afterLastTool === this.timeline.length) {
      const last = this.timeline[lastText];
      return last?.type === "text"
        ? {
            reply: last.text.trim(),
            steps: this.timeline.filter((_, i) => i !== lastText),
          }
        : { reply: "", steps: this.timeline };
    }
    const steps = this.timeline.slice(0, afterLastTool);
    const reply = this.timeline
      .slice(afterLastTool)
      .flatMap((s) => (s.type === "text" ? [s.text] : []))
      .join("\n\n")
      .trim();
    return { reply, steps };
  }
}
