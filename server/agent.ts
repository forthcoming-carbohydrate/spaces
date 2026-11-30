import { existsSync, readFileSync } from "node:fs";
import Anthropic, { toFile } from "@anthropic-ai/sdk";
import { z } from "zod";
import type { DeviceSnapshot } from "../src/lib/device-schema";
import type { Message, Space, Step } from "../src/lib/space-schema";
import { TurnRecorder } from "./agent-steps";
import { deviceFilePath, SPACE_FILES_DIR, spaceFiles } from "./space-files";
import type { SpaceFile } from "./space-files";
import type { ToolOutput, Toolbox } from "./space-tools";

export type AgentTurn = {
  space: Space | null;
  devices: Array<DeviceSnapshot>;
  history: Array<Message>;
  sessionId?: string;
  text: string;
};

export interface Assistant {
  reply(
    turn: AgentTurn,
  ): Promise<{ sessionId: string; text: string; steps: Array<Step> }>;
}

export class AgentError extends Error {}

// Sessions are capped so a runaway conversation can't spend more than this.
export const SESSION_BUDGET_CENTS = "100";

// The uploaded originals only need to outlive session creation, which copies
// them; they are deleted right after; this expiry (the API's minimum) cleans
// up any that a failed delete leaves behind.
const UPLOAD_EXPIRY_SECONDS = 3600;

// Each round is one batch of tool calls answered by this server.
const MAX_TOOL_ROUNDS = 12;

// Sessions take the prompt and tools from this file rather than from the
// deployed agent, so the live tools work before `ant apply` runs on main.
const AGENT_FILE = new URL("../agents/klaus-assistant.md", import.meta.url);

export function agentSystemPrompt(markdown = readFileSync(AGENT_FILE, "utf8")) {
  const frontmatter = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(markdown);
  return markdown.slice(frontmatter?.[0].length ?? 0).trim();
}

const fileTools: Anthropic.Beta.Agents.BetaManagedAgentsAgentToolset20260401Params =
  {
    type: "agent_toolset_20260401",
    default_config: { enabled: false },
    configs: (["read", "glob", "grep"] as const).map((name) => ({
      name,
      enabled: true,
      permission_policy: { type: "always_allow" as const },
    })),
  };

function deviceLine(device: DeviceSnapshot) {
  const hardware = [device.manufacturer, device.model]
    .filter(Boolean)
    .join(" ");
  const facts = [hardware, device.online ? "online" : "offline"]
    .filter(Boolean)
    .join(", ");
  return `- ${device.name} (${facts}): ${deviceFilePath(device.id)}`;
}

function devicesSection(devices: Array<DeviceSnapshot>, capturedAt: Date) {
  if (devices.length === 0) {
    return "This space has no devices yet.";
  }
  return [
    `This space's devices, each with a JSON file of its details in ${SPACE_FILES_DIR}/devices/:`,
    devices.map(deviceLine).join("\n"),
    `The files were written at ${capturedAt.toISOString()}, when this chat started, and don't change during it. They are a starting point: for anything about the space now, use the live tools.`,
  ].join("\n");
}

function generalContext(history: Array<Message>) {
  const lines = [
    "This chat isn't about one space, so no device files are mounted. Call list_spaces to see the user's spaces, then use the live tools to look at the ones the user asks about.",
  ];
  if (history.length > 0) {
    lines.push(transcript(history));
  }
  return lines.join("\n\n");
}

function transcript(history: Array<Message>) {
  const lines = history
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
    .join("\n");
  return `Conversation so far:\n${lines}`;
}

export function spaceContext(
  space: Space,
  devices: Array<DeviceSnapshot>,
  history: Array<Message>,
  capturedAt: Date,
) {
  const lines = [
    `This conversation is about the user's space "${space.name}" (id "${space.id}").`,
    `Owner's instructions for this space:\n${space.instructions || "(none)"}`,
    devicesSection(devices, capturedAt),
  ];
  if (history.length > 0) {
    lines.push(transcript(history));
  }
  return lines.join("\n\n");
}

const refused = (message: string): ToolOutput => ({
  content: [{ type: "text", text: message }],
  isError: true,
});

function describeOutput(output: ToolOutput) {
  return output.content
    .map((block) => (block.type === "text" ? block.text : `[${block.type}]`))
    .join("\n");
}

export class ManagedAgentAssistant implements Assistant {
  constructor(
    private client: Anthropic,
    private agentId: string,
    private environmentId: string,
    private toolbox: Toolbox,
    private system = agentSystemPrompt(),
  ) {}

  private async upload(file: SpaceFile) {
    const uploaded = await this.client.files.upload({
      file: await toFile(Buffer.from(file.content), file.filename, {
        type: "application/json",
      }),
      expires_in_seconds: UPLOAD_EXPIRY_SECONDS,
    });
    return { id: uploaded.id, mountPath: file.mountPath };
  }

  private async createSession(
    space: Space | null,
    files: Array<SpaceFile>,
    title: string,
  ) {
    const uploads = await Promise.allSettled(files.map((f) => this.upload(f)));
    const uploaded = uploads.flatMap((u) =>
      u.status === "fulfilled" ? [u.value] : [],
    );
    try {
      const failed = uploads.find((u) => u.status === "rejected");
      if (failed) {
        throw failed.reason;
      }
      return await this.client.beta.sessions.create({
        agent: {
          type: "agent_with_overrides",
          id: this.agentId,
          system: this.system,
          tools: [fileTools, ...this.toolbox.definitions],
        },
        environment_id: this.environmentId,
        title,
        metadata: space ? { spaceId: space.id } : {},
        budget: {
          type: "limit",
          max_list_cost: { amount: SESSION_BUDGET_CENTS, currency: "USD" },
        },
        resources: uploaded.map((u) => ({
          type: "file",
          file_id: u.id,
          mount_path: u.mountPath,
        })),
      });
    } finally {
      await Promise.allSettled(
        uploaded.map((u) => this.client.files.delete(u.id)),
      );
    }
  }

