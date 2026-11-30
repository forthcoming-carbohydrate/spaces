import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import { authRoutes, requireSession, SESSION_COOKIE } from "./auth";

const ACCESS_CODE = "abc-123";

const app = new Hono()
  .use("/api/*", requireSession)
  .route(
    "/api/auth",
    authRoutes(await Bun.password.hash(ACCESS_CODE, { algorithm: "argon2id" })),
  )
  .get("/api/secret", (c) => c.text("secret"));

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

  test("rejects a wrong access code without setting a cookie", async () => {
    const res = await login("zzz-999");
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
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
    const cookie = sessionCookie(res);
    const secret = await app.request("/api/secret", { headers: { cookie } });
    expect(await secret.text()).toBe("secret");
  });
});
