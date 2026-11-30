import type Anthropic from "@anthropic-ai/sdk";
import type { MiddlewareHandler } from "hono";

type Fields = Record<string, string | number | boolean | null | undefined>;

function line(scope: string, message: string, fields: Fields = {}) {
  const pairs = Object.entries(fields)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}=${value}`);
  const time = new Date().toISOString().slice(11, 23);
  return [time, `[${scope}]`, message, ...pairs].join(" ");
}

const quiet = process.env.NODE_ENV === "test";

export function log(scope: string, message: string, fields?: Fields) {
  if (quiet) {
    return;
  }
  // oxlint-disable-next-line no-console
  console.log(line(scope, message, fields));
}

export function logError(
  scope: string,
  message: string,
  error: unknown,
  fields?: Fields,
) {
  if (quiet) {
    return;
  }
  const reason = error instanceof Error ? error.message : String(error);
  // oxlint-disable-next-line no-console
  console.error(line(scope, message, { ...fields, error: JSON.stringify(reason) }));
}

// List prices in USD per million tokens, from the Claude API pricing page as
// of 2026-11. Cache writes are billed at 1.25x input (5-minute TTL).
const PRICES = new Map([
  ["claude-opus-5-5", { input: 4, output: 20, cacheRead: 0.2 }],
  ["claude-sonnet-5-5", { input: 2, output: 10, cacheRead: 0.1 }],
  ["claude-haiku-5-5", { input: 0.1, output: 0.5, cacheRead: 0.01 }],
]);

const dollars = (amount: number) => `$${amount.toFixed(4)}`;

export function usageFields(
  model: string,
  usage: Anthropic.Beta.BetaUsage,
) {
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const price = PRICES.get(model);
  const cost =
    price &&
    (usage.input_tokens * price.input +
      cacheWrite * price.input * 1.25 +
      cacheRead * price.cacheRead +
      usage.output_tokens * price.output) /
      1_000_000;
  return {
    model,
    in: usage.input_tokens,
    out: usage.output_tokens,
    cache_read: cacheRead || undefined,
    cache_write: cacheWrite || undefined,
    cost: cost === undefined ? "unknown" : dollars(cost),
  };
}

export async function logSessionCost(
  client: Anthropic,
  scope: string,
  sessionId: string,
) {
  try {
    const { usage } = await client.beta.sessions.retrieve(sessionId);
    log(scope, "session total", {
      session: sessionId,
      in: usage.input_tokens,
      out: usage.output_tokens,
      cache_read: usage.cache_read_input_tokens,
      active_s: usage.active_seconds,
      // list_cost is in cents.
      cost: usage.list_cost
        ? `$${(Number(usage.list_cost.amount) / 100).toFixed(2)}`
        : "pending",
    });
  } catch (error) {
    logError(scope, "couldn't read session usage", error, { session: sessionId });
  }
}

// GETs are mostly UI polling, so only failed ones are logged.
export const requestLog: MiddlewareHandler = async (c, next) => {
  const started = performance.now();
  await next();
  const { status } = c.res;
  if (c.req.method !== "GET" || status >= 400) {
    log("http", `${c.req.method} ${c.req.path}`, {
      status,
      ms: Math.round(performance.now() - started),
    });
  }
};

export class SessionTurnUsage {
  private requests = 0;
  private input = 0;
  private output = 0;
  private cacheRead = 0;

  add(usage: Anthropic.Beta.Sessions.BetaManagedAgentsSpanModelUsage) {
    this.requests++;
    this.input += usage.input_tokens + usage.cache_creation_input_tokens;
    this.output += usage.output_tokens;
    this.cacheRead += usage.cache_read_input_tokens;
  }

  fields() {
    return {
      model_requests: this.requests,
      in: this.input,
      out: this.output,
      cache_read: this.cacheRead,
    };
  }
}
