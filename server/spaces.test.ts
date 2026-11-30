import { beforeEach, describe, expect, test } from "bun:test";
import { Hono } from "hono";
import type { Device } from "../src/lib/device-schema";
import type {
  Conversation,
  ConversationSummary,
  Finding,
  NewFindingInput,
  Space,
  Step,
} from "../src/lib/space-schema";
import type { AgentTurn, Assistant } from "./agent";
import { deviceRoutes } from "./devices";
import { createHardware } from "./hardware";
import { demoSeed } from "./seed";
import { spaceRoutes } from "./spaces";
import { MemoryStore } from "./store";

const T0 = 1_800_000_000_000;
let clock = T0;
let app: Hono;
let store: MemoryStore;
let assistant: FakeAssistant;

class FakeAssistant implements Assistant {
  turns: Array<AgentTurn> = [];
  failWith: string | undefined;
  steps: Array<Step> = [];

  async reply(turn: AgentTurn) {
    this.turns.push(structuredClone(turn));
    if (this.failWith) {
      throw new Error(this.failWith);
    }
    return {
      sessionId: turn.sessionId ?? `sesn-${this.turns.length}`,
      text: `Reply to: ${turn.text}`,
      steps: this.steps,
    };
  }
}

beforeEach(() => {
  clock = T0;
  store = new MemoryStore(undefined, () => clock);
  assistant = new FakeAssistant();
  app = new Hono()
    .basePath("/api")
    .route("/", spaceRoutes(store, assistant, offline))
    .route("/", deviceRoutes(store, offline));
});

const offline = createHardware({
  liveDevice: () => undefined,
  captureFrame: async () => ({ ok: false, error: "offline" }),
  runAction: async () => ({ ok: false, error: "offline" }),
});

