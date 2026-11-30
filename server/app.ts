import Anthropic from "@anthropic-ai/sdk";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { loginSchema } from "../src/lib/auth-schema";
import { assistantFromLockFile } from "./agent";
import { deviceRoutes } from "./devices";
import { captureFrame, gatewayRoutes, liveDevice } from "./gateway";
import { createHardware } from "./hardware";
import { ClaudeFrameReasoner, SimulatedPhysicalModel } from "./physical-model";
import { demoSeed } from "./seed";
import { policyReviewer } from "./policy";
import { setupAgentFromLockFile } from "./setup-agent";
import { setupRoutes } from "./setup";
import { spaceMcpRoutes } from "./space-mcp";
import { spaceToolbox } from "./space-tools";
import { spaceRoutes } from "./spaces";
import { MemoryStore } from "./store";
import { watchRoutes } from "./watch";
import { createWatchers } from "./watcher";
import type { Watchers } from "./watcher";

const auth = new Hono().post("/login", zValidator("json", loginSchema), (c) => {
  const { email } = c.req.valid("json");
  // TODO: replace with real credential checking and a session cookie.
  return c.json({ user: { email } });
});

const store = new MemoryStore(demoSeed());
const hardware = createHardware();
const watchers = createWatchers(
  store,
  new SimulatedPhysicalModel(new ClaudeFrameReasoner(new Anthropic())),
  { liveDevice, captureFrame },
  hardware,
);

// `bun --hot` re-runs this module with a fresh store; stop the old watchers,
// whose timers would otherwise keep calling the model for a store nobody reads.
const running = globalThis as typeof globalThis & { __watchers?: Watchers };
running.__watchers?.stopAll();
running.__watchers = watchers;

const toolbox = spaceToolbox(store, (request) => app.fetch(request));

export const app = new Hono()
  .basePath("/api")
  .get("/health", (c) => c.json({ ok: true }))
  .route("/auth", auth)
  .route("/", spaceRoutes(store, assistantFromLockFile(toolbox), hardware))
  .route("/", setupRoutes(store, setupAgentFromLockFile(), policyReviewer()))
  .route("/", deviceRoutes(store, hardware))
  .route("/", watchRoutes(store, watchers))
  .route("/", spaceMcpRoutes(store, hardware, watchers))
  .route("/", gatewayRoutes);

export type AppType = typeof app;
