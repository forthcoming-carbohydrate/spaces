import { NotFound } from "@/components/not-found";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Composer } from "@/components/composer";
import { SpacesMark } from "@/components/spaces-mark";
import { reply, useSpace } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/$spaceId/chat/$chatId")({
  component: ChatPage,
});

function ChatPage() {
  const { spaceId, chatId } = Route.useParams();
  const space = useSpace(spaceId);
  const chat = space?.conversations.find((c) => c.id === chatId);
  if (!space || !chat) {
    return <NotFound />;
  }

  return (
    <div className="flex min-h-svh flex-1 flex-col">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-1 bg-background/90 px-4 text-sm backdrop-blur">
        <Link
          to="/spaces/$spaceId"
          params={{ spaceId }}
          className="text-muted-foreground hover:text-foreground"
        >
          {space.name}
        </Link>
        <ChevronRight className="size-4 text-muted-foreground" />
        <span className="truncate">{chat.title}</span>
      </header>

      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6">
        {chat.messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <p className="max-w-[80%] rounded-2xl bg-muted px-4 py-2.5 whitespace-pre-wrap">
                {m.text}
              </p>
            </div>
          ) : (
            <div key={i} className="flex gap-3">
              <SpacesMark className="mt-1 size-5 shrink-0" />
              <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
            </div>
          ),
        )}
      </div>

      <div className="sticky bottom-0 mx-auto w-full max-w-3xl bg-background px-4 pb-4">
        <Composer
          placeholder="Reply…"
          onSubmit={(text) => reply(spaceId, chatId, text)}
        />
      </div>
    </div>
  );
}
