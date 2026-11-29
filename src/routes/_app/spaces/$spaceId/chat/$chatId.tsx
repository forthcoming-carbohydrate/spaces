import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Composer } from "@/components/composer";
import { NotFound } from "@/components/not-found";
import { KlausMark } from "@/components/klaus-mark";
import { Skeleton } from "@/components/ui/skeleton";
import { isNotFound, useConversation, useReply, useSpace } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/$spaceId/chat/$chatId")({
  component: ChatPage,
});

function ChatPage() {
  const { spaceId, chatId } = Route.useParams();
  const space = useSpace(spaceId);
  const chat = useConversation(chatId);
  const reply = useReply(chatId);

  if (
    isNotFound(space.error) ||
    isNotFound(chat.error) ||
    (chat.data && chat.data.spaceId !== spaceId)
  ) {
    return <NotFound />;
  }
  const error = space.error ?? chat.error;
  if (error) {
    return (
      <p className="py-24 text-center text-destructive">
        Couldn&apos;t load this chat: {error.message}
      </p>
    );
  }

  return (
    <div className="flex min-h-svh flex-1 flex-col">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-1 bg-background/90 px-4 text-sm backdrop-blur">
        <Link
          to="/spaces/$spaceId"
          params={{ spaceId }}
          className="text-muted-foreground hover:text-foreground"
        >
          {space.data?.name ?? "…"}
        </Link>
        <ChevronRight className="size-4 text-muted-foreground" />
        <span className="truncate">{chat.data?.title}</span>
      </header>

      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6">
        {!chat.data ? (
          <Skeleton className="h-24" />
        ) : (
          chat.data.messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <p className="max-w-[80%] rounded-2xl bg-muted px-4 py-2.5 whitespace-pre-wrap">
                  {m.text}
                </p>
              </div>
            ) : (
              <div key={i} className="flex gap-3">
                <KlausMark className="mt-1 size-5 shrink-0" />
                <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
              </div>
            ),
          )
        )}
        {reply.isPending && (
          <>
            <div className="flex justify-end">
              <p className="max-w-[80%] rounded-2xl bg-muted px-4 py-2.5 whitespace-pre-wrap">
                {reply.variables}
              </p>
            </div>
            <div className="flex gap-3">
              <KlausMark className="mt-1 size-5 shrink-0 animate-pulse" />
              <p className="text-muted-foreground">Thinking…</p>
            </div>
          </>
        )}
        {reply.error && (
          <p className="text-sm text-destructive">{reply.error.message}</p>
        )}
      </div>

      <div className="sticky bottom-0 mx-auto w-full max-w-3xl bg-background px-4 pb-4">
        <Composer
          placeholder="Reply…"
          onSubmit={(text) => reply.mutate(text)}
        />
      </div>
    </div>
  );
}
