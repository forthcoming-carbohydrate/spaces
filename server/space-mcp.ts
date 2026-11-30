import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { Hono } from "hono";
import { z } from "zod";
import { mcpPath } from "../src/lib/device-schema";
import type { Hardware } from "./hardware";
import type { DeviceStore, SpaceStore } from "./store";
import { notFound } from "./validate";
import type { Watchers } from "./watcher";

const json = <T extends object>(value: T) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value) }],
  structuredContent: value,
});

const failure = (message: string) => ({
  content: [{ type: "text" as const, text: message }],
  isError: true,
});

const readOnly = { readOnlyHint: true, destructiveHint: false };

const findingsInput = z.object({
  deviceId: z.string().optional().describe("Only findings from this device"),
  unseen: z
    .boolean()
    .optional()
    .describe("Only findings the owner hasn't marked as seen"),
  from: z
    .number()
    .optional()
    .describe("Only findings at or after this time, in Unix milliseconds"),
  to: z
    .number()
    .optional()
    .describe("Only findings at or before this time, in Unix milliseconds"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe("Findings per page, newest first"),
  cursor: z
    .string()
    .optional()
    .describe("nextCursor from the previous page, to get the page after it"),
});

// Read-only for now: spaces are managed through the REST API.
export function spaceMcpRoutes(
  store: SpaceStore & DeviceStore,
  hardware: Hardware,
  watchers: Watchers,
) {
  async function snapshots(spaceId: string) {
    return (await store.listDevices({ spaceId })).map(hardware.snapshot);
  }

  function mcpServer(spaceId: string, spaceName: string) {
    const server = new McpServer({
      name: `${spaceName} (Klaus space)`,
      version: "1.0.0",
    });

    server.registerTool(
      "get_status",
      {
        description:
          "The space's name and instructions, how many of its devices are online, whether its physical model is watching, and its unseen findings.",
        inputSchema: z.object({}),
        annotations: readOnly,
      },
      async () => {
        const space = await store.getSpace(spaceId);
        if (!space) {
          return failure("This space was deleted");
        }
        const devices = await snapshots(spaceId);
        const unseen = await store.listFindings(spaceId, { unseen: true });
        const [latest] = await store.listFindings(spaceId);
        const watch = watchers.status(spaceId);
        return json({
          name: space.name,
          instructions: space.instructions,
          devices: {
            total: devices.length,
            online: devices.filter((d) => d.online).length,
          },
          watching: {
            running: watch.running,
            stopsAt: watch.stopsAt,
            cameras: watch.streams.map((s) => s.deviceName),
          },
          findings: {
            unseen: unseen.length,
            latestAt: latest?.at ?? null,
          },
        });
      },
    );

    server.registerTool(
      "list_findings",
      {
        description:
          "Findings in this space, newest first, one page at a time. Each finding is something the space's physical model noticed, tied to the device that saw it and the time, in Unix milliseconds.",
        inputSchema: findingsInput,
        annotations: readOnly,
      },
      async (args: z.output<typeof findingsInput>) => {
        const page = await store.findingsPage(spaceId, args);
        return page
          ? json(page)
          : failure("That cursor isn't valid. Start again without one.");
      },
    );

    server.registerTool(
      "list_devices",
      {
        description:
          "The space's devices: what each is, where, whether it is online, its latest readings and capabilities, and the path of its own MCP server, which has its tools.",
        inputSchema: z.object({}),
        annotations: readOnly,
      },
      async () =>
        json({
          devices: (await snapshots(spaceId)).map((device) => ({
            ...device,
            mcpPath: mcpPath(device.id),
          })),
        }),
    );

    return server;
  }

  return new Hono().all("/spaces/:spaceId/mcp", async (c) => {
    const space = await store.getSpace(c.req.param("spaceId"));
    if (!space) {
      return c.json(notFound("Space"), 404);
    }
    return createMcpHandler(() => mcpServer(space.id, space.name)).fetch(
      c.req.raw,
    );
  });
}
