import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import { authRoutes, HEALTH_PATH, requireSession, SESSION_COOKIE } from "./auth";

const ACCESS_CODE = "abc-123";
const MIN_CHECK_MS = 100;

const app = new Hono()
  .use("/api/*", requireSession)
  .route(
    "/api/auth",
    authRoutes({
      accessCodeHash: await Bun.password.hash(ACCESS_CODE, {
        algorithm: "argon2id",
      }),
      minCheckMs: MIN_CHECK_MS,
    }),
  )
  .get("/api/secret", (c) => c.text("secret"))
  .get(HEALTH_PATH, (c) => c.json({ ok: true }));

const login = (accessCode: string) =>
  app.request("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ accessCode }),
  });

function sessionCookie(res: Response) {
  const cookie = res.headers.get("set-cookie") ?? "";
  return cookie.split(";")[0] ?? "";
}

describe("access code auth", () => {
  test("rejects requests without a session", async () => {
    expect((await app.request("/api/secret")).status).toBe(401);
    expect((await app.request("/api/auth/session")).status).toBe(401);
  });

  test("answers the health check without a session", async () => {
    expect((await app.request(HEALTH_PATH)).status).toBe(200);
  });

  test("rejects a wrong access code without setting a cookie", async () => {
    const res = await login("zzz-999");
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  test("checks codes one at a time, each taking the minimum", async () => {
    const started = performance.now();
    const results = await Promise.all(
      ["zzz-999", "yyy-888", "xxx-777"].map(login),
    );
    expect(results.map((r) => r.status)).toEqual([401, 401, 401]);
    expect(performance.now() - started).toBeGreaterThanOrEqual(
      3 * MIN_CHECK_MS - 5,
    );
  });

  test("rejects a code that isn't two groups of three", async () => {
    expect((await login("abc-12")).status).toBe(400);
  });

  test("rejects a forged session cookie", async () => {
    const res = await app.request("/api/secret", {
      headers: { cookie: `${SESSION_COOKIE}=eyJhbGciOiJub25lIn0.e30.` },
    });
    expect(res.status).toBe(401);
  });

  test("the right access code opens a session for every endpoint", async () => {
    const res = await login("ABC123");
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain("HttpOnly");
    expect(res.headers.get("set-cookie")).toContain("Secure");
    const cookie = sessionCookie(res);
    const secret = await app.request("/api/secret", { headers: { cookie } });
    expect(await secret.text()).toBe("secret");
  });
});
