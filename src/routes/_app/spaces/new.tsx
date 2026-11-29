import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { Page } from "@/components/page";
import { spaceKindMeta } from "@/components/space-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createSpace, newSpaceSchema, spaceKinds } from "@/lib/spaces";
import type { NewSpaceInput, SpaceKind } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/new")({
  component: NewSpacePage,
});

type FieldErrors = Partial<Record<keyof NewSpaceInput, Array<string>>>;

const kindItems = spaceKinds.map((k) => ({
  value: k,
  label: spaceKindMeta[k].label,
}));

function NewSpacePage() {
  const navigate = useNavigate();
  const [kind, setKind] = useState<SpaceKind>("workshop");
  const [errors, setErrors] = useState<FieldErrors>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = newSpaceSchema.safeParse({ ...form, kind });
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    const space = createSpace(parsed.data);
    void navigate({ to: "/spaces/$spaceId", params: { spaceId: space.id } });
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
        and help run it.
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

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="kind">Type</Label>
            <Select
              items={kindItems}
              value={kind}
              onValueChange={(v) => v && setKind(v)}
            >
              <SelectTrigger id="kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {kindItems.map((item) => {
                  const Icon = spaceKindMeta[item.value].icon;
                  return (
                    <SelectItem key={item.value} value={item.value}>
                      <Icon />
                      {item.label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              name="location"
              placeholder="e.g. Detached garage"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">What happens here?</Label>
          <Textarea
            id="description"
            name="description"
            placeholder="Describe the space, the work done in it, and what you'd like help with."
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" render={<Link to="/spaces" />}>
            Cancel
          </Button>
          <Button type="submit">Create space</Button>
        </div>
      </form>
    </Page>
  );
}
