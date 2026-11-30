import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { mcpPath, toolContentSchema } from "../src/lib/device-schema";
import type { SpaceStore } from "./store";

type ToolDefinition = Anthropic.Beta.Agents.BetaManagedAgentsCustomToolParams;
type ResultBlock = NonNullable<
  Anthropic.Beta.Sessions.BetaManagedAgentsUserCustomToolResultEventParams["content"]
>[number];

type McpArguments = Partial<Record<string, string | number>>;

export type ToolOutput = { content: Array<ResultBlock>; isError: boolean };

export interface Toolbox {
  definitions: Array<ToolDefinition>;
  run(name: string, input: unknown): Promise<ToolOutput>;
}

const toolSchema = (schema: z.ZodObject) => {
  const {
    $schema: _,
    type: __,
    ...json
  } = z.toJSONSchema(schema, {
    io: "input",
  });
  return { type: "object" as const, ...json };
};

const spaceId = z.string().describe("The space's id, from list_spaces");

const inputs = {
  list_spaces: z.object({}),
  space_status: z.object({ space_id: spaceId }),
  space_findings: z.object({
    space_id: spaceId,
    device_id: z.string().optional().describe("Only findings from this device"),
    from: z
      .number()
      .optional()
      .describe("Only findings at or after this time, in Unix milliseconds"),
    to: z
      .number()
      .optional()
      .describe("Only findings at or before this time, in Unix milliseconds"),
    limit: z.number().int().min(1).max(100).optional(),
    cursor: z
      .string()
      .optional()
      .describe("nextCursor from the previous page, to get the page after it"),
  }),
  space_devices: z.object({ space_id: spaceId }),
  device_read: z.object({
    device_id: z.string().describe("The device's id, from space_devices"),
    tool: z
      .enum(["device_info", "get_state", "capture_frame"])
      .describe(
        "device_info: what the device is. get_state: its current readings. capture_frame: a still from its camera, taken now.",
      ),
  }),
};

const toolNames = [
  "list_spaces",
  "space_status",
  "space_findings",
  "space_devices",
  "device_read",
] as const;

const descriptions: Record<(typeof toolNames)[number], string> = {
  list_spaces: "List the user's spaces with their ids and names.",
  space_status:
    "A space's current status, read live: its instructions, how many devices are online, whether its physical model is watching the cameras, and how many findings it has.",
  space_findings:
    "A space's findings, newest first, read live. Each is something the space's physical model saw on a camera, with the device, a readable `time` and `at`, the same time in Unix milliseconds for the from and to filters.",
  space_devices:
    "A space's devices, read live: what each is, where, whether it is online, its current readings and what it can do.",
  device_read:
    "Read from one device's own MCP server, live. Only reads; it can't operate the device.",
};

const mcpResponseSchema = z.union([
  z.object({
    result: z.object({
      content: z.array(toolContentSchema),
      isError: z.boolean().optional(),
    }),
  }),
  z.object({ error: z.object({ message: z.string() }) }),
]);

const imageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

// Streamable HTTP answers with plain JSON or an SSE stream whose data lines
// can include notifications before the result.
function parseMcpBody(body: string) {
  const candidates = body.trimStart().startsWith("{")
    ? [body]
    : body
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5));
  for (const candidate of candidates) {
    try {
      const parsed = mcpResponseSchema.safeParse(JSON.parse(candidate));
      if (parsed.success) {
        return parsed.data;
      }
    } catch {
      continue;
    }
  }
  return undefined;
}

const text = (value: string): ResultBlock => ({ type: "text", text: value });

const failure = (message: string): ToolOutput => ({
  content: [text(message)],
  isError: true,
});

const spacePath = (id: string) => `/api/spaces/${encodeURIComponent(id)}/mcp`;

// The chat agent runs in Anthropic's cloud, which can't reach this server's
// MCP endpoints, so its tools are custom tools that this server answers by
// calling those endpoints in-process.
export function spaceToolbox(
  store: SpaceStore,
  fetchMcp: (request: Request) => Response | Promise<Response>,
): Toolbox {
  async function callMcp(
    path: string,
    name: string,
    args: McpArguments,
  ): Promise<ToolOutput> {
    const response = await fetchMcp(
      new Request(new URL(path, "http://klaus.internal"), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          "mcp-protocol-version": "2025-06-18",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name, arguments: args },
        }),
      }),
    );
    if (response.status === 404) {
      return failure(
        "Not found. Check the id with list_spaces or space_devices.",
      );
    }
    const message = parseMcpBody(await response.text());
    if (!message) {
      return failure(`The MCP server answered with status ${response.status}.`);
    }
    if ("error" in message) {
      return failure(message.error.message);
    }
    return {
      isError: message.result.isError ?? false,
      content: message.result.content.map((block) =>
        block.type === "text"
          ? text(block.text)
          : imageTypes.has(block.mimeType)
            ? {
                type: "image",
                source: {
                  type: "base64",
                  media_type: block.mimeType,
                  data: block.data,
                },
              }
            : text(`[An image in ${block.mimeType}, which can't be shown]`),
      ),
    };
  }

  async function inSomeSpace(deviceId: string) {
    return (await store.listSpaces()).some((s) =>
      s.deviceIds.includes(deviceId),
    );
  }

  async function run(name: string, input: unknown): Promise<ToolOutput> {
    try {
      return await runTool(name, input);
    } catch (error) {
      return failure(
        `The tool failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async function runTool(name: string, input: unknown): Promise<ToolOutput> {
    switch (name) {
      case "list_spaces": {
        const spaces = await store.listSpaces();
        return {
          content: [
            text(JSON.stringify(spaces.map(({ id, name }) => ({ id, name })))),
          ],
          isError: false,
        };
      }
      case "space_status": {
        const args = inputs.space_status.safeParse(input);
        return args.success
          ? callMcp(spacePath(args.data.space_id), "get_status", {})
          : failure(z.prettifyError(args.error));
      }
      case "space_findings": {
        const args = inputs.space_findings.safeParse(input);
        if (!args.success) {
          return failure(z.prettifyError(args.error));
        }
        const { space_id, device_id: deviceId, ...rest } = args.data;
        // JSON drops deviceId when it's undefined.
        return callMcp(spacePath(space_id), "list_findings", {
          ...rest,
          deviceId,
        });
      }
      case "space_devices": {
        const args = inputs.space_devices.safeParse(input);
        return args.success
          ? callMcp(spacePath(args.data.space_id), "list_devices", {})
          : failure(z.prettifyError(args.error));
      }
      case "device_read": {
        const args = inputs.device_read.safeParse(input);
        if (!args.success) {
          return failure(z.prettifyError(args.error));
        }
        if (!(await inSomeSpace(args.data.device_id))) {
          return failure("That device isn't in any of the user's spaces.");
        }
        return callMcp(mcpPath(args.data.device_id), args.data.tool, {});
      }
      default:
        return failure(`Unknown tool ${name}`);
    }
  }

  return {
    definitions: toolNames.map((name) => ({
      type: "custom",
      name,
      description: descriptions[name],
      input_schema: toolSchema(inputs[name]),
    })),
    run,
  };
}
