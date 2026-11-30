import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Hono } from "hono";
import type { LiveDevice } from "../src/lib/device-protocol";
import { agentTime } from "../src/lib/time";
import type {
  Finding,
  FindingPage,
  WatchStatus,
} from "../src/lib/space-schema";
import { createHardware } from "./hardware";
import type {
  Frame,
  PhysicalModel,
  PhysicalOutput,
  PhysicalStream,
  PhysicalTask,
  StreamStats,
} from "./physical-model";
import { spaceMcpRoutes } from "./space-mcp";
import { MemoryStore } from "./store";
import { watchRoutes } from "./watch";
import { createWatchers } from "./watcher";
import type { Watchers } from "./watcher";

const T0 = 1_800_000_000_000;
let clock = T0;

class FakeStream implements PhysicalStream {
  pushed: Array<Frame> = [];
  stats: StreamStats = {
    framesSampled: 0,
    framesSkipped: 0,
    modelCalls: 0,
    findings: 0,
    lastDelta: null,
    lastNotes: null,
    lastError: null,
    lastObservedAt: null,
  };

  constructor(
    readonly task: PhysicalTask,
    private outputs: Array<string>,
  ) {}

  async push(frame: Frame): Promise<Array<PhysicalOutput>> {
    this.pushed.push(frame);
    this.stats.framesSampled++;
    return this.outputs.splice(0).map((summary) => ({
      at: frame.at,
      summary,
      actions: summary.startsWith("Danger")
        ? [{ deviceId: "breaker", action: "cut_power" }]
        : [],
    }));
  }
}

class FakeModel implements PhysicalModel {
  streams: Array<FakeStream> = [];
  outputs: Array<string> = [];

  open(task: PhysicalTask) {
    const stream = new FakeStream(task, this.outputs);
    this.streams.push(stream);
    return stream;
  }
}

const live = (id: string, video: boolean, area: string): LiveDevice => ({
  id,
  name: id,
  kind: video ? "camera" : "sensor",
  area,
  model: "test",
  serialNumber: "SN",
  firmwareVersion: "1",
  video,
  actions: [],
  state: {},
});

let store: MemoryStore;
let model: FakeModel;
let watchers: Watchers;
let app: Hono;
let liveDevices: Map<string, LiveDevice>;
let frames: Map<string, Uint8Array<ArrayBuffer>>;
let captures: Array<string>;
let actuatorCalls: Array<string>;

beforeEach(() => {
  clock = T0;
  const device = (id: string, name: string, typeId: string) => ({
    id,
    name,
    typeId,
    createdAt: T0,
    updatedAt: T0,
  });
  store = new MemoryStore(
    {
      devices: [
        device("shop-cam", "Shop camera", "lumen-w2"),
        device("bench-cam", "Bench camera", "lumen-w2"),
        device("air", "Air quality monitor", "aeris-aq1"),
        device("breaker", "Machine circuit breaker", "ampwise-cb4"),
      ],
      spaces: [
        {
          id: "shop",
          name: "Woodshop",
          instructions: "Flag anyone at the saw without eye protection.",
          deviceIds: ["shop-cam", "bench-cam", "air", "breaker"],
          operableDeviceIds: ["breaker"],
          createdAt: T0,
          updatedAt: T0,
        },
      ],
      findings: [],
      conversations: [],
    },
    () => clock,
  );
  liveDevices = new Map([
    ["shop-cam", live("shop-cam", true, "Table saw")],
    ["air", live("air", false, "Bench")],
  ]);
  frames = new Map();
  captures = [];
  const link = {
    liveDevice: (id: string) => liveDevices.get(id),
    captureFrame: async (id: string) => {
      captures.push(id);
      const jpeg = frames.get(id);
      return jpeg
        ? { ok: true as const, jpeg }
        : { ok: false as const, error: "No frame" };
    },
    runAction: async () => ({ ok: false as const, error: "no" }),
  };
  model = new FakeModel();
  actuatorCalls = [];
  const actuators = {
    simpleActions: (device: { id: string }) =>
      device.id === "breaker"
        ? [{ name: "cut_power", description: "Cut power" }]
        : [],
    callTool: async (device: { id: string }, tool: string) => {
      actuatorCalls.push(`${device.id}/${tool}`);
      return { content: [{ type: "text" as const, text: "Done" }] };
    },
  };
  watchers = createWatchers(store, model, link, actuators, {
    intervalMs: 3_600_000,
    durationMs: 600_000,
    now: () => clock,
  });
  app = new Hono()
    .basePath("/api")
    .route("/", watchRoutes(store, watchers))
    .route("/", spaceMcpRoutes(store, createHardware(link), watchers));
});

