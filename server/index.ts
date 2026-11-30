import { Hono } from "hono";
import { serveStatic, websocket } from "@hono/bun";
import { app } from "./app";

const server = new Hono().route("/", app);

if (process.env.NODE_ENV === "production") {
  server.all("/api/*", (c) => c.json({ error: "Not found" }, 404));
  server.use("/*", serveStatic({ root: "./dist" }));
  server.get("/sim/*", serveStatic({ path: "./dist/sim/index.html" }));
  server.get("*", serveStatic({ path: "./dist/index.html" }));
}

const port = Number(process.env.PORT ?? 3000);

// Bun closes a connection after 10 s with nothing written, which drops chat
// turns, setup turns and device actions that take longer. 255 s is the most
// Bun allows short of turning the timeout off.
const idleTimeout = 255;

export default { port, fetch: server.fetch, websocket, idleTimeout };
