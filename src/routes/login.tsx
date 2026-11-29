import { useMutation } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { SpacesMark } from "@/components/spaces-mark";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { loginSchema } from "@/lib/auth-schema";
import type { LoginInput } from "@/lib/auth-schema";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

type FieldErrors = Partial<Record<keyof LoginInput, Array<string>>>;

function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  const navigate = useNavigate();
  const login = useMutation({
    mutationFn: async (input: LoginInput) => {
      const res = await api.auth.login.$post({ json: input });
      if (!res.ok) {
        throw new Error("Sign in failed. Check your details and try again.");
      }
      return res.json();
    },
    onSuccess: () => navigate({ to: "/" }),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    setErrors({});
    login.mutate(parsed.data);
  }

  const clearError = (field: keyof LoginInput) => () =>
    setErrors((prev) => ({ ...prev, [field]: undefined }));

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center justify-center gap-2 font-heading text-2xl">
          <SpacesMark />
          Spaces
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>
              Enter your email and password to continue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {login.isSuccess ? (
              <output className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 text-green-600" aria-hidden />
                Signed in as {login.data.user.email}
              </output>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby="email-error"
                    onInput={clearError("email")}
                  />
                  <FieldError id="email-error" messages={errors.email} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      className="pr-10"
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby="password-error"
                      onInput={clearError("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                  <FieldError id="password-error" messages={errors.password} />
                </div>

                {login.isError && (
                  <p className="text-sm text-destructive" role="alert">
                    {login.error.message}
                  </p>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={login.isPending}
                >
                  {login.isPending && (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  )}
                  Sign in
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function FieldError({
  id,
  messages,
}: {
  id: string;
  messages: Array<string> | undefined;
}) {
  return (
    <p id={id} className="text-sm text-destructive empty:hidden">
      {messages?.[0]}
    </p>
  );
}
