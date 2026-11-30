import { describe, expect, test } from "bun:test";
import { summarizeTool, TurnRecorder } from "./agent-steps";

describe("summarizeTool", () => {
  test.each([
    ["list_spaces", {}, "Listed spaces"],
    [
      "device_read",
      { device_id: "shop-cam", tool: "capture_frame" },
      "Captured a frame from shop-cam",
    ],
    ["device_read", { device_id: "air", tool: "get_state" }, "Read air"],
    ["device_read", {}, "Read a device"],
    ["other", null, "other"],
  ])("%s %j", (name, input, summary) => {
    expect(summarizeTool(name, input)).toBe(summary);
  });
});

describe("TurnRecorder", () => {
  test("the reply is the text after the last tool call", () => {
    const turn = new TurnRecorder();
    turn.text("Let me check.");
    turn.toolUse("t1", "device_read", { device_id: "arm", tool: "get_state" });
    turn.toolUse("t2", "device_read", { device_id: "air", tool: "get_state" });
    turn.toolResult("t2", "air", false);
    turn.toolResult("t1", "missing", true);
    turn.text("All good.");
    turn.text("Anything else?");

    const { reply, steps } = turn.finish();
    expect(reply).toBe("All good.\n\nAnything else?");
    expect(steps).toEqual([
      { type: "text", text: "Let me check." },
      {
        type: "tool",
        name: "device_read",
        summary: "Read arm",
        input: '{\n  "device_id": "arm",\n  "tool": "get_state"\n}',
        output: "missing",
        isError: true,
      },
      {
        type: "tool",
        name: "device_read",
        summary: "Read air",
        input: '{\n  "device_id": "air",\n  "tool": "get_state"\n}',
        output: "air",
        isError: false,
      },
    ]);
  });

  test("a turn ending on a tool call replies with its last narration", () => {
    const turn = new TurnRecorder();
    turn.text("Checking.");
    turn.toolUse("t1", "device_read", { device_id: "arm", tool: "get_state" });
    turn.text("The arm is idle.");
    turn.toolUse("t2", "device_read", undefined);
    const { reply, steps } = turn.finish();
    expect(reply).toBe("The arm is idle.");
    expect(steps.map((s) => (s.type === "tool" ? s.summary : s.text))).toEqual([
      "Checking.",
      "Read arm",
      "Read a device",
    ]);
  });

  test("tool input is always a string", () => {
    const turn = new TurnRecorder();
    turn.toolUse("t1", "device_read", undefined);
    const [step] = turn.finish().steps;
    expect(step?.type === "tool" && step.input).toBe("{}");
  });

  test("without tools, everything is the reply", () => {
    const turn = new TurnRecorder();
    turn.text("Hello.");
    expect(turn.finish()).toEqual({ reply: "Hello.", steps: [] });
  });

  test("long output is cut", () => {
    const turn = new TurnRecorder();
    turn.toolUse("t1", "space_findings", {});
    turn.toolResult("t1", "x".repeat(5000), false);
    const [step] = turn.finish().steps;
    expect(step?.type === "tool" && step.output.length).toBe(4002);
  });
});
