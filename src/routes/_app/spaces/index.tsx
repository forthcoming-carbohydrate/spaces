import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Page } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useOnlineCount } from "@/lib/devices";
import { useNewFindings } from "@/lib/seen-findings";
import { useSpaces } from "@/lib/spaces";
import { timeAgo } from "@/lib/time";
import type { Space } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/")({
  component: SpacesPage,
});

function SpacesPage() {
  const { data: spaces, isPending, error } = useSpaces();
  const [query, setQuery] = useState("");
  const newFindings = useNewFindings();
  const filtered = (spaces ?? []).filter((s) =>
    `${s.name} ${s.instructions}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Page
      title="Klaus Spaces"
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
        {isPending &&
          [0, 1].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
        {filtered.map((space) => (
          <SpaceCard
            key={space.id}
            space={space}
            newFindings={newFindings.get(space.id) ?? 0}
          />
        ))}
      </div>

      {error && (
        <p className="py-16 text-center text-destructive">
          Couldn&apos;t load spaces: {error.message}
        </p>
      )}
      {spaces && filtered.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">
          {spaces.length === 0
            ? "No spaces yet. Create one to get started."
            : "No spaces match."}
        </p>
      )}
    </Page>
  );
}

function SpaceCard({
  space,
  newFindings,
}: {
  space: Space;
  newFindings: number;
}) {
  const online = useOnlineCount(space.deviceIds);

  return (
    <Link to="/spaces/$spaceId" params={{ spaceId: space.id }}>
      <Card className="h-full transition-colors hover:bg-accent/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {space.name}
            {newFindings > 0 && (
              <Badge className="bg-brand text-white">
                {newFindings} new {newFindings === 1 ? "finding" : "findings"}
              </Badge>
            )}
          </CardTitle>
          <CardDescription className="line-clamp-2">
            {space.instructions || "No instructions yet"}
          </CardDescription>
        </CardHeader>
        <CardFooter className="mt-auto gap-3 text-xs text-muted-foreground">
          <span>
            {online}/{space.deviceIds.length} devices online
          </span>
          <span className="ml-auto">Updated {timeAgo(space.updatedAt)}</span>
        </CardFooter>
      </Card>
    </Link>
  );
}