afterEach(() => watchers.stopAll());

async function call<T>(method: string, path: string) {
  const res = await app.request(`/api${path}`, { method });
  const body: T = JSON.parse(await res.text());
  return { status: res.status, body };
}

const newFrame = (byte: number) => new Uint8Array([byte]);

describe("watching a space", () => {
  test("opens one stream per online camera, with the space's instructions", async () => {
    frames.set("shop-cam", newFrame(1));
    const started = await call<WatchStatus>("PUT", "/spaces/shop/watch");
    expect(started.status).toBe(200);
    await watchers.sample("shop");

    expect(model.streams.map((s) => s.task)).toEqual([
      {
        instructions: "Flag anyone at the saw without eye protection.",
        camera: "Shop camera (Table saw)",
        actions: [
          {
            deviceId: "breaker",
            deviceName: "Machine circuit breaker",
            action: "cut_power",
            description: "Cut power",
          },
        ],
      },
    ]);
    const { body } = await call<WatchStatus>("GET", "/spaces/shop/watch");
    expect(body).toMatchObject({
      running: true,
      startedAt: T0,
      stopsAt: T0 + 600_000,
      streams: [{ deviceId: "shop-cam", deviceName: "Shop camera" }],
    });
  });

  test("stores the model's outputs as findings from that camera", async () => {
    frames.set("shop-cam", newFrame(1));
    model.outputs.push("Someone is at the table saw without glasses.");
    await watchers.start("shop");
    await watchers.sample("shop");

    const findings = await store.listFindings("shop");
    expect(findings).toMatchObject([
      {
        deviceId: "shop-cam",
        summary: "Someone is at the table saw without glasses.",
        at: T0,
      },
    ]);
  });

  test("offers the space's actions and runs the ones a finding takes", async () => {
    frames.set("shop-cam", newFrame(1));
    model.outputs.push("Danger: the table saw fell over.");
    await watchers.start("shop");
    await watchers.sample("shop");

    expect(model.streams[0]?.task.actions).toEqual([
      {
        deviceId: "breaker",
        deviceName: "Machine circuit breaker",
        action: "cut_power",
        description: "Cut power",
      },
    ]);
    expect(actuatorCalls).toEqual(["breaker/cut_power"]);
    expect((await store.listFindings("shop"))[0]?.summary).toBe(
      "Danger: the table saw fell over. Ran cut_power on the Machine circuit breaker.",
    );
  });

  test("offers and runs no actions on devices Klaus may only watch", async () => {
    await store.updateSpace("shop", { operableDeviceIds: [] });
    frames.set("shop-cam", newFrame(1));
    model.outputs.push("Danger: the table saw fell over.");
    await watchers.start("shop");
    await watchers.sample("shop");

    expect(model.streams[0]?.task.actions).toEqual([]);
    expect(actuatorCalls).toEqual([]);
    expect((await store.listFindings("shop"))[0]?.summary).toBe(
      "Danger: the table saw fell over. Didn't cut_power: Klaus isn't allowed to operate the Machine circuit breaker.",
    );
  });

  test("reopens the stream without actions when the owner turns operating off", async () => {
    frames.set("shop-cam", newFrame(1));
    await watchers.start("shop");
    await watchers.sample("shop");
    await store.updateSpace("shop", { operableDeviceIds: [] });
    await watchers.sample("shop");

    expect(model.streams.map((s) => s.task.actions.length)).toEqual([1, 0]);
  });

  test("keeps the action outcome when the summary is too long", async () => {
    frames.set("shop-cam", newFrame(1));
    model.outputs.push(`Danger: ${"x".repeat(3000)}`);
    await watchers.start("shop");
    await watchers.sample("shop");

    const summary = (await store.listFindings("shop"))[0]?.summary ?? "";
    expect(summary).toHaveLength(2000);
    expect(summary).toEndWith(
      " Ran cut_power on the Machine circuit breaker.",
    );
  });

  test("doesn't repeat an action that just ran", async () => {
    frames.set("shop-cam", newFrame(1));
    model.outputs.push("Danger: the saw fell over.");
    await watchers.start("shop");
    await watchers.sample("shop");
    clock += 5000;
    model.outputs.push("Danger: the saw is still down.");
    await watchers.sample("shop");

    expect(actuatorCalls).toEqual(["breaker/cut_power"]);
    expect((await store.listFindings("shop"))[0]?.summary).toBe(
      "Danger: the saw is still down. cut_power on the Machine circuit breaker had already run.",
    );
  });

  test("captures a still from each camera every sample", async () => {
    frames.set("shop-cam", newFrame(1));
    await watchers.start("shop");
    await watchers.sample("shop");
    frames.set("shop-cam", newFrame(2));
    await watchers.sample("shop");
    expect(captures).toEqual(["shop-cam", "shop-cam"]);
    expect(model.streams[0]?.pushed.map((f) => f.jpeg[0])).toEqual([1, 2]);
  });

  test("skips a camera whose capture fails or that went offline", async () => {
    await watchers.start("shop");
    await watchers.sample("shop");
    liveDevices.delete("shop-cam");
    frames.set("shop-cam", newFrame(1));
    await watchers.sample("shop");
    expect(captures).toEqual(["shop-cam"]);
    expect(model.streams[0]?.pushed).toEqual([]);
  });

  test("reopens streams when the instructions change", async () => {
    await watchers.start("shop");
    await watchers.sample("shop");
    await store.updateSpace("shop", { instructions: "Flag sawdust piles." });
    await watchers.sample("shop");
    expect(model.streams.map((s) => s.task.instructions)).toEqual([
      "Flag anyone at the saw without eye protection.",
      "Flag sawdust piles.",
    ]);
  });

  test("stops by itself once its time is up", async () => {
    await watchers.start("shop");
    await watchers.sample("shop");
    clock += 600_000;
    await watchers.sample("shop");
    expect(watchers.status("shop").running).toBe(false);
  });

  test("keeps a stream's memory when its camera drops offline", async () => {
    frames.set("shop-cam", newFrame(1));
    await watchers.start("shop");
    await watchers.sample("shop");
    liveDevices.delete("shop-cam");
    await watchers.sample("shop");
    expect(model.streams).toHaveLength(1);
  });

  test("doesn't store findings from a sample that finishes after a stop", async () => {
    frames.set("shop-cam", newFrame(1));
    model.outputs.push("Late finding.");
    await watchers.start("shop");
    watchers.stop("shop");
    await Bun.sleep(0);
    expect(await store.listFindings("shop")).toEqual([]);
  });

  test("stops when asked", async () => {
    await watchers.start("shop");
    const { body } = await call<WatchStatus>("DELETE", "/spaces/shop/watch");
    expect(body.running).toBe(false);
    expect(watchers.status("shop").running).toBe(false);
  });

  test("unknown space is 404", async () => {
    expect((await call("PUT", "/spaces/nope/watch")).status).toBe(404);
    expect((await call("GET", "/spaces/nope/watch")).status).toBe(404);
  });
});

