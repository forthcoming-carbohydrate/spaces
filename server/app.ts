import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { loginSchema } from "../src/lib/auth-schema";
import { assistantFromLockFile } from "./agent";
import { deviceRoutes } from "./devices";
import { gatewayRoutes } from "./gateway";
import { demoSeed } from "./seed";
import { policyReviewer } from "./policy";
import { setupAgentFromLockFile } from "./setup-agent";
import { setupRoutes } from "./setup";
import { spaceRoutes } from "./spaces";
import { MemoryStore } from "./store";

const auth = new Hono().post("/login", zValidator("json", loginSchema), (c) => {
  const { email } = c.req.valid("json");
  // TODO: replace with real credential checking and a session cookie.
  return c.json({ user: { email } });
});

const store = new MemoryStore(demoSeed());

export const app = new Hono()
  .basePath("/api")
  .get("/health", (c) => c.json({ ok: true }))
  .route("/auth", auth)
  .route("/", spaceRoutes(store, assistantFromLockFile()))
  .route("/", setupRoutes(store, setupAgentFromLockFile(), policyReviewer()))
  .route("/", deviceRoutes(store))
  .route("/", gatewayRoutes);

export type AppType = typeof app;
