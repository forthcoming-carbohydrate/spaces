import { createFileRoute, Link } from "@tanstack/react-router";
import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";
import { timeAgo, useConversations, useSpaces } from "@/lib/spaces";

export const Route = createFileRoute("/_app/chats")({
  component: ChatsPage,
});

function ChatsPage() {
  const { data: chats, error } = useConversations();
  const { data: spaces } = useSpaces();
  const spaceName = (id: string | null) =>
    id === null ? undefined : spaces?.find((s) => s.id === id)?.name;

  return (
    <Page title="Chats">
      {error ? (
        <p className="py-16 text-center text-destructive">
          Couldn&apos;t load chats: {error.message}
        </p>
      ) : !chats ? (
        <Skeleton className="h-24" />
      ) : chats.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          No chats yet.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {chats.map((c) => (
            <li key={c.id}>
              <Link
                to="/chat/$chatId"
                params={{ chatId: c.id }}
                className="flex items-baseline gap-4 px-1 py-3 hover:bg-accent/40"
              >
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                {spaceName(c.spaceId) && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {spaceName(c.spaceId)}
                  </span>
                )}
                <span className="shrink-0 text-xs text-muted-foreground">
                  {timeAgo(c.updatedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
