import { createFileRoute, redirect } from "@tanstack/react-router";

// Chats used to live under their space; keep old links working.
export const Route = createFileRoute("/_app/spaces/$spaceId/chat/$chatId")({
  beforeLoad: ({ params }) => {
    redirect({
      to: "/chat/$chatId",
      params: { chatId: params.chatId },
      replace: true,
      throw: true,
    });
  },
});
