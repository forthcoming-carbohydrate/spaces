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
  "$argon2id$v=19$m=65536,t=2,p=1$Ksa0ZH5de+i5K1qVgX/lDcg9uk7aIrufG9xgn8x4gYA$K3OOwAOVgNqlDI14GdO9L5nq2kMpjc4o+YiPFe8P8X0";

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

// Checks run one at a time and each takes at least `minCheckMs`, which caps
// guessing at one code per `minCheckMs` however many requests arrive at once.
// The cost is that a flood of guesses also delays real sign-ins.
function oneAtATime(minCheckMs: number) {
  let previous: Promise<unknown> = Promise.resolve();
  return (check: () => Promise<boolean>) => {
    const result = previous.then(async () => {
      const minimum = Bun.sleep(minCheckMs);
      try {
        return await check();
      } finally {
        await minimum;
      }
    });
    previous = result.catch(() => undefined);
    return result;
  };
}

const isHttps = (url: string, forwardedProto: string | undefined) =>
  (forwardedProto ?? new URL(url).protocol.replace(":", "")) === "https";

export const authRoutes = ({
  accessCodeHash = ACCESS_CODE_HASH,
  minCheckMs = 100,
} = {}) => {
  const inTurn = oneAtATime(minCheckMs);
  return new Hono()
    .post("/login", zValidator("json", loginSchema), async (c) => {
      const { accessCode } = c.req.valid("json");
      const ok = await inTurn(() =>
        Bun.password.verify(accessCode, accessCodeHash),
      );
      if (!ok) {
        return c.json({ error: "That access code isn't right." }, 401);
      }
      setCookie(c, SESSION_COOKIE, await issueSessionToken(), {
        httpOnly: true,
        sameSite: "Strict",
        // Browsers drop Secure cookies sent over plain http, which would
        // leave a demo served without TLS stuck on the login page.
        secure: isHttps(c.req.url, c.req.header("x-forwarded-proto")),
        path: "/",
        maxAge: SESSION_SECONDS,
      });
      return c.json({ ok: true }, 200);
    })
    .get("/session", (c) => c.json({ ok: true }, 200));
};
