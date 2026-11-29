import { hc } from "hono/client";
import type { AppType } from "../../server/app";

// Fully typed Hono RPC client. In dev, Vite proxies /api to the Hono server.
export const api = hc<AppType>("/").api;
