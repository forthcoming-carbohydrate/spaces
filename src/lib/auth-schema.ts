import { z } from "zod";

// Shared by the Hono server (request validation) and the React client (form validation).
export const loginSchema = z.object({
  accessCode: z.string().trim().min(1, "Enter the access code"),
});

export type LoginInput = z.infer<typeof loginSchema>;
