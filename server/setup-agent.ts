import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import {
  setupOptionSchema,
  setupProposalSchema,
  setupQuestionSchema,
} from "../src/lib/setup-schema";
import type {
  AvailableDevice,
  SetupAnswer,
  SetupOption,
  SetupStep,
} from "../src/lib/setup-schema";
import { AgentError, lockedIds, SESSION_BUDGET_CENTS } from "./agent";
import { log, logSessionCost, SessionTurnUsage } from "./log";
import { spaceGuidelines } from "./policy";

export type SetupContext = {
  devices: Array<AvailableDevice>;
  existingSpaces: Array<string>;
};

// The step to show, and the tool calls the user's answer resolves.
export type PendingStep = { step: SetupStep; toolUseIds: Array<string> };

export interface SpaceSetupAgent {
  start(context: SetupContext): Promise<PendingStep & { sessionId: string }>;
  answer(
    sessionId: string,
    toolUseIds: Array<string>,
    answer: string,
  ): Promise<PendingStep>;
}

export function describeAnswer(step: SetupStep, answer: SetupAnswer) {
  if (step.type !== "question") {
    return "The user went back to editing.";
  }
  const chosen = step.question.options.filter((o) =>
    answer.selected.includes(o.label),
  );
  const lines = [];
  if (chosen.length > 0) {
    lines.push(`The user chose:\n${JSON.stringify(chosen, null, 2)}`);
  }
  if (answer.other) {
    lines.push(`The user wrote: ${JSON.stringify(answer.other)}`);
  }
  return lines.join("\n\n") || "The user skipped this question.";
}

function kickoff({ devices, existingSpaces }: SetupContext) {
  return [
    "I want to set up a new space. Use your new-space skill: read its SKILL.md before anything else, then follow it.",
    `Devices connected to my account that aren't in a space yet:\n${JSON.stringify(devices, null, 2)}`,
    `My existing spaces: ${existingSpaces.length ? existingSpaces.join(", ") : "(none)"}`,
    `Klaus Space Guidelines. Don't suggest or propose anything they rule out, and follow "When a request crosses the line" if I ask for something they rule out:\n\n${spaceGuidelines}`,
  ].join("\n\n");
}

const toolSchema = (schema: z.ZodObject) => {
  const { $schema: _, type: __, ...json } = z.toJSONSchema(schema, {
    io: "input",
  });
  return { type: "object" as const, ...json };
};

export const setupTools: Array<Anthropic.Beta.Agents.BetaManagedAgentsCustomToolParams> =
  [
    {
      type: "custom",
      name: "ask_user",
      description:
        "Show the user one question in the new-space wizard and wait for the answer. The answer comes back as the tool result.",
      input_schema: toolSchema(setupQuestionSchema),
    },
    {
      type: "custom",
      name: "propose_space",
      description:
        "Show the finished space for the user to review and create. Call it once you know the name, devices and instructions. The user can still edit everything before creating it.",
      input_schema: toolSchema(setupProposalSchema),
    },
  ];

type ToolCall = { id: string; name: string; input: unknown };

function toStep(call: ToolCall): SetupStep | string {
  if (call.name === "ask_user") {
    const parsed = setupQuestionSchema.safeParse(call.input);
    return parsed.success
      ? { type: "question", question: parsed.data }
      : z.prettifyError(parsed.error);
  }
  if (call.name === "propose_space") {
    const parsed = setupProposalSchema.safeParse(call.input);
    return parsed.success
      ? { type: "proposal", proposal: parsed.data }
      : z.prettifyError(parsed.error);
  }
  return `Unknown tool ${call.name}`;
}

const MAX_CORRECTIONS = 2;
const TURN_TIMEOUT_MS = 180_000;

export class ManagedSetupAgent implements SpaceSetupAgent {
  constructor(
    private client: Anthropic,
    private agentId: string,
    private environmentId: string,
    private skillId: string,
  ) {}

  async start(context: SetupContext) {
    const session = await this.client.beta.sessions.create({
      agent: {
        type: "agent_with_overrides",
        id: this.agentId,
        tools: [
          {
            type: "agent_toolset_20260401",
            default_config: { enabled: false },
            // Skills are read from the session's filesystem.
            configs: [{ name: "read", enabled: true }],
          },
          ...setupTools,
        ],
        skills: [{ type: "custom", skill_id: this.skillId }],
      },
      environment_id: this.environmentId,
      title: "New space setup",
      metadata: { purpose: "new-space" },
      budget: {
        type: "limit",
        max_list_cost: { amount: SESSION_BUDGET_CENTS, currency: "USD" },
      },
    });
    log("setup", "session created", { session: session.id });
    const pending = await this.run(session.id, [
      {
        type: "user.message",
        content: [{ type: "text", text: kickoff(context) }],
      },
    ]);
    return { sessionId: session.id, ...pending };
  }

