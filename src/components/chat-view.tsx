import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChatSteps } from "@/components/chat-steps";
import { Composer } from "@/components/composer";
import { KlausMark } from "@/components/klaus-mark";
import { Skeleton } from "@/components/ui/skeleton";
import type { Message, Step } from "@/lib/spaces";

type ChatViewProps = {
  space?: { id: string; name: string | undefined };
  title: string | undefined;
  messages: Array<Message> | undefined;
  pendingText?: string;
  error?: string;
  animateLastReply?: boolean;
  initialDraft?: string;
  onDraftChange?: (text: string) => void;
  onSubmit: (text: string) => Promise<void>;
};

export function ChatView({
  space,
  title,
  messages,
  pendingText,
  error,
  animateLastReply,
  initialDraft,
  onDraftChange,
  onSubmit,
}: ChatViewProps) {
  const pending = pendingText !== undefined;
  const rows: Array<Message> = [
    ...(messages ?? []),
    ...(pending ? [{ role: "user" as const, text: pendingText }] : []),
  ];

  const end = useRef<HTMLDivElement>(null);
  const hasScrolled = useRef(false);
  useEffect(() => {
    if (!messages) {
      return;
    }
    end.current?.scrollIntoView({
      behavior: hasScrolled.current ? "smooth" : "instant",
      block: "end",
    });
    hasScrolled.current = true;
  }, [messages, rows.length, pending, error]);

  return (
    <div className="flex min-h-svh flex-1 flex-col">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-1 bg-background/90 px-4 text-sm backdrop-blur">
        {space ? (
          <Link
            to="/spaces/$spaceId"
            params={{ spaceId: space.id }}
            className="text-muted-foreground hover:text-foreground"
          >
            {space.name ?? "…"}
          </Link>
        ) : (
          <Link to="/" className="text-muted-foreground hover:text-foreground">
            Chat
          </Link>
        )}
        <ChevronRight className="size-4 text-muted-foreground" />
        <span className="truncate">{title}</span>
      </header>

      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6">
        {!messages ? (
          <Skeleton className="h-24" />
        ) : (
          <AnimateNew>
            {rows.map((m, i) => (
              // Index keys keep the optimistic user bubble mounted when the
              // server's copy replaces it, so it doesn't animate in twice.
              <Appear
                key={i}
                always={animateLastReply && i === rows.length - 1}
              >
                {m.role === "user" ? (
                  <UserMessage text={m.text} />
                ) : (
                  <AssistantMessage text={m.text} steps={m.steps} />
                )}
              </Appear>
            ))}
            {pending && (
              <Appear key="thinking">
                <Thinking />
              </Appear>
            )}
            {error && !pending && (
              <Appear key="error">
                <p className="text-sm text-destructive">{error}</p>
              </Appear>
            )}
          </AnimateNew>
        )}
        <div ref={end} />
      </div>

      <div className="sticky bottom-0 mx-auto w-full max-w-3xl bg-background px-4 pb-4">
        <Composer
          autoFocus
          placeholder="Reply…"
          busy={pending}
          initialText={initialDraft}
          onDraftChange={onDraftChange}
          onSubmit={onSubmit}
        />
      </div>
    </div>
  );
}

function UserMessage({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[80%] rounded-2xl bg-muted px-4 py-2.5 whitespace-pre-wrap">
        {text}
      </p>
    </div>
  );
}

function AssistantMessage({
  text,
  steps,
}: {
  text: string;
  steps: Array<Step> | undefined;
}) {
  return (
    <div className="flex gap-3">
      <KlausMark className="mt-1 size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        {steps && steps.length > 0 && <ChatSteps steps={steps} />}
        <p className="leading-relaxed whitespace-pre-wrap">{text}</p>
      </div>
    </div>
  );
}

function Thinking() {
  return (
    <div className="flex items-center gap-3" role="status">
      <KlausMark className="size-5 shrink-0 animate-pulse" />
      <span className="sr-only">Klaus is thinking</span>
      <span className="flex gap-1" aria-hidden>
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="size-1.5 animate-thinking-dot rounded-full bg-muted-foreground"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </span>
    </div>
  );
}

const ListMounted = createContext<{ current: boolean }>({ current: false });

// Rows present on first render show at once; only rows added later animate,
// so opening a chat (or arriving from the home page) doesn't replay them.
function AnimateNew({ children }: { children: ReactNode }) {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  return <ListMounted value={mounted}>{children}</ListMounted>;
}

function Appear({
  always,
  children,
}: {
  always?: boolean;
  children: ReactNode;
}) {
  const listMounted = useContext(ListMounted);
  const [animate] = useState(() => always || listMounted.current);
  return (
    <div
      className={
        animate
          ? "animate-in duration-300 fade-in slide-in-from-bottom-1"
          : undefined
      }
    >
      {children}
    </div>
  );
}
