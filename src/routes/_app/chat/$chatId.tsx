import {
  createFileRoute,
  useLocation,
  useNavigate,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChatView } from "@/components/chat-view";
import { NotFound } from "@/components/not-found";
import { isNotFound, useConversation, useReply, useSpaces } from "@/lib/spaces";

export const Route = createFileRoute("/_app/chat/$chatId")({
  component: ChatPage,
});

function ChatPage() {
  const { chatId } = Route.useParams();
  return <Chat key={chatId} chatId={chatId} />;
}

function Chat({ chatId }: { chatId: string }) {
  const navigate = useNavigate();
  const location = useLocation({ select: (l) => l.state });
  const [arrival] = useState(() => ({
    justAnswered: location.justAnswered,
    draft: location.draft,
  }));
  const chat = useConversation(chatId);
  const spaces = useSpaces();
  const spaceId = chat.data?.spaceId;
  const space = spaceId
    ? { id: spaceId, name: spaces.data?.find((s) => s.id === spaceId)?.name }
    : undefined;
  const reply = useReply(chatId);

  // Arrival state lives in browser history, so clear it once read; otherwise
  // Back or reload would replay the reply animation and the old draft.
  useEffect(() => {
    if (arrival.justAnswered || arrival.draft) {
      void navigate({
        to: "/chat/$chatId",
        params: { chatId },
        replace: true,
        state: {},
      });
    }
  }, [arrival, navigate, chatId]);

  if (isNotFound(chat.error)) {
    return <NotFound />;
  }
  const error = chat.error;
  if (error) {
    return (
      <p className="py-24 text-center text-destructive">
        Couldn&apos;t load this chat: {error.message}
      </p>
    );
  }

  return (
    <ChatView
      space={space}
      title={chat.data?.title}
      messages={chat.data?.messages}
      pendingText={reply.isPending ? reply.variables : undefined}
      error={reply.error?.message}
      animateLastReply={arrival.justAnswered}
      initialDraft={arrival.draft}
      onSubmit={async (text) => {
        await reply.mutateAsync(text);
      }}
    />
  );
}
