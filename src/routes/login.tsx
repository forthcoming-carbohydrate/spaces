import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { AccessCodeInput } from "@/components/access-code-input";
import { KlausMark } from "@/components/klaus-mark";
import { api } from "@/lib/api";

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
  const [code, setCode] = useState("");
  // Remounting the boxes after a wrong code clears them and refocuses the first.
  const [attempt, setAttempt] = useState(0);
  const { redirect } = Route.useSearch();
  const router = useRouter();

  const login = useMutation({
    mutationFn: async (accessCode: string) => {
      const res = await api.auth.login
        .$post({ json: { accessCode } })
        .catch(() => {
          throw new Error("Couldn't reach the server. Try again.");
        });
      if (res.status === 401) {
        throw new Error("That access code isn't right.");
      }
      if (!res.ok) {
        throw new Error("Couldn't sign in. Try again.");
      }
    },
    onSuccess: () => router.history.push(redirect ?? "/"),
    onError: () => {
      setCode("");
      setAttempt((n) => n + 1);
    },
  });

  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-4 pb-[12vh]">
      <div className="w-full max-w-sm">
        <h1 className="mb-8 flex items-center justify-center gap-3 font-heading text-4xl font-normal tracking-tight">
          <KlausMark className="size-9" />
          Klaus
        </h1>

        <p
          id="access-code-label"
          className="mb-3 text-center text-sm text-muted-foreground"
        >
          Access code
        </p>
        {!window.isSecureContext && (
          <p role="alert" className="mb-4 text-center text-sm text-destructive">
            Open this page over HTTPS to sign in.
          </p>
        )}
        <AccessCodeInput
          key={attempt}
          value={code}
          onChange={(next) => {
            setCode(next);
            if (login.isError) {
              login.reset();
            }
          }}
          onComplete={(next) => login.mutate(next)}
          disabled={
            !window.isSecureContext || login.isPending || login.isSuccess
          }
          invalid={login.isError}
          labelledBy="access-code-label"
          describedBy="access-code-status"
        />

        <p
          id="access-code-status"
          role="status"
          className="mt-4 flex h-5 items-center justify-center gap-2 text-sm"
        >
          {login.isPending && (
            <>
              <Loader2
                className="size-4 animate-spin text-muted-foreground"
                aria-hidden
              />
              <span className="text-muted-foreground">Checking…</span>
            </>
          )}
          {login.isError && (
            <span className="text-destructive">{login.error.message}</span>
          )}
        </p>
      </div>
    </main>
  );
}
