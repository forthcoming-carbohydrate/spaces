import { z } from "zod";

export const ACCESS_CODE_GROUP = 3;
export const ACCESS_CODE_LENGTH = ACCESS_CODE_GROUP * 2;

export const accessCodeChars = (text: string) =>
  text.toLowerCase().replaceAll(/[^a-z0-9]/g, "");

export const formatAccessCode = (chars: string) =>
  `${chars.slice(0, ACCESS_CODE_GROUP)}-${chars.slice(ACCESS_CODE_GROUP)}`;

// Shared by the Hono server (request validation) and the React client.
export const loginSchema = z.object({
  accessCode: z
    .string()
    .max(64)
    .transform(accessCodeChars)
    .pipe(z.string().length(ACCESS_CODE_LENGTH, "Enter all six characters"))
    .transform(formatAccessCode),
});

export type LoginInput = z.input<typeof loginSchema>;
