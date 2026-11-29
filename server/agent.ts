import { existsSync, readFileSync } from "node:fs";
import Anthropic, { toFile } from "@anthropic-ai/sdk";
import { z } from "zod";
import type { DeviceSnapshot } from "../src/lib/device-schema";
import type { Message, Space, Step } from "../src/lib/space-schema";
import { TurnRecorder } from "./agent-steps";
import { deviceFilePath, SPACE_FILES_DIR, spaceFiles } from "./space-files";
import type { SpaceFile } from "./space-files";

export type AgentTurn = {
  space: Space;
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
    `The files were written at ${capturedAt.toISOString()}, when this chat started, and don't change during it. Before you answer anything about a device (what it is, where it is, its serial number or firmware, what it can do, or its readings), read its file at the path above. Its state field holds the readings at that time, so say how old they are when you use them. An offline device's file has no readings, area, serial number or firmware.`,
  ].join("\n");
}

export function spaceContext(
  space: Space,
  devices: Array<DeviceSnapshot>,
  history: Array<Message>,
  capturedAt: Date,
) {
  const lines = [
    `This conversation is about the user's space "${space.name}".`,
    `Owner's instructions for this space:\n${space.instructions || "(none)"}`,
    devicesSection(devices, capturedAt),
  ];
  if (history.length > 0) {
    const transcript = history
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
      .join("\n");
    lines.push(`Conversation so far:\n${transcript}`);
  }
  return lines.join("\n\n");
}

export class ManagedAgentAssistant implements Assistant {
  constructor(
    private client: Anthropic,
    private agentId: string,
    private environmentId: string,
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
    space: Space,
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
        agent: this.agentId,
        environment_id: this.environmentId,
        title,
        metadata: { spaceId: space.id },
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

  async reply({ space, devices, history, sessionId, text }: AgentTurn) {
    const events: Anthropic.Beta.Sessions.EventSendParams["events"] = [
      { type: "user.message", content: [{ type: "text", text }] },
    ];
    if (!sessionId) {
      const capturedAt = new Date();
      const session = await this.createSession(
        space,
        spaceFiles(devices, capturedAt),
        `${space.name}: ${text.slice(0, 60)}`,
      );
      sessionId = session.id;
      // The API only accepts a system.message as the last event in a request.
      events.push({
        type: "system.message",
        content: [
          {
            type: "text",
            text: spaceContext(space, devices, history, capturedAt),
          },
        ],
      });
    }

    // Open the stream before sending so no events are missed.
    const stream = await this.client.beta.sessions.events.stream(sessionId);
    await this.client.beta.sessions.events.send(sessionId, { events });

    const turn = new TurnRecorder();
    let lastError: string | undefined;
    for await (const event of stream) {
      if (event.type === "agent.tool_use") {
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
        // The agent's only tools run without confirmation, so nothing should
        // be waiting on us.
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
  path = "claude-lock.json",
): Assistant | undefined {
  const ids = lockedIds(path);
  return (
    ids &&
    new ManagedAgentAssistant(new Anthropic(), ids.agentId, ids.environmentId)
  );
}