async function call<T = unknown>(method: string, path: string, body?: unknown) {
  const res = await app.request(`/api${path}`, {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const parsed: T = text ? JSON.parse(text) : undefined;
  return {
    status: res.status,
    body: parsed,
  };
}

async function createSpace(name = "Woodshop", instructions?: string) {
  const res = await call<Space>("POST", "/spaces", { name, instructions });
  expect(res.status).toBe(201);
  return res.body;
}

async function createDevice(name = "Shop cam") {
  const res = await call<Device>("POST", "/devices", {
    name,
    typeId: "lumen-w2",
  });
  expect(res.status).toBe(201);
  return res.body;
}

async function addDevice(spaceId: string, name = "Shop cam") {
  const device = await createDevice(name);
  const res = await call("PUT", `/spaces/${spaceId}/devices/${device.id}`);
  expect(res.status).toBe(200);
  return device;
}

describe("spaces", () => {
  test("starts empty", async () => {
    expect(await call("GET", "/spaces")).toEqual({ status: 200, body: [] });
  });

  test("create returns the new space and trims input", async () => {
    const space = await createSpace("  Woodshop  ", "  Wear goggles. ");
    expect(space).toEqual({
      id: expect.any(String),
      name: "Woodshop",
      instructions: "Wear goggles.",
      deviceIds: [],
      createdAt: T0,
      updatedAt: T0,
    });
    expect((await call("GET", `/spaces/${space.id}`)).body).toEqual(space);
  });

  test("instructions default to empty", async () => {
    expect((await createSpace("Garage")).instructions).toBe("");
  });

  test.each([
    [{}],
    [{ name: "" }],
    [{ name: "   " }],
    [{ name: "x".repeat(101) }],
    [{ name: 42 }],
    [{ name: "ok", instructions: "x".repeat(10_001) }],
  ])("create rejects %j", async (body) => {
    const res = await call<{ error: string }>("POST", "/spaces", body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeString();
  });

  test("rejects malformed JSON", async () => {
    const res = await app.request("/api/spaces", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{nope",
    });
    expect(res.status).toBe(400);
  });

  test("lists newest first", async () => {
    const a = await createSpace("A");
    clock += 1000;
    const b = await createSpace("B");
    const list = await call<Array<Space>>("GET", "/spaces");
    expect(list.body.map((s) => s.id)).toEqual([b.id, a.id]);
  });

  test("patch updates only the fields given and bumps updatedAt", async () => {
    const space = await createSpace("Woodshop", "Old");
    clock += 5000;
    const res = await call<Space>("PATCH", `/spaces/${space.id}`, {
      instructions: "New",
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      name: "Woodshop",
      instructions: "New",
      createdAt: T0,
      updatedAt: T0 + 5000,
    });
  });

  test("patch ignores unknown fields like id and deviceIds", async () => {
    const space = await createSpace();
    const res = await call<Space>("PATCH", `/spaces/${space.id}`, {
      id: "hijack",
      deviceIds: ["x"],
      name: "Renamed",
    });
    expect(res.body).toMatchObject({
      id: space.id,
      deviceIds: [],
      name: "Renamed",
    });
  });

  test("patch rejects an empty name", async () => {
    const space = await createSpace();
    expect(
      (await call("PATCH", `/spaces/${space.id}`, { name: "" })).status,
    ).toBe(400);
  });

  test("unknown space is 404 everywhere", async () => {
    const missing = "nope";
    const cases: Array<[string, string, unknown?]> = [
      ["GET", `/spaces/${missing}`],
      ["PATCH", `/spaces/${missing}`, { name: "x" }],
      ["DELETE", `/spaces/${missing}`],
      ["PUT", `/spaces/${missing}/devices/d`],
      ["DELETE", `/spaces/${missing}/devices/d`],
      ["GET", `/devices?spaceId=${missing}`],
      ["GET", `/spaces/${missing}/findings`],
      ["POST", `/spaces/${missing}/findings`, { deviceId: "d", summary: "x" }],
      ["PATCH", `/spaces/${missing}/findings/f`, { seen: true }],
      ["POST", `/spaces/${missing}/conversations`, { text: "hi" }],
    ];
    for (const [method, path, body] of cases) {
      const res = await call<{ error: string }>(method, path, body);
      expect({ method, path, status: res.status }).toEqual({
        method,
        path,
        status: 404,
      });
      expect(res.body.error).toContain("not found");
    }
  });

  test("delete removes the space and its findings and chats", async () => {
    const space = await createSpace();
    const keep = await createSpace("Other");
    const device = await addDevice(space.id);
    const keepDevice = await addDevice(keep.id);
    await call("POST", `/spaces/${space.id}/findings`, {
      deviceId: device.id,
      summary: "Gone",
    });
    await call("POST", `/spaces/${keep.id}/findings`, {
      deviceId: keepDevice.id,
      summary: "Stays",
    });
    await call("POST", `/spaces/${space.id}/conversations`, { text: "gone" });
    await call("POST", `/spaces/${keep.id}/conversations`, { text: "stays" });

    const res = await call("DELETE", `/spaces/${space.id}`);
    expect(res).toEqual({ status: 204, body: undefined });
    expect((await call("GET", `/spaces/${space.id}`)).status).toBe(404);
    expect((await call("DELETE", `/spaces/${space.id}`)).status).toBe(404);

    const chats = await call<Array<ConversationSummary>>(
      "GET",
      "/conversations",
    );
    expect(chats.body.map((c) => c.title)).toEqual(["stays"]);
    const findings = await call<Array<Finding>>(
      "GET",
      `/spaces/${keep.id}/findings`,
    );
    expect(findings.body.map((f) => f.summary)).toEqual(["Stays"]);
    expect(await store.listFindings(space.id)).toEqual([]);
    expect(await store.listConversations({ spaceId: space.id })).toEqual([]);
  });
});

describe("space devices", () => {
  test("add and remove a device without touching the device", async () => {
    const space = await createSpace();
    const device = await createDevice();
    clock += 1000;

    const added = await call<Space>(
      "PUT",
      `/spaces/${space.id}/devices/${device.id}`,
    );
    expect(added.body.deviceIds).toEqual([device.id]);
    expect(added.body.updatedAt).toBe(T0 + 1000);
    expect(
      (await call<Array<Device>>("GET", `/devices?spaceId=${space.id}`)).body,
    ).toEqual([device]);

    clock += 1000;
    const removed = await call<Space>(
      "DELETE",
      `/spaces/${space.id}/devices/${device.id}`,
    );
    expect(removed.body.deviceIds).toEqual([]);
    expect(removed.body.updatedAt).toBe(T0 + 2000);
    expect((await call("GET", `/devices/${device.id}`)).body).toEqual(device);
    expect(
      (await call("DELETE", `/spaces/${space.id}/devices/${device.id}`)).status,
    ).toBe(404);
  });

  test("adding twice is a no-op", async () => {
    const space = await createSpace();
    const device = await addDevice(space.id);
    clock += 1000;
    const again = await call<Space>(
      "PUT",
      `/spaces/${space.id}/devices/${device.id}`,
    );
    expect(again).toEqual({
      status: 200,
      body: { ...space, deviceIds: [device.id], updatedAt: T0 },
    });
  });

  test("keeps devices in the order they were added", async () => {
    const space = await createSpace();
    const b = await createDevice("B");
    const a = await createDevice("A");
    await call("PUT", `/spaces/${space.id}/devices/${b.id}`);
    await call("PUT", `/spaces/${space.id}/devices/${a.id}`);
    const listed = (
      await call<Array<Device>>("GET", `/devices?spaceId=${space.id}`)
    ).body;
    expect(listed.map((d) => d.name)).toEqual(["B", "A"]);
  });

  test("one device can be in several spaces", async () => {
    const a = await createSpace("A");
    const b = await createSpace("B");
    const device = await addDevice(a.id);
    await call("PUT", `/spaces/${b.id}/devices/${device.id}`);
    await call("DELETE", `/spaces/${a.id}/devices/${device.id}`);
    expect(
      (await call<Space>("GET", `/spaces/${a.id}`)).body.deviceIds,
    ).toEqual([]);
    expect(
      (await call<Space>("GET", `/spaces/${b.id}`)).body.deviceIds,
    ).toEqual([device.id]);
  });

  test("unknown space or device is 404", async () => {
    const space = await createSpace();
    const device = await createDevice();
    expect(
      await call("PUT", `/spaces/${space.id}/devices/ghost`),
    ).toMatchObject({ status: 404, body: { error: "Device not found" } });
    expect(
      await call("PUT", `/spaces/ghost/devices/${device.id}`),
    ).toMatchObject({ status: 404, body: { error: "Space not found" } });
    expect(
      (await call("DELETE", `/spaces/ghost/devices/${device.id}`)).status,
    ).toBe(404);
  });
});

const summaries = (findings: Array<Finding>) => findings.map((f) => f.summary);

describe("findings", () => {
  let space: Space;
  let cam: Device;
  let air: Device;

  beforeEach(async () => {
    space = await createSpace();
    cam = await addDevice(space.id, "Cam");
    air = await addDevice(space.id, "Air");
  });

  const raise = (body: Partial<NewFindingInput>) =>
    call<Finding>("POST", `/spaces/${space.id}/findings`, body);
  const list = async (query = "") =>
    (await call<Array<Finding>>("GET", `/spaces/${space.id}/findings${query}`))
      .body;

  test("server stamps the time and starts unseen", async () => {
    clock = T0 + 42;
    const res = await raise({ deviceId: cam.id, summary: "No goggles" });
    expect(res).toEqual({
      status: 201,
      body: {
        id: expect.any(String),
        spaceId: space.id,
        deviceId: cam.id,
        summary: "No goggles",
        at: T0 + 42,
        seen: false,
      },
    });
  });

  test("an explicit observation time is kept", async () => {
    const res = await raise({
      deviceId: cam.id,
      summary: "Earlier",
      at: T0 - 60_000,
    });
    expect(res.body.at).toBe(T0 - 60_000);
  });

  test("findings are stored apart from the space", async () => {
    await raise({ deviceId: cam.id, summary: "x" });
    const stored = (await call<object>("GET", `/spaces/${space.id}`)).body;
    expect(stored).not.toHaveProperty("findings");
  });

  test.each([
    ["unknown device", () => ({ deviceId: "ghost", summary: "x" })],
    ["empty summary", () => ({ deviceId: cam.id, summary: "  " })],
    ["missing device", () => ({ summary: "x" })],
    ["negative time", () => ({ deviceId: cam.id, summary: "x", at: -1 })],
    ["fractional time", () => ({ deviceId: cam.id, summary: "x", at: 1.5 })],
  ])("rejects %s", async (_, body) => {
    expect((await raise(body())).status).toBe(400);
  });

  test("a device from another space is rejected", async () => {
    const other = await createSpace("Other");
    const foreign = await addDevice(other.id);
    expect((await raise({ deviceId: foreign.id, summary: "x" })).status).toBe(
      400,
    );
  });

  test("lists newest first and filters by device, time and seen", async () => {
    const a = (await raise({ deviceId: cam.id, summary: "a", at: T0 + 1000 }))
      .body;
    const b = (await raise({ deviceId: air.id, summary: "b", at: T0 + 3000 }))
      .body;
    const c = (await raise({ deviceId: cam.id, summary: "c", at: T0 + 2000 }))
      .body;
    await call("PATCH", `/spaces/${space.id}/findings/${b.id}`, { seen: true });

    expect(summaries(await list())).toEqual(["b", "c", "a"]);
    expect(summaries(await list(`?deviceId=${cam.id}`))).toEqual(["c", "a"]);
    expect(summaries(await list(`?from=${T0 + 2000}`))).toEqual(["b", "c"]);
    expect(summaries(await list(`?to=${T0 + 2000}`))).toEqual(["c", "a"]);
    expect(summaries(await list(`?from=${T0 + 1500}&to=${T0 + 2500}`))).toEqual(
      ["c"],
    );
    expect(summaries(await list("?unseen=true"))).toEqual(["c", "a"]);
    expect(summaries(await list("?unseen=false"))).toEqual(["b", "c", "a"]);
    expect(
      summaries(
        await list(`?deviceId=${cam.id}&unseen=true&from=${T0 + 1500}`),
      ),
    ).toEqual(["c"]);
    expect([a.id, c.id]).not.toContain(b.id);
  });

  test("bad query params are 400", async () => {
    for (const q of ["?from=abc", "?unseen=yes"]) {
      expect(
        (await call("GET", `/spaces/${space.id}/findings${q}`)).status,
      ).toBe(400);
    }
  });

  test("mark seen and back", async () => {
    const f = (await raise({ deviceId: cam.id, summary: "x" })).body;
    const path = `/spaces/${space.id}/findings/${f.id}`;
    expect((await call<Finding>("PATCH", path, { seen: true })).body.seen).toBe(
      true,
    );
    expect(
      (await call<Finding>("PATCH", path, { seen: false })).body.seen,
    ).toBe(false);
    expect((await call("PATCH", path, { seen: "yes" })).status).toBe(400);
    expect((await call("PATCH", path, {})).status).toBe(400);
  });

  test("a finding can't be updated through another space", async () => {
    const other = await createSpace("Other");
    const f = (await raise({ deviceId: cam.id, summary: "x" })).body;
    expect(
      (
        await call("PATCH", `/spaces/${other.id}/findings/${f.id}`, {
          seen: true,
        })
      ).status,
    ).toBe(404);
    expect((await list())[0]?.seen).toBe(false);
  });

  test("findings stay when their device leaves the space", async () => {
    await raise({ deviceId: cam.id, summary: "x" });
    await call("DELETE", `/spaces/${space.id}/devices/${cam.id}`);
    expect(await list()).toHaveLength(1);
  });

  test("deleting a device deletes its findings everywhere", async () => {
    const other = await createSpace("Other");
    await call("PUT", `/spaces/${other.id}/devices/${cam.id}`);
    await raise({ deviceId: cam.id, summary: "here" });
    await call<Finding>("POST", `/spaces/${other.id}/findings`, {
      deviceId: cam.id,
      summary: "there",
    });
    await raise({ deviceId: air.id, summary: "kept" });
    await call("DELETE", `/devices/${cam.id}`);
    expect(summaries(await list())).toEqual(["kept"]);
    expect(
      (await call<Array<Finding>>("GET", `/spaces/${other.id}/findings`)).body,
    ).toEqual([]);
  });

  test("raising a finding doesn't change the space", async () => {
    clock += 1000;
    await raise({ deviceId: cam.id, summary: "x" });
    expect(
      (await call<Space>("GET", `/spaces/${space.id}`)).body.updatedAt,
    ).toBe(T0);
  });
});

describe("conversations", () => {
  test("start, reply and list", async () => {
    const space = await createSpace();
    clock += 1000;
    const started = await call<Conversation>(
      "POST",
      `/spaces/${space.id}/conversations`,
      {
        text: "  Why is the planer leaving snipe?  ",
      },
    );
    expect(started.status).toBe(201);
    expect(started.body).toMatchObject({
      spaceId: space.id,
      title: "Why is the planer leaving snipe?",
      createdAt: T0 + 1000,
      updatedAt: T0 + 1000,
    });
    expect(started.body.messages).toEqual([
      { role: "user", text: "Why is the planer leaving snipe?" },
      { role: "assistant", text: "Reply to: Why is the planer leaving snipe?" },
    ]);
    expect(started.body.sessionId).toBe("sesn-1");

    clock += 1000;
    const replied = await call<Conversation>(
      "POST",
      `/conversations/${started.body.id}/messages`,
      { text: "Thanks" },
    );
    expect(replied.body.messages).toHaveLength(4);
    expect(replied.body.messages.slice(2)).toEqual([
      { role: "user", text: "Thanks" },
      { role: "assistant", text: "Reply to: Thanks" },
    ]);
    expect(replied.body.sessionId).toBe("sesn-1");
    expect(replied.body.updatedAt).toBe(T0 + 2000);

    expect(
      (await call<Conversation>("GET", `/conversations/${started.body.id}`))
        .body,
    ).toEqual(replied.body);
    expect(
      (await call<Space>("GET", `/spaces/${space.id}`)).body.updatedAt,
    ).toBe(T0 + 2000);
  });

  test("the agent gets the space, the session and the history", async () => {
    const space = await createSpace("Woodshop", "Wear goggles.");
    await addDevice(space.id, "Saw cam");
    const started = await call<Conversation>(
      "POST",
      `/spaces/${space.id}/conversations`,
      { text: "Hi" },
    );
    await call("POST", `/conversations/${started.body.id}/messages`, {
      text: "Again",
    });

    const [first, second] = assistant.turns;
    expect(first).toMatchObject({ text: "Hi", history: [] });
    expect(first?.sessionId).toBeUndefined();
    expect(first?.space).toMatchObject({
      name: "Woodshop",
      instructions: "Wear goggles.",
    });
    expect(first?.devices).toEqual([
      {
        id: expect.any(String),
        name: "Saw cam",
        kind: "camera",
        manufacturer: "Lumen",
        model: "W2",
        description: expect.any(String),
        online: false,
        serialNumber: null,
        firmwareVersion: null,
        area: null,
        state: null,
        capabilities: expect.arrayContaining([
          { name: "device_info", description: expect.any(String) },
          { name: "capture_frame", description: expect.any(String) },
        ]),
      },
    ]);
    expect(second).toMatchObject({
      text: "Again",
      sessionId: "sesn-1",
      history: started.body.messages,
    });
  });

  test("the agent's steps are stored with its reply", async () => {
    const space = await createSpace();
    assistant.steps = [
      { type: "text", text: "Let me check." },
      {
        type: "tool",
        name: "read",
        summary: "Read arm.json",
        input: '{"file_path":"/x/arm.json"}',
        output: "{}",
        isError: false,
      },
    ];
    const started = await call<Conversation>(
      "POST",
      `/spaces/${space.id}/conversations`,
      { text: "Hi" },
    );
    expect(started.body.messages).toEqual([
      { role: "user", text: "Hi" },
      { role: "assistant", text: "Reply to: Hi", steps: assistant.steps },
    ]);
  });

  test("an agent failure is a 502 and stores nothing", async () => {
    const space = await createSpace();
    const started = (
      await call<Conversation>("POST", `/spaces/${space.id}/conversations`, {
        text: "Hi",
      })
    ).body;
    assistant.failWith = "This chat reached its spending limit.";

    const reply = await call<{ error: string }>(
      "POST",
      `/conversations/${started.id}/messages`,
      { text: "Again" },
    );
    expect(reply).toEqual({
      status: 502,
      body: { error: "This chat reached its spending limit." },
    });
    expect(
      (await call<Conversation>("GET", `/conversations/${started.id}`)).body
        .messages,
    ).toHaveLength(2);

    const start = await call("POST", `/spaces/${space.id}/conversations`, {
      text: "New",
    });
    expect(start.status).toBe(502);
    expect(
      (await call<Array<ConversationSummary>>("GET", "/conversations")).body,
    ).toHaveLength(1);
  });

  test("without an agent, chats explain how to set one up", async () => {
    const bare = new Hono()
      .basePath("/api")
      .route("/", spaceRoutes(new MemoryStore(demoSeed(T0))));
    const res = await bare.request("/api/spaces/workshop/conversations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Hi" }),
    });
    expect(res.status).toBe(502);
    expect(await res.text()).toContain("ant apply");
  });

  test("long prompts get a truncated title", async () => {
    const space = await createSpace();
    const res = await call<Conversation>(
      "POST",
      `/spaces/${space.id}/conversations`,
      {
        text: "x".repeat(100),
      },
    );
    expect(res.body.title).toHaveLength(58);
    expect(res.body.title.endsWith("…")).toBe(true);
  });

  test("list is most recently updated first, filterable and limited, without messages", async () => {
    const a = await createSpace("A");
    const b = await createSpace("B");
    const first = (
      await call<Conversation>("POST", `/spaces/${a.id}/conversations`, {
        text: "first",
      })
    ).body;
    clock += 1000;
    await call("POST", `/spaces/${b.id}/conversations`, { text: "second" });
    clock += 1000;
    await call("POST", `/conversations/${first.id}/messages`, { text: "bump" });

    const all = (
      await call<Array<ConversationSummary>>("GET", "/conversations")
    ).body;
    expect(all.map((c) => c.title)).toEqual(["first", "second"]);
    expect(all[0]).not.toHaveProperty("messages");

    const forB = (
      await call<Array<ConversationSummary>>(
        "GET",
        `/conversations?spaceId=${b.id}`,
      )
    ).body;
    expect(forB.map((c) => c.title)).toEqual(["second"]);
    const limited = (
      await call<Array<ConversationSummary>>("GET", "/conversations?limit=1")
    ).body;
    expect(limited.map((c) => c.title)).toEqual(["first"]);
  });

  test("validation and 404s", async () => {
    const space = await createSpace();
    expect(
      (await call("POST", `/spaces/${space.id}/conversations`, { text: "  " }))
        .status,
    ).toBe(400);
    expect((await call("GET", "/conversations/nope")).status).toBe(404);
    expect(
      (await call("POST", "/conversations/nope/messages", { text: "hi" }))
        .status,
    ).toBe(404);
    for (const q of ["?limit=0", "?limit=abc", "?limit=101"]) {
      expect((await call("GET", `/conversations${q}`)).status).toBe(400);
    }
  });
});

