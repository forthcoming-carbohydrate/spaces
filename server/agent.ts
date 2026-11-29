import { existsSync, readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Device } from "../src/lib/device-schema";
import type { Message, Space } from "../src/lib/space-schema";

export type AgentTurn = {
  space: Space;
  devices: Array<Device>;
  history: Array<Message>;
  sessionId?: string;
  text: string;
};

export interface Assistant {
  reply(turn: AgentTurn): Promise<{ sessionId: string; text: string }>;
}

export class AgentError extends Error {}

// Sessions are capped so a runaway conversation can't spend more than this.
export const SESSION_BUDGET_CENTS = "100";

function spaceContext(
  space: Space,
  devices: Array<Device>,
  history: Array<Message>,
) {
  const deviceList = devices.length
    ? devices.map((d) => `- ${d.name}`).join("\n")
    : "(none yet)";
  const lines = [
    `This conversation is about the user's space "${space.name}".`,
    `Owner's instructions for this space:\n${space.instructions || "(none)"}`,
    `Connected devices:\n${deviceList}`,
    "You can't see device data yet, so don't claim to have looked at a camera or sensor.",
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

  async reply({ space, devices, history, sessionId, text }: AgentTurn) {
    const events: Anthropic.Beta.Sessions.EventSendParams["events"] = [
      { type: "user.message", content: [{ type: "text", text }] },
    ];
    if (!sessionId) {
      const session = await this.client.beta.sessions.create({
        agent: this.agentId,
        environment_id: this.environmentId,
        title: `${space.name}: ${text.slice(0, 60)}`,
        metadata: { spaceId: space.id },
        budget: {
          type: "limit",
          max_list_cost: { amount: SESSION_BUDGET_CENTS, currency: "USD" },
        },
      });
      sessionId = session.id;
      // The API only accepts a system.message as the last event in a request.
      events.push({
        type: "system.message",
        content: [{ type: "text", text: spaceContext(space, devices, history) }],
      });
    }

    // Open the stream before sending so no events are missed.
    const stream = await this.client.beta.sessions.events.stream(sessionId);
    await this.client.beta.sessions.events.send(sessionId, { events });

    const parts: Array<string> = [];
    let lastError: string | undefined;
    for await (const event of stream) {
      if (event.type === "agent.message") {
        for (const block of event.content) {
          if (block.type === "text") {
            parts.push(block.text);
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
        // The agent has no tools, so nothing should be waiting on us.
        throw new AgentError(
          reason === "budget_reached"
            ? "This chat reached its spending limit."
            : `The agent stopped (${reason}).`,
        );
      }
    }

    const reply = parts.join("\n\n").trim();
    if (!reply) {
      throw new AgentError(lastError ?? "The agent didn't reply.");
    }
    return { sessionId, text: reply };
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
