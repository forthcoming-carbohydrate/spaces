import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { Page } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { newSpaceSchema, useCreateSpace } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/new")({
  component: NewSpacePage,
});

type FieldErrors = Partial<Record<"name" | "instructions", Array<string>>>;

function NewSpacePage() {
  const navigate = useNavigate();
  const createSpace = useCreateSpace();
  const [errors, setErrors] = useState<FieldErrors>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = newSpaceSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    createSpace.mutate(parsed.data, {
      onSuccess: (space) => {
        void navigate({
          to: "/spaces/$spaceId",
          params: { spaceId: space.id },
        });
      },
    });
  }

  return (
    <Page title="Create a space" className="max-w-xl">
      <Link
        to="/spaces"
        className="-mt-3 mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        All spaces
      </Link>
      <p className="mb-8 text-muted-foreground">
        A space is a physical place, like a workshop, a home, or a storefront.
        Connect its cameras and sensors so Claude can see what&apos;s going on
        and report what it finds.
      </p>

      <form onSubmit={submit} noValidate className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="name">What do you call this place?</Label>
          <Input
            id="name"
            name="name"
            placeholder="e.g. Woodshop"
            autoFocus
            aria-invalid={Boolean(errors.name)}
            onInput={() => setErrors((e) => ({ ...e, name: undefined }))}
          />
          {errors.name && (
            <p className="text-sm text-destructive">{errors.name[0]}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="instructions">Instructions</Label>
          <Textarea
            id="instructions"
            name="instructions"
            placeholder="How this space runs and what Claude should watch for."
          />
        </div>

        {createSpace.error && (
          <p className="text-sm text-destructive">
            {createSpace.error.message}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" render={<Link to="/spaces" />}>
            Cancel
          </Button>
          <Button type="submit" disabled={createSpace.isPending}>
            Create space
          </Button>
        </div>
      </form>
    </Page>
  );
}
