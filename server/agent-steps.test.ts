import { describe, expect, test } from "bun:test";
import { summarizeTool, TurnRecorder } from "./agent-steps";

describe("summarizeTool", () => {
  test.each([
    [
      "read",
      { file_path: "/mnt/session/uploads/space/devices/arm.json" },
      "Read arm.json",
    ],
    [
      "glob",
      { pattern: "*.json", path: "/mnt/session/uploads/space/devices" },
      "Listed *.json in devices",
    ],
    [
      "grep",
      { pattern: "Garage", path: "/mnt/session/uploads/space/devices" },
      'Searched for "Garage" in devices',
    ],
    ["read", {}, "Read a file"],
    ["other", null, "other"],
  ])("%s %j", (name, input, summary) => {
    expect(summarizeTool(name, input)).toBe(summary);
  });
});

describe("TurnRecorder", () => {
  test("the reply is the text after the last tool call", () => {
    const turn = new TurnRecorder();
    turn.text("Let me check.");
    turn.toolUse("t1", "read", { file_path: "/d/arm.json" });
    turn.toolUse("t2", "read", { file_path: "/d/air.json" });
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
        name: "read",
        summary: "Read arm.json",
        input: '{\n  "file_path": "/d/arm.json"\n}',
        output: "missing",
        isError: true,
      },
      {
        type: "tool",
        name: "read",
        summary: "Read air.json",
        input: '{\n  "file_path": "/d/air.json"\n}',
        output: "air",
        isError: false,
      },
    ]);
  });

  test("a turn ending on a tool call replies with its last narration", () => {
    const turn = new TurnRecorder();
    turn.text("Checking.");
    turn.toolUse("t1", "read", { file_path: "/d/arm.json" });
    turn.text("The arm is idle.");
    turn.toolUse("t2", "read", undefined);
    const { reply, steps } = turn.finish();
    expect(reply).toBe("The arm is idle.");
    expect(steps.map((s) => (s.type === "tool" ? s.summary : s.text))).toEqual([
      "Checking.",
      "Read arm.json",
      "Read a file",
    ]);
  });

  test("tool input is always a string", () => {
    const turn = new TurnRecorder();
    turn.toolUse("t1", "read", undefined);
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
    turn.toolUse("t1", "read", {});
    turn.toolResult("t1", "x".repeat(5000), false);
    const [step] = turn.finish().steps;
    expect(step?.type === "tool" && step.output.length).toBe(4002);
  });
});