  private async answer(
    sessionId: string,
    calls: Array<{ id: string; name: string; input: unknown }>,
    leftover: Array<string>,
    turn: TurnRecorder,
    tooMany: boolean,
  ) {
    const outputs = await Promise.all(
      calls.map((call) =>
        tooMany
          ? refused("Too many tool calls this turn. Answer with what you have.")
          : this.toolbox.run(call.name, call.input),
      ),
    );
    const results = calls.map((call, i) => {
      const output = outputs[i] ?? refused("No result");
      turn.toolResult(call.id, describeOutput(output), output.isError);
      return { id: call.id, output };
    });
    for (const id of leftover) {
      results.push({
        id,
        output: refused(
          "This call was from an earlier message. Call again if you still need it.",
        ),
      });
    }
    await this.client.beta.sessions.events.send(sessionId, {
      events: results.map(({ id, output }) => ({
        type: "user.custom_tool_result" as const,
        custom_tool_use_id: id,
        content: output.content,
        is_error: output.isError,
      })),
    });
  }

  async reply({ space, devices, history, sessionId, text }: AgentTurn) {
    const events: Anthropic.Beta.Sessions.EventSendParams["events"] = [
      { type: "user.message", content: [{ type: "text", text }] },
    ];
    if (!sessionId) {
      const capturedAt = new Date();
      const session = await this.createSession(
        space,
        spaceFiles(devices, capturedAt),
        `${space?.name ?? "Chat"}: ${text.slice(0, 60)}`,
      );
      sessionId = session.id;
      // The API only accepts a system.message as the last event in a request.
      events.push({
        type: "system.message",
        content: [
          {
            type: "text",
            text: space
              ? spaceContext(space, devices, history, capturedAt)
              : generalContext(history),
          },
        ],
      });
    }

    // Open the stream before sending so no events are missed.
    const stream = await this.client.beta.sessions.events.stream(sessionId);
    await this.client.beta.sessions.events.send(sessionId, { events });

    const turn = new TurnRecorder();
    let lastError: string | undefined;
    let calls: Array<{ id: string; name: string; input: unknown }> = [];
    let rounds = 0;
    for await (const event of stream) {
      if (event.type === "agent.custom_tool_use") {
        calls.push({ id: event.id, name: event.name, input: event.input });
        turn.toolUse(event.id, event.name, event.input);
      } else if (event.type === "agent.tool_use") {
        turn.toolUse(event.id, event.name, event.input);
      } else if (event.type === "agent.tool_result") {
        const output = (event.content ?? [])
          .flatMap((block) => (block.type === "text" ? [block.text] : []))
          .join("\n");
        turn.toolResult(event.tool_use_id, output, event.is_error === true);
      } else if (event.type === "agent.message") {
        for (const block of event.content) {
          if (block.type === "text") {
            turn.text(block.text);
          }
        }
      } else if (event.type === "session.error") {
        lastError = event.error.message;
      } else if (event.type === "session.status_terminated") {
        break;
      } else if (event.type === "session.status_idle") {
        const reason = event.stop_reason.type;
        if (reason === "end_turn") {
          break;
        }
        if (reason === "requires_action") {
          // Every call the session waits on must get a result, or the
          // session stays stuck for the rest of the chat. Calls left over
          // from a turn that failed have no tool_use event in this stream.
          const known = new Set(calls.map((c) => c.id));
          const leftover = event.stop_reason.event_ids.filter(
            (id) => !known.has(id),
          );
          const tooMany = ++rounds > MAX_TOOL_ROUNDS;
          await this.answer(sessionId, calls, leftover, turn, tooMany);
          calls = [];
          if (rounds > MAX_TOOL_ROUNDS + 2) {
            throw new AgentError("The agent made too many tool calls.");
          }
          continue;
        }
        throw new AgentError(
          reason === "budget_reached"
            ? "This chat reached its spending limit."
            : `The agent stopped (${reason}).`,
        );
      }
    }

    const { reply, steps } = turn.finish();
    if (!reply) {
      throw new AgentError(lastError ?? "The agent didn't reply.");
    }
    return { sessionId, text: reply, steps };
  }
}

// `ant apply` records the ids of the resources in agents/ and environments/
// here, keyed by file path.
const lockFileSchema = z.object({
  resources: z.record(z.string(), z.object({ id: z.string() })),
});

export function lockedIds(path: string) {
  if (!existsSync(path)) {
    return undefined;
  }
  const { resources } = lockFileSchema.parse(
    JSON.parse(readFileSync(path, "utf8")),
  );
  const agentId = resources["./agents/klaus-assistant.md"]?.id;
  const environmentId = resources["./environments/klaus-assistant.yaml"]?.id;
  if (!agentId || !environmentId) {
    return undefined;
  }
  return { agentId, environmentId, resources };
}

export function assistantFromLockFile(
  toolbox: Toolbox,
  path = "claude-lock.json",
): Assistant | undefined {
  const ids = lockedIds(path);
  return (
    ids &&
    new ManagedAgentAssistant(
      new Anthropic(),
      ids.agentId,
      ids.environmentId,
      toolbox,
    )
  );
}