  answer(sessionId: string, toolUseIds: Array<string>, answer: string) {
    const [first, ...rest] = toolUseIds;
    return this.run(sessionId, [
      ...(first
        ? [
            {
              type: "user.custom_tool_result" as const,
              custom_tool_use_id: first,
              content: [{ type: "text" as const, text: answer }],
            },
          ]
        : []),
      ...rest.map((id) => ({
        type: "user.custom_tool_result" as const,
        custom_tool_use_id: id,
        is_error: true,
        content: [
          {
            type: "text" as const,
            text: "Not shown: the wizard shows one step at a time. Ask again if you still need it.",
          },
        ],
      })),
    ]);
  }

  private async run(
    sessionId: string,
    events: Anthropic.Beta.Sessions.EventSendParams["events"],
  ): Promise<PendingStep> {
    const started = performance.now();
    const usage = new SessionTurnUsage();
    try {
      return await this.runTurn(sessionId, events, usage);
    } finally {
      log("setup", "turn finished", {
        session: sessionId,
        ...usage.fields(),
        ms: Math.round(performance.now() - started),
      });
      void logSessionCost(this.client, "setup", sessionId);
    }
  }

  private async runTurn(
    sessionId: string,
    events: Anthropic.Beta.Sessions.EventSendParams["events"],
    usage: SessionTurnUsage,
  ): Promise<PendingStep> {
    // Open the stream before sending so no events are missed.
    const stream = await this.client.beta.sessions.events.stream(
      sessionId,
      {},
      { signal: AbortSignal.timeout(TURN_TIMEOUT_MS) },
    );
    await this.client.beta.sessions.events.send(sessionId, { events });

    const answered = new Set(
      events.flatMap((e) =>
        e.type === "user.custom_tool_result" ? [e.custom_tool_use_id] : [],
      ),
    );
    let calls: Array<ToolCall> = [];
    let corrections = 0;
    let lastError: string | undefined;
    for await (const event of stream) {
      if (event.type === "agent.custom_tool_use") {
        calls.push({ id: event.id, name: event.name, input: event.input });
      } else if (event.type === "span.model_request_end") {
        usage.add(event.model_usage);
      } else if (event.type === "session.error") {
        lastError = event.error.message;
      } else if (event.type === "session.status_terminated") {
        break;
      } else if (event.type === "session.status_idle") {
        const reason = event.stop_reason.type;
        if (reason === "requires_action" && calls.length > 0) {
          const ids = calls.map((c) => c.id);
          const steps = calls.map(toStep);
          const index = steps.findIndex((s) => typeof s !== "string");
          const step = steps[index];
          if (step && typeof step !== "string") {
            const chosen = ids[index] ?? "";
            return {
              step,
              toolUseIds: [chosen, ...ids.filter((id) => id !== chosen)],
            };
          }
          if (corrections++ >= MAX_CORRECTIONS) {
            break;
          }
          await this.client.beta.sessions.events.send(sessionId, {
            events: calls.map((call, i) => ({
              type: "user.custom_tool_result",
              custom_tool_use_id: call.id,
              is_error: true,
              content: [{ type: "text", text: String(steps[i]) }],
            })),
          });
          for (const call of calls) {
            answered.add(call.id);
          }
          calls = [];
        } else if (reason === "end_turn") {
          if (corrections++ >= MAX_CORRECTIONS) {
            break;
          }
          await this.client.beta.sessions.events.send(sessionId, {
            events: [
              {
                type: "user.message",
                content: [
                  {
                    type: "text",
                    text: "I only see the wizard. Ask me with ask_user, or show the space with propose_space.",
                  },
                ],
              },
            ],
          });
        } else if (reason === "requires_action") {
          // After a tool result is sent, the stream can still report the idle
          // that was waiting on it. Only fail if it waits on something else.
          if (!event.stop_reason.event_ids.every((id) => answered.has(id))) {
            throw new AgentError("Setup is waiting on something it can't ask.");
          }
        } else {
          throw new AgentError(
            reason === "budget_reached"
              ? "Setup reached its spending limit."
              : `The agent stopped (${reason}).`,
          );
        }
      }
    }
    throw new AgentError(lastError ?? "The agent didn't ask anything.");
  }
}

// Answers like the agent would, without calling the API. Used by tests, and by
// the dev server with KLAUS_SCRIPTED_SETUP=1 to work on the UI for free.
export class ScriptedSetupAgent implements SpaceSetupAgent {
  private sessions = new Map<
    string,
    { context: SetupContext; turn: number; place?: SetupOption }
  >();

