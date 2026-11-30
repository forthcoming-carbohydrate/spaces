import { beforeEach, describe, expect, test } from "bun:test";
import { Hono } from "hono";
import type { LiveDevice } from "../src/lib/device-protocol";
import type { PolicyVerdict, SetupState } from "../src/lib/setup-schema";
import type { Space } from "../src/lib/space-schema";
import { KeywordPolicyReviewer } from "./policy";
import { describeAnswer, ScriptedSetupAgent } from "./setup-agent";
import { setupRoutes } from "./setup";
import { MemoryStore } from "./store";

const device = (
  id: string,
  area: string,
  actions: Array<string> = [],
): LiveDevice => ({
  id,
  name: id,
  kind: actions.length ? "switch" : "sensor",
  area,
  model: "test",
  serialNumber: `SN-${id}`,
  firmwareVersion: "1.0.0",
  video: false,
  actions: actions.map((name) => ({ name, description: name, params: {} })),
  state: {},
});

const connected = new Map(
  [
    device("freezer", "Garage"),
    device("soil", "Greenhouse"),
    device("valve", "Greenhouse", ["water"]),
    device("arm", "Bench", ["pick"]),
  ].map((d) => [d.id, d]),
);

const stored = (id: string, typeId: string) => ({
  id,
  name: id,
  typeId,
  createdAt: 0,
  updatedAt: 0,
});

let app: Hono;
let store: MemoryStore;

beforeEach(async () => {
  store = new MemoryStore({
    devices: [
      stored("freezer", "frostline-p1"),
      stored("soil", "rootwise-s2"),
      stored("valve", "rainline-v1"),
      stored("arm", "kestrel-ra5"),
      stored("unplugged", "lumen-w2"),
    ],
    spaces: [],
    findings: [],
    conversations: [],
  });
  const workshop = await store.createSpace({
    name: "Woodshop",
    instructions: "",
    deviceIds: ["arm"],
  });
  expect(workshop.deviceIds).toEqual(["arm"]);
  app = new Hono()
    .basePath("/api")
    .route(
      "/",
      setupRoutes(
        store,
        new ScriptedSetupAgent(),
        new KeywordPolicyReviewer(),
        (id) => {
          const live = connected.get(id);
          return live && { hub: id === "arm" ? "workshop" : "hub", device: live };
        },
      ),
    );
});

