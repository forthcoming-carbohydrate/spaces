import { hc } from "hono/client";
import type { AppType } from "../../server/app";

// A session can end mid-use (expiry, or a server restart without
// SESSION_SECRET), so any 401 outside the auth routes goes back to login.
async function fetchWithSession(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const res = await fetch(input, init);
  if (
    res.status === 401 &&
    !new URL(res.url).pathname.startsWith("/api/auth/")
  ) {
    const here = location.pathname + location.search;
    location.assign(`/login?redirect=${encodeURIComponent(here)}`);
  }
  return res;
}

// Fully typed Hono RPC client. In dev, Vite proxies /api to the Hono server.
export const api = hc<AppType>("/", { fetch: fetchWithSession }).api;
