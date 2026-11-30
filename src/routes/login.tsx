import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { KlausMark } from "@/components/klaus-mark";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { loginSchema } from "@/lib/auth-schema";
import type { LoginInput } from "@/lib/auth-schema";

// Only same-site paths, so a crafted link can't send someone elsewhere after
// they sign in ("//host" is protocol-relative, hence the second check).
const searchSchema = z.object({
  redirect: z
    .string()
    .refine((path) => path.startsWith("/") && !path.startsWith("//")),
});

export const Route = createFileRoute("/login")({
  validateSearch: (search: unknown): { redirect?: string } => {
    const parsed = searchSchema.safeParse(search);
    return parsed.success ? parsed.data : {};
  },
  component: LoginPage,
});

function LoginPage() {
  const [showCode, setShowCode] = useState(false);
  const [fieldError, setFieldError] = useState<string>();
  const { redirect } = Route.useSearch();
  const router = useRouter();

  const login = useMutation({
    mutationFn: async (input: LoginInput) => {
      const res = await api.auth.login.$post({ json: input });
      if (res.status === 401) {
        throw new Error("That access code isn't right.");
      }
      if (!res.ok) {
        throw new Error("Couldn't sign in. Try again.");
      }
    },
    onSuccess: () => router.history.push(redirect ?? "/"),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      setFieldError(z.flattenError(parsed.error).fieldErrors.accessCode?.[0]);
      return;
    }
    setFieldError(undefined);
    login.mutate(parsed.data);
  }

  const error = fieldError ?? (login.isError ? login.error.message : undefined);

  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-4 pb-[12vh]">
      <div className="w-full max-w-sm">
        <h1 className="mb-8 flex items-center justify-center gap-3 font-heading text-4xl font-normal tracking-tight">
          <KlausMark className="size-9" />
          Klaus
        </h1>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border bg-card px-4 pt-4 pb-3 shadow-[0_1px_2px_oklch(0_0_0/4%),0_4px_16px_oklch(0_0_0/4%)] transition-colors focus-within:border-ring/60"
        >
          <label
            htmlFor="accessCode"
            className="block text-sm text-muted-foreground"
          >
            Access code
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id="accessCode"
              name="accessCode"
              type={showCode ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent py-1.5 text-base outline-none placeholder:text-muted-foreground/70"
              placeholder="Enter your access code"
              aria-invalid={Boolean(error)}
              aria-describedby="access-code-error"
              onInput={() => {
                setFieldError(undefined);
                login.reset();
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full text-muted-foreground"
              onClick={() => setShowCode((v) => !v)}
              aria-label={showCode ? "Hide access code" : "Show access code"}
            >
              {showCode ? <EyeOff /> : <Eye />}
            </Button>
            <Button
              type="submit"
              size="icon"
              className="rounded-full"
              disabled={login.isPending || login.isSuccess}
              aria-label="Sign in"
            >
              {login.isPending ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <ArrowRight />
              )}
            </Button>
          </div>
        </form>

        <p
          id="access-code-error"
          role="alert"
          className="mt-3 text-center text-sm text-destructive empty:hidden"
        >
          {error}
        </p>
      </div>
    </main>
  );
}
