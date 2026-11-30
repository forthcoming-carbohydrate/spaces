import { beforeEach, describe, expect, test } from "bun:test";
import { Hono } from "hono";
import type { LiveDevice } from "../src/lib/device-protocol";
import type {
  Device,
  DeviceStatus,
  DeviceType,
  ToolResult,
} from "../src/lib/device-schema";
import { deviceRoutes } from "./devices";
import { createHardware, deviceTypes } from "./hardware";
import type { HardwareLink } from "./hardware";
import { spaceRoutes } from "./spaces";
import { MemoryStore } from "./store";

const T0 = 1_800_000_000_000;
let clock = T0;
let app: Hono;
let live: Map<string, LiveDevice>;
let actions: Array<{ deviceId: string; action: string; args: unknown }>;

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

const link: HardwareLink = {
  liveDevice: (id) => live.get(id),
  captureFrame: async (id) =>
    id === "cam-hw"
      ? { ok: true, jpeg: JPEG }
      : { ok: false, error: "Device has no camera" },
  runAction: async (deviceId, action, args) => {
    actions.push({ deviceId, action, args });
    return action === "dock"
      ? { ok: false, error: "Already docked" }
      : { ok: true, result: { status: "cleaning" } };
  },
};

function liveVacuum(id: string): LiveDevice {
  return {
    id,
    name: "Robot vacuum",
    kind: "vacuum",
    area: "Hall",
    model: "Drift S3",
    serialNumber: "DS3-00000042",
    firmwareVersion: "3.0.7",
    video: true,
    actions: [
      {
        name: "clean",
        description: "Vacuum a room",
        params: {
          room: {
            type: "string",
            description: "Room to clean",
            enum: ["Kitchen", "Bedroom"],
          },
        },
      },
      { name: "dock", description: "Dock", params: {} },
    ],
    state: { status: "docked", battery_pct: 100 },
  };
}

beforeEach(() => {
  clock = T0;
  live = new Map();
  actions = [];
  const store = new MemoryStore(undefined, () => clock);
  app = new Hono()
    .basePath("/api")
    .route("/", spaceRoutes(store))
    .route("/", deviceRoutes(store, createHardware(link)));
});

