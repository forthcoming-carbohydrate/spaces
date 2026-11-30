import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { sign, verify } from "hono/jwt";
import { loginSchema } from "../src/lib/auth-schema";

// I realise this is not bulletproof secure. The actual security lies in the
// fact the keys have low spend limits and will be terminated in a few days!
// Only the argon2id hash of the shared access code is kept in the source.
const ACCESS_CODE_HASH =
  "$argon2id$v=19$m=65536,t=2,p=1$59siPZy4rXE8kF11MWfeM21PMmIfvS81I34C025gL+0$h1IGRkAS/Ioi9jjfhg4bmzbC+6I1IESuVdxhxoC99dM";

export const SESSION_COOKIE = "klaus_session";
export const LOGIN_PATH = "/api/auth/login";
const SESSION_SECONDS = 30 * 24 * 60 * 60;

// Without SESSION_SECRET, sessions are signed with a per-process key, so a
// server restart signs everyone out. It's kept on globalThis because
// `bun --hot` re-runs this module on every edit.
const running = globalThis as typeof globalThis & { __sessionSecret?: string };
running.__sessionSecret ??=
  process.env.SESSION_SECRET ??
  Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64");
const secret = running.__sessionSecret;

function issueSessionToken() {
  const iat = Math.floor(Date.now() / 1000);
  return sign({ sub: "access-code", iat, exp: iat + SESSION_SECONDS }, secret);
}

async function isValidSession(token: string | undefined) {
  if (!token) {
    return false;
  }
  try {
    await verify(token, secret, "HS256");
    return true;
  } catch {
    return false;
  }
}

export const requireSession = createMiddleware(async (c, next) => {
  if (c.req.path === LOGIN_PATH) {
    return next();
  }
  if (!(await isValidSession(getCookie(c, SESSION_COOKIE)))) {
    return c.json({ error: "Sign in with the access code." }, 401);
  }
  return next();
});

export const authRoutes = (accessCodeHash = ACCESS_CODE_HASH) =>
  new Hono()
    .post("/login", zValidator("json", loginSchema), async (c) => {
      const { accessCode } = c.req.valid("json");
      if (!(await Bun.password.verify(accessCode.trim(), accessCodeHash))) {
        return c.json({ error: "That access code isn't right." }, 401);
      }
      setCookie(c, SESSION_COOKIE, await issueSessionToken(), {
        httpOnly: true,
        sameSite: "Strict",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: SESSION_SECONDS,
      });
      return c.json({ ok: true }, 200);
    })
    .get("/session", (c) => c.json({ ok: true }, 200));
