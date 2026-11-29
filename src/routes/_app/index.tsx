import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ChatView } from "@/components/chat-view";
import { Composer } from "@/components/composer";
import { KlausMark } from "@/components/klaus-mark";
import { useSpaces, useStartConversation } from "@/lib/spaces";

export const Route = createFileRoute("/_app/")({
  component: HomePage,
});

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 18) {
    return "Good afternoon";
  }
  return "Good evening";
}

function HomePage() {
  const { data: spaces } = useSpaces();
  const navigate = useNavigate();
  const startConversation = useStartConversation();
  const [picked, setPicked] = useState<string>();
  const spaceId = picked ?? spaces?.[0]?.id;

  async function submit(text: string) {
    if (!spaceId) {
      await navigate({ to: "/spaces/new" });
      return;
    }
    const chat = await startConversation.mutateAsync({ spaceId, text });
    await navigate({
      to: "/spaces/$spaceId/chat/$chatId",
      params: { spaceId, chatId: chat.id },
      state: { justAnswered: true },
    });
  }

  if (spaceId && startConversation.isPending) {
    return (
      <ChatView
        spaceId={spaceId}
        spaceName={spaces?.find((s) => s.id === spaceId)?.name}
        title={startConversation.variables.text}
        messages={[]}
        pendingText={startConversation.variables.text}
        onSubmit={submit}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-[12vh]">
      <div className="w-full max-w-2xl">
        <h1 className="mb-8 flex items-center justify-center gap-3 font-heading text-4xl font-normal tracking-tight">
          <KlausMark className="size-9" />
          {greeting()}
        </h1>
        <Composer
          autoFocus
          initialText={
            startConversation.error
              ? startConversation.variables?.text
              : undefined
          }
          placeholder="What's happening in your space?"
          onSubmit={submit}
          space={{ value: spaceId, onChange: setPicked }}
        />
        {startConversation.error && (
          <p className="mt-3 text-sm text-destructive">
            {startConversation.error.message}
          </p>
        )}
      </div>
    </div>
  );
}