async function call<T = unknown>(method: string, path: string, body?: unknown) {
  const res = await app.request(`/api${path}`, {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const parsed: T = text ? JSON.parse(text) : undefined;
  return { status: res.status, body: parsed };
}

async function createDevice(typeId = "drift-s3", name = "Vacuum") {
  const res = await call<Device>("POST", "/devices", { name, typeId });
  expect(res.status).toBe(201);
  return res.body;
}

async function connect(typeId = "drift-s3") {
  const device = await createDevice(typeId);
  live.set(device.id, liveVacuum(device.id));
  return device;
}

const callTool = (deviceId: string, tool: string, args?: unknown) =>
  call<ToolResult>(
    "POST",
    `/devices/${deviceId}/tools/${tool}`,
    args === undefined ? {} : { args },
  );

describe("device library", () => {
  test("lists every type without its tool definitions", async () => {
    const res = await call<Array<DeviceType>>("GET", "/device-types");
    expect(res.status).toBe(200);
    expect(res.body.map((t) => t.id)).toEqual(deviceTypes.map((t) => t.id));
    expect(res.body[0]).toEqual({
      id: "lumen-w2",
      kind: "camera",
      manufacturer: "Lumen",
      model: "W2",
      description: expect.any(String),
    });
  });

  test("type ids and tool names are unique", () => {
    const ids = deviceTypes.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const type of deviceTypes) {
      const names = type.tools.map((t) => t.name);
      expect(new Set(names).size).toBe(names.length);
      expect(names).not.toContain("device_info");
    }
  });

  test("every type answers device_info", async () => {
    for (const type of deviceTypes) {
      const device = await createDevice(type.id);
      live.set(device.id, liveVacuum(device.id));
      const status = (
        await call<DeviceStatus>("GET", `/devices/${device.id}/status`)
      ).body;
      expect(status.tools[0]?.name).toBe("device_info");
      expect(status.info).toEqual({
        manufacturer: type.manufacturer,
        model: type.model,
        serialNumber: "DS3-00000042",
        firmwareVersion: "3.0.7",
      });
    }
  });
});

describe("devices", () => {
  test("create, read, rename and list oldest first", async () => {
    const a = await createDevice("drift-s3", "  Vacuum  ");
    expect(a).toEqual({
      id: expect.any(String),
      name: "Vacuum",
      typeId: "drift-s3",
      createdAt: T0,
      updatedAt: T0,
    });
    clock += 1000;
    const b = await createDevice("lumen-w2", "Cam");

    clock += 1000;
    const renamed = await call<Device>("PATCH", `/devices/${a.id}`, {
      name: "Hall vacuum",
      typeId: "lumen-w2",
    });
    expect(renamed).toEqual({
      status: 200,
      body: { ...a, name: "Hall vacuum", updatedAt: T0 + 2000 },
    });
    expect((await call("GET", `/devices/${b.id}`)).body).toEqual(b);
    expect(
      (await call<Array<Device>>("GET", "/devices")).body.map((d) => d.name),
    ).toEqual(["Hall vacuum", "Cam"]);
  });

  test.each([
    ["missing type", { name: "Cam" }],
    ["empty type", { name: "Cam", typeId: "" }],
    ["unknown type", { name: "Cam", typeId: "acme-9000" }],
    ["empty name", { name: " ", typeId: "lumen-w2" }],
  ])("rejects %s", async (_, body) => {
    expect((await call("POST", "/devices", body)).status).toBe(400);
  });

  test("delete removes it from every space", async () => {
    const device = await createDevice();
    const space = (
      await call<{ id: string }>("POST", "/spaces", { name: "Home" })
    ).body;
    await call("PUT", `/spaces/${space.id}/devices/${device.id}`);
    expect((await call("DELETE", `/devices/${device.id}`)).status).toBe(204);
    expect(
      (await call<{ deviceIds: Array<string> }>("GET", `/spaces/${space.id}`))
        .body.deviceIds,
    ).toEqual([]);
    expect((await call("DELETE", `/devices/${device.id}`)).status).toBe(404);
  });

  test("unknown device is 404 everywhere", async () => {
    for (const [method, path, body] of [
      ["GET", "/devices/ghost"],
      ["PATCH", "/devices/ghost", { name: "x" }],
      ["DELETE", "/devices/ghost"],
      ["GET", "/devices/ghost/status"],
      ["POST", "/devices/ghost/tools/get_state", {}],
      ["POST", "/devices/ghost/mcp", {}],
    ] as const) {
      expect((await call(method, path, body)).status).toBe(404);
    }
  });
});

describe("status", () => {
  test("offline devices still list their tools", async () => {
    const device = await createDevice();
    const status = (
      await call<DeviceStatus>("GET", `/devices/${device.id}/status`)
    ).body;
    expect(status.online).toBe(false);
    expect(status.info).toBeNull();
    expect(status.tools.map((t) => t.name)).toEqual([
      "device_info",
      "get_state",
      "capture_frame",
      "clean",
      "go_to",
      "dock",
      "stop",
    ]);
  });

  test("online devices take parameter choices from the hardware", async () => {
    const device = await connect();
    const status = (
      await call<DeviceStatus>("GET", `/devices/${device.id}/status`)
    ).body;
    expect(status.online).toBe(true);
    const clean = status.tools.find((t) => t.name === "clean");
    expect(clean?.inputSchema).toMatchObject({
      properties: {
        room: { enum: ["Kitchen", "Bedroom"], description: "Room to clean" },
      },
      required: ["room"],
    });
  });
});

describe("tools", () => {
  test("device_info returns structured identity", async () => {
    const device = await connect();
    const res = await callTool(device.id, "device_info");
    expect(res.body.structuredContent).toEqual({
      manufacturer: "Drift",
      model: "S3",
      serialNumber: "DS3-00000042",
      firmwareVersion: "3.0.7",
    });
    expect(res.body.isError).toBeUndefined();
  });

  test("get_state reads the live state", async () => {
    const device = await connect();
    const res = await callTool(device.id, "get_state");
    expect(res.body.structuredContent).toEqual({
      status: "docked",
      battery_pct: 100,
    });
  });

  test("capture_frame returns a JPEG image block", async () => {
    const device = await createDevice("lumen-w2", "Cam");
    live.set(device.id, liveVacuum("cam-hw"));
    const res = await callTool(device.id, "capture_frame");
    expect(res.body.content).toEqual([
      {
        type: "image",
        data: Buffer.from(JPEG).toString("base64"),
        mimeType: "image/jpeg",
      },
    ]);
  });

  test("capture_frame on a device without a camera is an error", async () => {
    const device = await connect();
    const res = await callTool(device.id, "capture_frame");
    expect(res.body.isError).toBe(true);
  });

  test("actions run on the hardware with validated args", async () => {
    const device = await connect();
    const ok = await callTool(device.id, "clean", { room: "Kitchen" });
    expect(ok.body.structuredContent).toEqual({ status: "cleaning" });
    expect(actions).toEqual([
      { deviceId: device.id, action: "clean", args: { room: "Kitchen" } },
    ]);

    const bad = await callTool(device.id, "clean", { room: "Attic" });
    expect(bad.body.isError).toBe(true);
    expect(actions).toHaveLength(1);

    const failed = await callTool(device.id, "dock");
    expect(failed.body).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Already docked" }],
    });
  });

  test("offline devices report it instead of acting", async () => {
    const device = await createDevice();
    const res = await callTool(device.id, "clean", { room: "Kitchen" });
    expect(res.body).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Vacuum is offline" }],
    });
    expect(actions).toEqual([]);
  });

  test("unknown tool is 404", async () => {
    const device = await connect();
    expect((await callTool(device.id, "self_destruct")).status).toBe(404);
  });
});

async function rpc(deviceId: string, method: string, params: unknown = {}) {
  const res = await app.request(`/api/devices/${deviceId}/mcp`, {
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
  const message: { result: unknown } = JSON.parse(json);
  return message.result;
}

describe("MCP endpoint", () => {
  test("serves the same tools and results as the REST API", async () => {
    const device = await connect();
    expect(
      await rpc(device.id, "initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      }),
    ).toMatchObject({ serverInfo: { name: "Drift S3" } });

    const status = (
      await call<DeviceStatus>("GET", `/devices/${device.id}/status`)
    ).body;
    const [info, ...rest] = status.tools.map((t) => ({ name: t.name }));
    expect(await rpc(device.id, "tools/list")).toMatchObject({
      tools: [
        {
          ...info,
          outputSchema: {
            required: [
              "manufacturer",
              "model",
              "serialNumber",
              "firmwareVersion",
            ],
          },
        },
        ...rest,
      ],
    });

    expect(
      await rpc(device.id, "tools/call", {
        name: "device_info",
        arguments: {},
      }),
    ).toMatchObject({ structuredContent: { serialNumber: "DS3-00000042" } });
  });
});
