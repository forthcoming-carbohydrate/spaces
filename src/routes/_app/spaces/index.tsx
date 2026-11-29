import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Page } from "@/components/page";
import { spaceKindMeta } from "@/components/space-icons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { timeAgo, useSpaces } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/")({
  component: SpacesPage,
});

function SpacesPage() {
  const spaces = useSpaces();
  const [query, setQuery] = useState("");
  const filtered = spaces.filter((s) =>
    `${s.name} ${s.location} ${s.description}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  return (
    <Page
      title="Spaces"
      actions={
        <Button render={<Link to="/spaces/new" />}>
          <Plus data-icon="inline-start" />
          New space
        </Button>
      }
    >
      <div className="relative mb-6">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search spaces…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-8"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {filtered.map((space) => {
          const { icon: Icon, label } = spaceKindMeta[space.kind];
          const online = space.devices.filter(
            (d) => d.status === "online",
          ).length;
          return (
            <Link
              key={space.id}
              to="/spaces/$spaceId"
              params={{ spaceId: space.id }}
            >
              <Card className="h-full transition-colors hover:bg-accent/40">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Icon className="size-4 text-muted-foreground" />
                    {space.name}
                  </CardTitle>
                  <CardDescription className="line-clamp-2">
                    {space.description ||
                      `${label}${space.location ? ` · ${space.location}` : ""}`}
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto gap-3 text-xs text-muted-foreground">
                  <span>
                    {online}/{space.devices.length} devices online
                  </span>
                  <span className="ml-auto">
                    Updated {timeAgo(space.updatedAt)}
                  </span>
                </CardFooter>
              </Card>
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">
          {spaces.length === 0
            ? "No spaces yet. Create one to get started."
            : "No spaces match."}
        </p>
      )}
    </Page>
  );
}
