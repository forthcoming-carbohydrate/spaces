import { describe, expect, test } from "bun:test";
import { previewQuestion, splitInstructions } from "@/lib/setup-preview";
import type { SetupQuestion } from "@/lib/setup-schema";

const placeQuestion: SetupQuestion = {
  question: "Which place?",
  multiSelect: false,
  draft: {},
  options: [
    { label: "Garage", name: "Garage", deviceRefs: ["h/door"] },
    { label: "Greenhouse", name: "Greenhouse", deviceRefs: ["h/soil"] },
  ],
};

const watchQuestion: SetupQuestion = {
  question: "What should Klaus do?",
  multiSelect: true,
  draft: { name: "Greenhouse", deviceRefs: ["h/soil"], instructions: ["A"] },
  options: [
    { label: "Water", instruction: "Water when dry.", mode: "act" },
    { label: "Warn", instruction: "Tell me when it's hot.", mode: "watch" },
  ],
};

describe("previewQuestion", () => {
  test("hovering a place previews it over the selection", () => {
    expect(
      previewQuestion(placeQuestion, {
        selected: ["Garage"],
        focused: "Greenhouse",
        other: "",
      }),
    ).toMatchObject({ name: "Greenhouse", deviceRefs: ["h/soil"] });
  });

  test("typing a place names the space with no devices", () => {
    expect(
      previewQuestion(placeQuestion, { selected: [], other: " Studio " }),
    ).toEqual({ name: "Studio", deviceRefs: [], instructions: [] });
  });

  test("adds chosen, hovered and typed instructions to the draft", () => {
    const preview = previewQuestion(watchQuestion, {
      selected: ["Water"],
      focused: "Warn",
      other: "Quiet after 10pm",
    });
    expect(preview.name).toBe("Greenhouse");
    expect(preview.instructions).toEqual([
      { text: "A" },
      { text: "Water when dry.", mode: "act" },
      { text: "Tell me when it's hot.", mode: "watch", pending: true },
      { text: "Quiet after 10pm" },
    ]);
  });
});

test("splitInstructions drops bullets and blank lines and keeps modes", () => {
  expect(
    splitInstructions("- Water when dry.\n\n• Lock up", new Map([["Lock up", "act"]])),
  ).toEqual([{ text: "Water when dry." }, { text: "Lock up", mode: "act" }]);
});

test("keeps what earlier answers agreed when the draft leaves it out", () => {
  const agreed = previewQuestion(placeQuestion, {
    selected: ["Greenhouse"],
    other: "",
  });
  const next = { ...watchQuestion, draft: {} };
  expect(previewQuestion(next, { selected: [], other: "" }, agreed)).toEqual({
    name: "Greenhouse",
    deviceRefs: ["h/soil"],
    instructions: [],
  });
});