describe("store isolation", () => {
  test("mutating a returned space doesn't change the store", async () => {
    const store = new MemoryStore();
    const space = await store.createSpace({
      name: "A",
      instructions: "",
    });
    space.name = "Mutated";
    space.deviceIds.push("x");
    expect(await store.getSpace(space.id)).toMatchObject({
      name: "A",
      deviceIds: [],
    });
  });

  test("mutating a fetched space or finding doesn't change the store", async () => {
    const store = new MemoryStore(demoSeed(T0));
    const fetched = await store.getSpace("workshop");
    fetched!.deviceIds.length = 0;
    const [listed] = await store.listSpaces();
    listed!.name = "Mutated";
    const [finding] = await store.listFindings("workshop");
    finding!.seen = true;
    const space = await store.getSpace("workshop");
    expect(space?.deviceIds).toHaveLength(4);
    expect(space?.name).toBe("Woodshop");
    expect((await store.listFindings("workshop"))[0]?.seen).toBe(false);
  });

  test("seed data is copied, not shared", async () => {
    const seed = demoSeed(T0);
    const store = new MemoryStore(seed);
    seed.spaces[0]!.name = "Mutated";
    expect((await store.getSpace("workshop"))?.name).toBe("Woodshop");
  });
});

describe("demo seed", () => {
  test("every seeded finding and chat points at a real space and device", () => {
    const seed = demoSeed(T0);
    const spaces = new Map(seed.spaces.map((s) => [s.id, s]));
    for (const f of seed.findings) {
      expect(spaces.get(f.spaceId)?.deviceIds).toContain(f.deviceId);
    }
    for (const c of seed.conversations) {
      expect(spaces.has(c.spaceId)).toBe(true);
    }
  });

  test("every space device is a seeded device", () => {
    const seed = demoSeed(T0);
    const devices = new Set(seed.devices.map((d) => d.id));
    for (const id of seed.spaces.flatMap((s) => s.deviceIds)) {
      expect(devices.has(id)).toBe(true);
    }
  });

  test("seeded data passes the API's own validation", async () => {
    const store = new MemoryStore(demoSeed(T0));
    const seeded = new Hono().basePath("/api").route("/", spaceRoutes(store));
    const res = await seeded.request("/api/spaces");
    const spaces: Array<Space> = await res.json();
    expect(spaces.map((s) => s.id)).toEqual(["workshop", "home"]);
    for (const device of demoSeed(T0).devices) {
      const added = await call("POST", "/devices", {
        name: device.name,
        typeId: device.typeId,
      });
      expect(added.status).toBe(201);
    }
  });
});