  constructor(private delayMs = 0) {}

  async start(context: SetupContext) {
    const sessionId = crypto.randomUUID();
    this.sessions.set(sessionId, { context, turn: 0 });
    return { sessionId, ...(await this.next(sessionId, "")) };
  }

  answer(sessionId: string, _toolUseIds: Array<string>, answer: string) {
    return this.next(sessionId, answer);
  }

  private async next(sessionId: string, answer: string): Promise<PendingStep> {
    await Bun.sleep(this.delayMs);
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new AgentError("Unknown setup session.");
    }
    const { devices } = session.context;
    const toolUseIds = [`tool-${session.turn}`];
    session.turn++;

    if (session.turn === 1) {
      const options = this.placeOptions(session.context);
      return {
        toolUseIds,
        step: {
          type: "question",
          question: {
            question: "Which place is this space for?",
            detail: devices.length
              ? `${devices.length} devices aren't in a space yet. They report from ${options.map((o) => o.label).join(" and ")}.`
              : "No devices are waiting to be added, so tell me about the place.",
            multiSelect: false,
            otherPlaceholder: "Somewhere else, like “Studio”",
            options,
            draft: {},
          },
        },
      };
    }

    if (session.turn === 2) {
      const label = /"label": "([^"]+)"/.exec(answer)?.[1];
      const wrote = /The user wrote: "([^"]+)"/.exec(answer)?.[1];
      const options = this.placeOptions(session.context);
      session.place = options.find((o) => o.label === label) ?? {
        label: wrote ?? "New space",
        name: wrote ?? "New space",
        deviceRefs: [],
      };
      const inPlace = devices.filter((d) =>
        session.place?.deviceRefs?.includes(d.ref),
      );
      const ideas = inPlace.map(
        (d): SetupOption =>
          d.actions.length
            ? {
                label: `Use the ${d.name.toLowerCase()} when needed`,
                instruction: `${d.name}: ${d.actions[0]?.description ?? ""}`,
                deviceRefs: [d.ref],
                mode: "act",
              }
            : {
                label: `Tell me when the ${d.name.toLowerCase()} reads out of range`,
                instruction: `Tell me when the ${d.name.toLowerCase()} reads out of its normal range.`,
                deviceRefs: [d.ref],
                mode: "watch",
              },
      );
      return {
        toolUseIds,
        step: {
          type: "question",
          question: {
            question: `What should Klaus watch for or do in the ${session.place.name}?`,
            detail: "Pick any that fit. You can add your own in your words.",
            multiSelect: true,
            otherPlaceholder: "Anything else, like quiet hours or who uses it",
            options: ideas.slice(0, 5),
            draft: {
              name: session.place.name,
              deviceRefs: session.place.deviceRefs,
            },
          },
        },
      };
    }

    const instructions = [
      ...answer.matchAll(/"instruction": "([^"]+)"/g),
      ...answer.matchAll(/The user wrote: "([^"]+)"/g),
    ].map((m) => m[1]);
    const chosen = /The user chose:\n(\[[\s\S]*?\n\])/.exec(answer)?.[1];
    const operableDeviceRefs = chosen
      ? z
          .array(setupOptionSchema)
          .parse(JSON.parse(chosen))
          .filter((option) => option.mode === "act")
          .flatMap((option) => option.deviceRefs ?? [])
      : [];
    return {
      toolUseIds,
      step: {
        type: "proposal",
        proposal: {
          name: session.place?.name ?? "New space",
          instructions: instructions.join("\n"),
          deviceRefs: session.place?.deviceRefs ?? [],
          operableDeviceRefs,
          summary: "Review the space, then create it.",
        },
      },
    };
  }

  private placeOptions({ devices }: SetupContext): Array<SetupOption> {
    const areas = [...new Set(devices.map((d) => d.area))];
    return areas.map((area) => {
      const inArea = devices.filter((d) => d.area === area);
      return {
        label: area,
        name: area,
        description: inArea.map((d) => d.name).join(", "),
        deviceRefs: inArea.map((d) => d.ref),
      };
    });
  }
}

export function setupAgentFromLockFile(
  path = "claude-lock.json",
): SpaceSetupAgent | undefined {
  if (process.env.KLAUS_SCRIPTED_SETUP) {
    return new ScriptedSetupAgent(900);
  }
  const ids = lockedIds(path);
  const skillId = ids?.resources["./skills/new-space"]?.id;
  if (!ids || !skillId) {
    return undefined;
  }
  return new ManagedSetupAgent(
    new Anthropic(),
    ids.agentId,
    ids.environmentId,
    skillId,
  );
}
