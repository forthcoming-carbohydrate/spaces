import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useStartConversation } from "@/lib/spaces";

export function useStartChat(spaceId: string | undefined) {
  const navigate = useNavigate();
  const start = useStartConversation();
  const [pendingText, setPendingText] = useState<string>();
  const draft = useRef("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit(text: string) {
    if (!spaceId) {
      await navigate({ to: "/spaces/new" });
      return;
    }
    // Pending stays set through navigation, not just the request, so the
    // page doesn't flash back to its empty state before the chat renders.
    setPendingText(text);
    draft.current = "";
    try {
      const chat = await start.mutateAsync({ spaceId, text });
      if (!mounted.current) {
        return;
      }
      await navigate({
        to: "/spaces/$spaceId/chat/$chatId",
        params: { spaceId, chatId: chat.id },
        state: { justAnswered: true, draft: draft.current },
      });
    } catch (error) {
      if (mounted.current) {
        setPendingText(undefined);
      }
      throw error;
    }
  }

  return {
    pendingText,
    error: start.error?.message,
    failedText: start.error ? start.variables?.text : undefined,
    submit,
    setDraft: (text: string) => {
      draft.current = text;
    },
  };
}
