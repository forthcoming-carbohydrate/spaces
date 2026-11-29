import { beforeEach, describe, expect, test } from "bun:test";
import { Hono } from "hono";
import type {
  Conversation,
  ConversationSummary,
  Device,
  Finding,
  NewFindingInput,
  Space,
} from "../src/lib/space-schema";
import type { AgentTurn, Assistant } from "./agent";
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

  async reply(turn: AgentTurn) {
    this.turns.push(structuredClone(turn));
    if (this.failWith) {
      throw new Error(this.failWith);
    }
    return {
      sessionId: turn.sessionId ?? `sesn-${this.turns.length}`,
      text: `Reply to: ${turn.text}`,
    };
  }
}

beforeEach(() => {
  clock = T0;
  store = new MemoryStore(undefined, () => clock);
  assistant = new FakeAssistant();
  app = new Hono().basePath("/api").route("/", spaceRoutes(store, assistant));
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

async function addDevice(spaceId: string, name = "Shop cam") {
  const res = await call<Device>("POST", `/spaces/${spaceId}/devices`, {
    name,
    mcpUrl: "https://shop-cam.local/mcp",
  });
  expect(res.status).toBe(201);
  return res.body;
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
      devices: [],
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

  test("patch ignores unknown fields like id and devices", async () => {
    const space = await createSpace();
    const res = await call<Space>("PATCH", `/spaces/${space.id}`, {
      id: "hijack",
      devices: [{ id: "x", name: "x", mcpUrl: "https://x" }],
      name: "Renamed",
    });
    expect(res.body).toMatchObject({
      id: space.id,
      devices: [],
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
      [
        "POST",
        `/spaces/${missing}/devices`,
        { name: "x", mcpUrl: "https://x.dev" },
      ],
      ["PATCH", `/spaces/${missing}/devices/d`, { name: "x" }],
      ["DELETE", `/spaces/${missing}/devices/d`],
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

describe("devices", () => {
  test("add, rename and remove a device", async () => {
    const space = await createSpace();
    clock += 1000;
    const device = await addDevice(space.id);
    expect(device).toEqual({
      id: expect.any(String),
      name: "Shop cam",
      mcpUrl: "https://shop-cam.local/mcp",
    });

    let stored = (await call<Space>("GET", `/spaces/${space.id}`)).body;
    expect(stored.devices).toEqual([device]);
    expect(stored.updatedAt).toBe(T0 + 1000);

    clock += 1000;
    const renamed = await call<Device>(
      "PATCH",
      `/spaces/${space.id}/devices/${device.id}`,
      { name: "Saw cam" },
    );
    expect(renamed).toEqual({
      status: 200,
      body: { ...device, name: "Saw cam" },
    });
    stored = (await call<Space>("GET", `/spaces/${space.id}`)).body;
    expect(stored.devices[0]?.name).toBe("Saw cam");
    expect(stored.updatedAt).toBe(T0 + 2000);

    expect(
      (await call("DELETE", `/spaces/${space.id}/devices/${device.id}`)).status,
    ).toBe(204);
    expect(
      (await call<Space>("GET", `/spaces/${space.id}`)).body.devices,
    ).toEqual([]);
    expect(
      (await call("DELETE", `/spaces/${space.id}/devices/${device.id}`)).status,
    ).toBe(404);
  });

  test("keeps devices in insertion order with distinct ids", async () => {
    const space = await createSpace();
    const a = await addDevice(space.id, "A");
    const b = await addDevice(space.id, "B");
    expect(a.id).not.toBe(b.id);
    const stored = (await call<Space>("GET", `/spaces/${space.id}`)).body;
    expect(stored.devices.map((d) => d.name)).toEqual(["A", "B"]);
  });

  test.each([
    ["missing url", { name: "Cam" }],
    ["not a url", { name: "Cam", mcpUrl: "shop cam" }],
    ["wrong protocol", { name: "Cam", mcpUrl: "ftp://cam.local/mcp" }],
    ["javascript url", { name: "Cam", mcpUrl: "javascript:alert(1)" }],
    ["empty name", { name: " ", mcpUrl: "https://cam.local/mcp" }],
  ])("rejects %s", async (_, body) => {
    const space = await createSpace();
    expect(
      (await call("POST", `/spaces/${space.id}/devices`, body)).status,
    ).toBe(400);
  });

  test("accepts http and https MCP URLs", async () => {
    const space = await createSpace();
    for (const mcpUrl of [
      "http://localhost:3000/mcp",
      "https://cam.example.com/mcp",
    ]) {
      const res = await call("POST", `/spaces/${space.id}/devices`, {
        name: "Cam",
        mcpUrl,
      });
      expect(res.status).toBe(201);
    }
  });

  test("a device can't be reached through another space", async () => {
    const a = await createSpace("A");
    const b = await createSpace("B");
    const device = await addDevice(a.id);
    expect(
      (
        await call("PATCH", `/spaces/${b.id}/devices/${device.id}`, {
          name: "x",
        })
      ).status,
    ).toBe(404);
    expect(
      (await call("DELETE", `/spaces/${b.id}/devices/${device.id}`)).status,
    ).toBe(404);
    expect(
      (await call<Space>("GET", `/spaces/${a.id}`)).body.devices,
    ).toHaveLength(1);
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

  test("findings outlive the device that raised them", async () => {
    await raise({ deviceId: cam.id, summary: "x" });
    await call("DELETE", `/spaces/${space.id}/devices/${cam.id}`);
    expect(await list()).toHaveLength(1);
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
      devices: [{ name: "Saw cam" }],
    });
    expect(second).toMatchObject({
      text: "Again",
      sessionId: "sesn-1",
      history: started.body.messages,
    });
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
    space.devices.push({ id: "x", name: "x", mcpUrl: "https://x" });
    expect(await store.getSpace(space.id)).toMatchObject({
      name: "A",
      devices: [],
    });
  });

  test("mutating a fetched space or finding doesn't change the store", async () => {
    const store = new MemoryStore(demoSeed(T0));
    const fetched = await store.getSpace("workshop");
    fetched!.devices.length = 0;
    const [listed] = await store.listSpaces();
    listed!.name = "Mutated";
    const [finding] = await store.listFindings("workshop");
    finding!.seen = true;
    const space = await store.getSpace("workshop");
    expect(space?.devices).toHaveLength(4);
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
      expect(spaces.get(f.spaceId)?.devices.map((d) => d.id)).toContain(
        f.deviceId,
      );
    }
    for (const c of seed.conversations) {
      expect(spaces.has(c.spaceId)).toBe(true);
    }
  });

  test("seeded data passes the API's own validation", async () => {
    const store = new MemoryStore(demoSeed(T0));
    const seeded = new Hono().basePath("/api").route("/", spaceRoutes(store));
    const res = await seeded.request("/api/spaces");
    const spaces: Array<Space> = await res.json();
    expect(spaces.map((s) => s.id)).toEqual(["workshop", "home"]);
    const target = await createSpace();
    for (const device of spaces.flatMap((s) => s.devices)) {
      const added = await call("POST", `/spaces/${target.id}/devices`, {
        name: device.name,
        mcpUrl: device.mcpUrl,
      });
      expect(added.status).toBe(201);
    }
  });
});