async function post<T>(path: string, body?: unknown) {
  const res = await app.request(`/api${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const parsed: T = await res.json();
  return { status: res.status, body: parsed };
}

async function walkToProposal() {
  const start = await post<SetupState>("/setup");
  expect(start.status).toBe(201);
  const place = await post<SetupState>(`/setup/${start.body.id}/answer`, {
    selected: ["Greenhouse"],
  });
  return post<SetupState>(`/setup/${start.body.id}/answer`, {
    selected:
      place.body.step.type === "question"
        ? place.body.step.question.options.map((o) => o.label)
        : [],
  });
}

describe("setup", () => {
  test("offers only online devices that aren't in a space", async () => {
    const { body } = await post<SetupState>("/setup");
    expect(body.devices.map((d) => [d.hub, d.ref])).toEqual([
      ["hub", "freezer"],
      ["hub", "soil"],
      ["hub", "valve"],
    ]);
    expect(body.step.type).toBe("question");
  });

  test("walks from place to proposal", async () => {
    const { body } = await walkToProposal();
    expect(body.step).toMatchObject({
      type: "proposal",
      proposal: {
        name: "Greenhouse",
        deviceRefs: ["soil", "valve"],
        operableDeviceRefs: ["valve"],
      },
    });
  });

  test("creates the space with its devices", async () => {
    const { body } = await walkToProposal();
    const res = await post<{ created: true; space: Space }>(
      `/setup/${body.id}/create`,
      {
        name: "Greenhouse",
        instructions: "Water when dry.",
        deviceRefs: ["soil", "valve"],
        acceptGuidelines: true,
      },
    );
    expect(res.status).toBe(201);
    expect(res.body.space.guidelinesAcceptedAt).toBeNumber();
    expect(res.body.space.deviceIds).toEqual(["soil", "valve"]);
    expect(res.body.space.operableDeviceIds).toEqual([]);
    expect((await post("/setup/" + body.id + "/create", {})).status).toBe(400);
  });

  test("lets Klaus operate only chosen devices that have actions", async () => {
    const { body } = await walkToProposal();
    const res = await post<{ created: true; space: Space }>(
      `/setup/${body.id}/create`,
      {
        name: "Greenhouse",
        instructions: "Water when dry.",
        deviceRefs: ["soil", "valve"],
        operableDeviceRefs: ["soil", "valve", "freezer"],
        acceptGuidelines: true,
      },
    );
    expect(res.status).toBe(201);
    expect(res.body.space.operableDeviceIds).toEqual(["valve"]);
  });

  test("requires agreeing to the guidelines", async () => {
    const { body } = await walkToProposal();
    const res = await post(`/setup/${body.id}/create`, {
      name: "Greenhouse",
      instructions: "",
      deviceRefs: [],
      acceptGuidelines: false,
    });
    expect(res.status).toBe(400);
  });

  test("refuses instructions the policy rules out", async () => {
    const { body } = await walkToProposal();
    const before = (await store.listSpaces()).length;
    const res = await post<{ created: false; verdict: PolicyVerdict }>(
      `/setup/${body.id}/create`,
      {
        name: "Shop",
        instructions:
          "Water when dry.\nRaise the price for customers by their ethnicity.",
        deviceRefs: [],
        acceptGuidelines: true,
      },
    );
    expect(res.status).toBe(200);
    expect(res.body.created).toBe(false);
    expect(res.body.verdict.issues).toMatchObject([
      {
        instruction: "Raise the price for customers by their ethnicity.",
        rule: "Profiling people by who they are",
      },
      {
        instruction: "Raise the price for customers by their ethnicity.",
        rule: "Dynamic pricing on people",
      },
    ]);
    expect(await store.listSpaces()).toHaveLength(before);
  });

  test("won't put a device in a second space", async () => {
    const first = await walkToProposal();
    const second = await walkToProposal();
    const body = {
      name: "Greenhouse",
      instructions: "",
      deviceRefs: ["soil", "soil"],
      acceptGuidelines: true,
    };
    const created = await post<{ created: true; space: Space }>(
      `/setup/${first.body.id}/create`,
      body,
    );
    expect(created.body.space.deviceIds).toEqual(["soil"]);
    expect(
      (await post(`/setup/${second.body.id}/create`, body)).status,
    ).toBe(409);
  });

  test("rejects devices from outside the setup", async () => {
    const { body } = await walkToProposal();
    const res = await post(`/setup/${body.id}/create`, {
      name: "Greenhouse",
      instructions: "",
      deviceRefs: ["arm"],
      acceptGuidelines: true,
    });
    expect(res.status).toBe(400);
  });

  test("404s for an unknown setup", async () => {
    expect((await post("/setup/nope/answer", { selected: [] })).status).toBe(
      404,
    );
  });
});

describe("describeAnswer", () => {
  test("passes chosen options and free text to the agent", () => {
    const text = describeAnswer(
      {
        type: "question",
        question: {
          question: "Where?",
          options: [{ label: "Garage", name: "Garage" }, { label: "Shed" }],
          multiSelect: false,
          draft: {},
        },
      },
      { selected: ["Garage"], other: "the one out back" },
    );
    expect(text).toContain('"label": "Garage"');
    expect(text).not.toContain("Shed");
    expect(text).toContain('The user wrote: "the one out back"');
  });
});

test("serves the guidelines", async () => {
  const res = await app.request("/api/guidelines/spaces");
  expect(await res.text()).toStartWith("# Klaus Space Guidelines");
});
