import Anthropic from "@anthropic-ai/sdk";
import { Hono } from "hono";
import { assistantFromLockFile } from "./agent";
import { authRoutes, requireSession } from "./auth";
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
import { log, requestLog } from "./log";
import { MemoryStore } from "./store";
import { watchRoutes } from "./watch";
import { createWatchers } from "./watcher";
import type { Watchers } from "./watcher";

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

// The chat agent's tool calls come from a chat that already passed
// requireSession, so they go straight to the routes, skipping it.
const toolbox = spaceToolbox(store, (request) => routes.fetch(request));

const assistant = assistantFromLockFile(toolbox);
const setupAgent = setupAgentFromLockFile();
log("server", "starting", {
  chat_agent: Boolean(assistant),
  setup_agent: setupAgent?.constructor.name ?? false,
  policy: process.env.KLAUS_SCRIPTED_SETUP ? "keywords" : "claude",
});

const routes = new Hono()
  .basePath("/api")
  .get("/health", (c) => c.json({ ok: true }))
  .route("/auth", authRoutes())
  .route("/", spaceRoutes(store, assistant))
  .route("/", setupRoutes(store, setupAgent, policyReviewer()))
  .route("/", deviceRoutes(store, hardware))
  .route("/", watchRoutes(store, watchers))
  .route("/", spaceMcpRoutes(store, hardware, watchers))
  .route("/", gatewayRoutes);

export const app = new Hono()
  .use("/api/*", requestLog)
  .use("/api/*", requireSession)
  .route("/", routes);

export type AppType = typeof app;
