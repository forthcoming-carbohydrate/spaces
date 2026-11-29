import { createFileRoute, useLocation } from "@tanstack/react-router";
import { ChatView } from "@/components/chat-view";
import { NotFound } from "@/components/not-found";
import { isNotFound, useConversation, useReply, useSpace } from "@/lib/spaces";

export const Route = createFileRoute("/_app/spaces/$spaceId/chat/$chatId")({
  component: ChatPage,
});

function ChatPage() {
  const { spaceId, chatId } = Route.useParams();
  const justAnswered = useLocation({ select: (l) => l.state.justAnswered });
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
    <ChatView
      spaceId={spaceId}
      spaceName={space.data?.name}
      title={chat.data?.title}
      messages={chat.data?.messages}
      pendingText={reply.isPending ? reply.variables : undefined}
      error={reply.error?.message}
      animateLastReply={justAnswered}
      onSubmit={async (text) => {
        await reply.mutateAsync(text);
      }}
    />
  );
}
