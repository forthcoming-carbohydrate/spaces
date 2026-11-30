import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import { pixelDelta } from "./frame-delta";
import { SimulatedPhysicalModel } from "./physical-model";
import type { FrameReading, FrameReasoner, Judgement } from "./physical-model";

class ScriptedReasoner implements FrameReasoner {
  readings: Array<FrameReading> = [];
  next: Array<Judgement | Error> = [];

  async judge(reading: FrameReading) {
    this.readings.push(structuredClone(reading));
    const judgement = this.next.shift() ?? { notes: "nothing", findings: [] };
    if (judgement instanceof Error) {
      throw judgement;
    }
    return judgement;
  }
}

const frame = (byte: number, at: number) => ({
  jpeg: new Uint8Array([byte]),
  at,
});

// Frames are single bytes; their "delta" is how far apart the bytes are.
function setup() {
  const reasoner = new ScriptedReasoner();
  const model = new SimulatedPhysicalModel(reasoner, {
    minDelta: 0.1,
    maxQuietMs: 60_000,
    delta: async (a, b) => Math.abs((a[0] ?? 0) - (b[0] ?? 0)) / 100,
  });
  const stream = model.open({
    instructions: "Flag spills",
    camera: "Kitchen",
    actions: [
      {
        deviceId: "vac",
        deviceName: "Vacuum",
        action: "clean",
        description: "Clean",
      },
    ],
  });
  return { reasoner, stream };
}

describe("simulated physical model", () => {
  test("looks at the first frame and returns its findings, with only offered actions", async () => {
    const { reasoner, stream } = setup();
    reasoner.next.push({
      notes: "Milk on the floor",
      findings: [
        {
          summary: "Milk spilled by the fridge.",
          actions: [
            { deviceId: "vac", action: "clean" },
            { deviceId: "vac", action: "self_destruct" },
          ],
        },
      ],
    });

    expect(await stream.push(frame(0, 1000))).toEqual([
      {
        at: 1000,
        summary: "Milk spilled by the fridge.",
        actions: [{ deviceId: "vac", action: "clean" }],
      },
    ]);
    expect(reasoner.readings[0]).toMatchObject({
      task: { instructions: "Flag spills", camera: "Kitchen" },
      previous: undefined,
      delta: null,
      notes: "",
      raised: [],
    });
    expect(stream.stats).toMatchObject({
      framesSampled: 1,
      modelCalls: 1,
      findings: 1,
      lastNotes: "Milk on the floor",
      lastObservedAt: 1000,
    });
  });

  test("skips unchanged frames until the scene changes or a minute passes", async () => {
    const { reasoner, stream } = setup();
    await stream.push(frame(0, 0));
    await stream.push(frame(5, 5000));
    expect(reasoner.readings).toHaveLength(1);

    await stream.push(frame(20, 10_000));
    expect(reasoner.readings).toHaveLength(2);
    expect(reasoner.readings[1]).toMatchObject({
      previous: { at: 0 },
      delta: 0.2,
      notes: "nothing",
    });

    await stream.push(frame(20, 70_000));
    expect(reasoner.readings).toHaveLength(3);
    expect(stream.stats).toMatchObject({
      framesSampled: 4,
      framesSkipped: 1,
      modelCalls: 3,
    });
  });

  test("tells the model what it already raised", async () => {
    const { reasoner, stream } = setup();
    reasoner.next.push({
      notes: "spill",
      findings: [{ summary: "Spill by the fridge.", actions: [] }],
    });
    await stream.push(frame(0, 0));
    await stream.push(frame(50, 5000));
    expect(reasoner.readings[1]?.raised).toEqual(["Spill by the fridge."]);
  });

  test("waits a minute after a failed call, then tries against the old frame", async () => {
    const { reasoner, stream } = setup();
    await stream.push(frame(0, 0));
    reasoner.next.push(new Error("overloaded"));
    expect(await stream.push(frame(50, 5000))).toEqual([]);
    expect(stream.stats.lastError).toBe("overloaded");

    await stream.push(frame(60, 10_000));
    expect(reasoner.readings).toHaveLength(2);

    await stream.push(frame(60, 65_000));
    expect(reasoner.readings[2]?.previous?.at).toBe(0);
    expect(stream.stats.lastError).toBeNull();
  });

  test("drops frames that arrive while the model is thinking", async () => {
    const { reasoner, stream } = setup();
    const first = stream.push(frame(0, 0));
    expect(await stream.push(frame(50, 1))).toEqual([]);
    await first;
    expect(reasoner.readings).toHaveLength(1);
  });
});

const solid = (value: number) =>
  sharp({
    create: {
      width: 64,
      height: 36,
      channels: 3,
      background: { r: value, g: value, b: value },
    },
  })
    .jpeg()
    .toBuffer();

describe("pixel delta", () => {
  test("is 0 for the same picture and near 1 for black against white", async () => {
    const black = await solid(0);
    const white = await solid(255);
    expect(await pixelDelta(black, black)).toBe(0);
    expect(await pixelDelta(black, white)).toBeGreaterThan(0.95);
  });
});
