import { Hono } from "hono";
import { serveStatic, websocket } from "@hono/bun";
import { app } from "./app";

const server = new Hono().route("/", app);

if (process.env.NODE_ENV === "production") {
  server.use("/*", serveStatic({ root: "./dist" }));
  server.get("/sim/*", serveStatic({ path: "./dist/sim/index.html" }));
  server.get("*", serveStatic({ path: "./dist/index.html" }));
}

const port = Number(process.env.PORT ?? 3000);

export default { port, fetch: server.fetch, websocket };
