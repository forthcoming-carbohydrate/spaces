import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { app } from "./app";

const server = new Hono().route("/", app);

// In production, serve the built Vite client and fall back to index.html for client-side routes.
if (process.env.NODE_ENV === "production") {
  server.use("/*", serveStatic({ root: "./dist" }));
  server.get("*", serveStatic({ path: "./dist/index.html" }));
}

const port = Number(process.env.PORT ?? 3000);

export default { port, fetch: server.fetch };
