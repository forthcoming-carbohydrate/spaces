import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { loginSchema } from "../src/lib/auth-schema";
import { devices } from "./devices";

const auth = new Hono().post("/login", zValidator("json", loginSchema), (c) => {
  const { email } = c.req.valid("json");
  // TODO: replace with real credential checking and a session cookie.
  return c.json({ user: { email } });
});

export const app = new Hono()
  .basePath("/api")
  .get("/health", (c) => c.json({ ok: true }))
  .route("/auth", auth)
  .route("/", devices);

export type AppType = typeof app;
