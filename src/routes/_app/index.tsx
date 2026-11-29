import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Composer } from "@/components/composer";
import { SpacesMark } from "@/components/spaces-mark";
import { startConversation, useSpaces } from "@/lib/spaces";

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
  const spaces = useSpaces();
  const navigate = useNavigate();
  const [spaceId, setSpaceId] = useState(spaces[0]?.id);

  function submit(text: string) {
    if (!spaceId) {
      void navigate({ to: "/spaces/new" });
      return;
    }
    const chat = startConversation(spaceId, text);
    void navigate({
      to: "/spaces/$spaceId/chat/$chatId",
      params: { spaceId, chatId: chat.id },
    });
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-[12vh]">
      <div className="w-full max-w-2xl">
        <h1 className="mb-8 flex items-center justify-center gap-3 font-heading text-4xl font-normal tracking-tight">
          <SpacesMark className="size-9" />
          {greeting()}
        </h1>
        <Composer
          autoFocus
          placeholder="What's happening in your space?"
          onSubmit={submit}
          space={{ value: spaceId, onChange: setSpaceId }}
        />
      </div>
    </div>
  );
}
