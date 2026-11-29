import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChatView } from "@/components/chat-view";
import { Composer } from "@/components/composer";
import { KlausMark } from "@/components/klaus-mark";
import { useSpaces } from "@/lib/spaces";
import { useStartChat } from "@/lib/use-start-chat";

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
  const [picked, setPicked] = useState<string>();
  const spaceId = picked ?? spaces?.[0]?.id;
  const chat = useStartChat(spaceId);

  if (spaceId && chat.pendingText !== undefined) {
    return (
      <ChatView
        spaceId={spaceId}
        spaceName={spaces?.find((s) => s.id === spaceId)?.name}
        title={chat.pendingText}
        messages={[]}
        pendingText={chat.pendingText}
        onDraftChange={chat.setDraft}
        onSubmit={chat.submit}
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
          initialText={chat.failedText}
          placeholder="What's happening in your space?"
          onSubmit={chat.submit}
          space={{ value: spaceId, onChange: setPicked }}
        />
        {chat.error && (
          <p className="mt-3 text-sm text-destructive">{chat.error}</p>
        )}
      </div>
    </div>
  );
}
