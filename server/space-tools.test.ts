import { beforeEach, describe, expect, test } from "bun:test";
import { Hono } from "hono";
import type { LiveDevice } from "../src/lib/device-protocol";
import { agentSystemPrompt } from "./agent";
import { deviceRoutes } from "./devices";
import { createHardware } from "./hardware";
import type { PhysicalModel } from "./physical-model";
import { spaceMcpRoutes } from "./space-mcp";
import { spaceToolbox } from "./space-tools";
import type { Toolbox } from "./space-tools";
import { MemoryStore } from "./store";
import { createWatchers } from "./watcher";

const T0 = 1_800_000_000_000;

const camera: LiveDevice = {
  id: "cam",
  name: "cam",
  kind: "camera",
  area: "Bench",
  model: "W2",
  serialNumber: "LW2-1",
  firmwareVersion: "1",
  video: true,
  actions: [],
  state: { recording: true },
};

let store: MemoryStore;
let toolbox: Toolbox;

beforeEach(async () => {
  store = new MemoryStore(
    {
      devices: [
        {
          id: "cam",
          name: "Bench camera",
          typeId: "lumen-w2",
          createdAt: T0,
          updatedAt: T0,
        },
      ],
      spaces: [
        {
          id: "shop",
          name: "Woodshop",
          instructions: "Flag spills.",
          deviceIds: ["cam"],
          operableDeviceIds: [],
          createdAt: T0,
          updatedAt: T0,
        },
      ],
      findings: [],
      conversations: [],
    },
    () => T0,
  );
  await store.addFinding("shop", { deviceId: "cam", summary: "A spill." });
  const link = {
    liveDevice: (id: string) => (id === "cam" ? camera : undefined),
    captureFrame: async () => ({
      ok: true as const,
      jpeg: new Uint8Array([0xff, 0xd8]),
    }),
    runAction: async () => ({ ok: false as const, error: "no" }),
  };
  const hardware = createHardware(link);
  const idleModel: PhysicalModel = {
    open: () => {
      throw new Error("not watching");
    },
  };
  const app = new Hono()
    .basePath("/api")
    .route("/", deviceRoutes(store, hardware))
    .route(
      "/",
      spaceMcpRoutes(store, hardware, createWatchers(store, idleModel, link, hardware)),
    );
  toolbox = spaceToolbox(store, (request) => app.fetch(request));
});

const textOf = async (name: string, input: unknown = {}) => {
  const output = await toolbox.run(name, input);
  const [block] = output.content;
  return { ...output, text: block?.type === "text" ? block.text : "" };
};

describe("chat agent tools", () => {
  test("declares one custom tool per read", () => {
    expect(toolbox.definitions.map((d) => d.name)).toEqual([
      "list_spaces",
      "space_status",
      "space_findings",
      "space_devices",
      "device_read",
    ]);
  });

  test("list_spaces names each space and its id", async () => {
    expect(JSON.parse((await textOf("list_spaces")).text)).toEqual([
      { id: "shop", name: "Woodshop" },
    ]);
  });

  test("space tools read the space's MCP server", async () => {
    const status = await textOf("space_status", { space_id: "shop" });
    expect(JSON.parse(status.text)).toMatchObject({
      name: "Woodshop",
      devices: { total: 1, online: 1 },
      findings: { total: 1 },
    });

    const findings = await textOf("space_findings", {
      space_id: "shop",
      device_id: "cam",
    });
    expect(JSON.parse(findings.text)).toMatchObject({
      findings: [{ summary: "A spill.", deviceId: "cam" }],
      nextCursor: null,
    });
  });

  test("capture_frame comes back as an image", async () => {
    const output = await toolbox.run("device_read", {
      device_id: "cam",
      tool: "capture_frame",
    });
    expect(output).toEqual({
      isError: false,
      content: [
        {
          type: "image",
          source: { type: "base64", media_type: "image/jpeg", data: "/9g=" },
        },
      ],
    });
  });

  test("device_read only allows reads", async () => {
    const output = await toolbox.run("device_read", {
      device_id: "cam",
      tool: "clean",
    });
    expect(output.isError).toBe(true);
  });

  test("device_read refuses devices outside the user's spaces", async () => {
    await store.removeDeviceFromSpace("shop", "cam");
    const output = await textOf("device_read", {
      device_id: "cam",
      tool: "get_state",
    });
    expect(output.isError).toBe(true);
    expect(output.text).toContain("isn't in any");
  });

  test("reports an MCP tool's error to the agent", async () => {
    const output = await toolbox.run("space_findings", {
      space_id: "shop",
      cursor: "not-a-cursor",
    });
    expect(output.isError).toBe(true);
  });

  test("an unknown space is an error the agent can act on", async () => {
    const output = await textOf("space_status", { space_id: "nope" });
    expect(output.isError).toBe(true);
    expect(output.text).toContain("list_spaces");
  });
});

describe("agent system prompt", () => {
  test("is the agent file without its frontmatter", () => {
    const prompt = agentSystemPrompt();
    expect(prompt.startsWith("You are Klaus")).toBe(true);
    expect(prompt).toContain("## Live tools");
    expect(prompt).not.toContain("agent_toolset_20260401");
  });

  test("keeps a file without frontmatter whole, and handles CRLF", () => {
    expect(agentSystemPrompt("Just a prompt.")).toBe("Just a prompt.");
    expect(agentSystemPrompt("---\r\nname: x\r\n---\r\nBody")).toBe("Body");
  });
});
