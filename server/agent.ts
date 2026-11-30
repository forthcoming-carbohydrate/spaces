import { existsSync, readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Message, Step } from "../src/lib/space-schema";
import { TurnRecorder } from "./agent-steps";
import { log, logSessionCost, SessionTurnUsage } from "./log";
import type { ToolOutput, Toolbox } from "./space-tools";

export type AgentTurn = {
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

// Each round is one batch of tool calls answered by this server.
const MAX_TOOL_ROUNDS = 12;

// Sessions take the prompt and tools from this file rather than from the
// deployed agent, so the live tools work before `ant apply` runs on main.
const AGENT_FILE = new URL("../agents/klaus-assistant.md", import.meta.url);

export function agentSystemPrompt(markdown = readFileSync(AGENT_FILE, "utf8")) {
  const frontmatter = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(markdown);
  return markdown.slice(frontmatter?.[0].length ?? 0).trim();
}

const CHAT_CONTEXT =
  "Call list_spaces to see the user's spaces, then use the live tools to look at the ones the user asks about.";

function chatContext(history: Array<Message>) {
  if (history.length === 0) {
    return CHAT_CONTEXT;
  }
  const lines = history
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
    .join("\n");
  return `${CHAT_CONTEXT}\n\nConversation so far:\n${lines}`;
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

  private createSession(title: string) {
    return this.client.beta.sessions.create({
      agent: {
        type: "agent_with_overrides",
        id: this.agentId,
        system: this.system,
        tools: this.toolbox.definitions,
      },
      environment_id: this.environmentId,
      title,
      budget: {
        type: "limit",
        max_list_cost: { amount: SESSION_BUDGET_CENTS, currency: "USD" },
      },
    });
  }

  private async answer(
    sessionId: string,
    calls: Array<{ id: string; name: string; input: unknown }>,
    leftover: Array<string>,
    turn: TurnRecorder,
    tooMany: boolean,
  ) {
    log("chat", "running tools", {
      session: sessionId,
      tools: calls.map((call) => call.name).join(","),
      refused: tooMany || undefined,
    });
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

  async reply({ history, sessionId, text }: AgentTurn) {
    const events: Anthropic.Beta.Sessions.EventSendParams["events"] = [
      { type: "user.message", content: [{ type: "text", text }] },
    ];
    if (!sessionId) {
      const session = await this.createSession(`Chat: ${text.slice(0, 60)}`);
      sessionId = session.id;
      log("chat", "session created", { session: sessionId });
      // The API only accepts a system.message as the last event in a request.
      events.push({
        type: "system.message",
        content: [{ type: "text", text: chatContext(history) }],
      });
    }

    // Open the stream before sending so no events are missed.
    const stream = await this.client.beta.sessions.events.stream(sessionId);
    await this.client.beta.sessions.events.send(sessionId, { events });

    const started = performance.now();
    const usage = new SessionTurnUsage();
    const turn = new TurnRecorder();
    let lastError: string | undefined;
    let calls: Array<{ id: string; name: string; input: unknown }> = [];
    let rounds = 0;
    try {
      for await (const event of stream) {
        if (event.type === "agent.custom_tool_use") {
          calls.push({ id: event.id, name: event.name, input: event.input });
          turn.toolUse(event.id, event.name, event.input);
        } else if (event.type === "agent.message") {
          for (const block of event.content) {
            if (block.type === "text") {
              turn.text(block.text);
            }
          }
        } else if (event.type === "span.model_request_end") {
          usage.add(event.model_usage);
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
    } finally {
      log("chat", "turn finished", {
        session: sessionId,
        tool_rounds: rounds,
        ...usage.fields(),
        ms: Math.round(performance.now() - started),
      });
      void logSessionCost(this.client, "chat", sessionId);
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
