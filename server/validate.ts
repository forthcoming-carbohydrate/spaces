import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

export function validate<T extends z.ZodType, Target extends "json" | "query">(
  target: Target,
  schema: T,
) {
  return zValidator(target, schema, (result, c) => {
    if (!result.success) {
      return c.json({ error: z.prettifyError(result.error) }, 400);
    }
    return undefined;
  });
}

export const notFound = (what: string) => ({ error: `${what} not found` });