async function rpc<T>(spaceId: string, method: string, params: unknown = {}) {
  const res = await app.request(`/api/spaces/${spaceId}/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  expect(res.status).toBe(200);
  const text = await res.text();
  const json = text.startsWith("{")
    ? text
    : (text.split("\n").find((l) => l.startsWith("data: ")) ?? "").slice(6);
  const message: { result: T } = JSON.parse(json);
  return message.result;
}

type ToolResult<T> = { structuredContent: T; isError?: boolean };

const tool = <T>(
  name: string,
  args: Record<string, string | number | boolean> = {},
) => rpc<ToolResult<T>>("shop", "tools/call", { name, arguments: args });

describe("space MCP server", () => {
  beforeEach(async () => {
    for (let i = 0; i < 5; i++) {
      clock = T0 + i * 1000;
      await store.addFinding("shop", {
        deviceId: i % 2 ? "air" : "shop-cam",
        summary: `Finding ${i}`,
      });
    }
  });

  test("lists three read-only tools", async () => {
    const { tools } = await rpc<{
      tools: Array<{ name: string; annotations: { readOnlyHint: boolean } }>;
    }>("shop", "tools/list");
    expect(tools.map((t) => [t.name, t.annotations.readOnlyHint])).toEqual([
      ["get_status", true],
      ["list_findings", true],
      ["list_devices", true],
    ]);
  });

  test("get_status summarises the space", async () => {
    const result = await tool("get_status");
    expect(result.structuredContent).toEqual({
      name: "Woodshop",
      instructions: "Flag anyone at the saw without eye protection.",
      devices: { total: 4, online: 2 },
      watching: { running: false, stopsAt: null, cameras: [] },
      findings: { total: 5, latest: agentTime(T0 + 4000) },
    });
  });

  test("list_findings pages through findings newest first", async () => {
    const first = await tool<FindingPage>("list_findings", { limit: 2 });
    expect(first.structuredContent.findings.map((f) => f.summary)).toEqual([
      "Finding 4",
      "Finding 3",
    ]);

    clock = T0 + 9000;
    await store.addFinding("shop", { deviceId: "air", summary: "Newer" });

    const summaries: Array<string> = [];
    let cursor = first.structuredContent.nextCursor;
    while (cursor) {
      const page = await tool<FindingPage>("list_findings", {
        limit: 2,
        cursor,
      });
      summaries.push(
        ...page.structuredContent.findings.map((f: Finding) => f.summary),
      );
      cursor = page.structuredContent.nextCursor;
    }
    expect(summaries).toEqual(["Finding 2", "Finding 1", "Finding 0"]);
  });

  test("list_findings gives each finding a readable time", async () => {
    const result = await tool<{ findings: Array<Finding & { time: string }> }>(
      "list_findings",
      { limit: 1 },
    );
    const [finding] = result.structuredContent.findings;
    expect(finding?.time).toBe(agentTime(T0 + 4000));
    expect(finding?.time).toContain("UTC");
  });

  test("list_findings filters by device", async () => {
    const result = await tool<FindingPage>("list_findings", {
      deviceId: "air",
    });
    expect(result.structuredContent).toMatchObject({
      findings: [{ summary: "Finding 3" }, { summary: "Finding 1" }],
      nextCursor: null,
    });
  });

  test("list_findings rejects a cursor it didn't issue", async () => {
    const result = await tool("list_findings", { cursor: "nonsense" });
    expect(result.isError).toBe(true);
  });

  test("list_devices gives each device's MCP path", async () => {
    const result = await tool<{
      devices: Array<{ id: string; online: boolean; mcpPath: string }>;
    }>("list_devices");
    expect(
      result.structuredContent.devices.map((d) => [d.id, d.online, d.mcpPath]),
    ).toEqual([
      ["shop-cam", true, "/api/devices/shop-cam/mcp"],
      ["bench-cam", false, "/api/devices/bench-cam/mcp"],
      ["air", true, "/api/devices/air/mcp"],
      ["breaker", false, "/api/devices/breaker/mcp"],
    ]);
  });

  test("unknown space is 404", async () => {
    const res = await app.request("/api/spaces/nope/mcp", { method: "POST" });
    expect(res.status).toBe(404);
  });
});
