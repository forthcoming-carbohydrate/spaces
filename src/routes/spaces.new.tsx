import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { KlausMark } from "@/components/klaus-mark";
import { QuestionStep } from "@/components/new-space/question-step";
import { ReviewStep } from "@/components/new-space/review-step";
import { SpacePreview } from "@/components/new-space/space-preview";
import { Button } from "@/components/ui/button";
import {
  instructionModes,
  previewQuestion,
  splitInstructions,
} from "@/lib/setup-preview";
import type { Preview, QuestionInput } from "@/lib/setup-preview";
import type {
  PolicyVerdict,
  SetupCreateDraft,
  SetupState,
} from "@/lib/setup-schema";
import {
  useAnswerSetup,
  useCreateFromSetup,
  useStartSetup,
} from "@/lib/spaces";

export const Route = createFileRoute("/spaces/new")({
  component: NewSpacePage,
});

const noInput: QuestionInput = { selected: [], other: "" };
const emptyPreview: Preview = { deviceRefs: [], instructions: [] };

type Answered = { question: string; answer: string };

function NewSpacePage() {
  const navigate = useNavigate();
  const start = useStartSetup();
  const [setup, setSetup] = useState<SetupState>();
  const [history, setHistory] = useState<Array<Answered>>([]);
  const [agreed, setAgreed] = useState<Preview>(emptyPreview);
  const [input, setInput] = useState(noInput);
  const [review, setReview] = useState<SetupCreateDraft>();
  const [verdict, setVerdict] = useState<PolicyVerdict>();
  const [modes, setModes] = useState(
    () => new Map<string, "watch" | "act">(),
  );
  const answer = useAnswerSetup(setup?.id ?? "");
  const create = useCreateFromSetup(setup?.id ?? "");

  function receive(state: SetupState) {
    setSetup(state);
    setInput(noInput);
    if (state.step.type === "question") {
      const seen = instructionModes(state.step.question);
      setModes((m) => new Map([...m, ...seen]));
    } else {
      const { name, instructions, deviceRefs } = state.step.proposal;
      setReview({
        name,
        instructions,
        deviceRefs,
        acceptGuidelines: false,
      });
    }
  }

  // Refs survive StrictMode's second effect run, so only one session starts.
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      start.mutate(undefined, { onSuccess: receive });
    }
  }, [start]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const dialogOpen = document.querySelector('[role="dialog"]');
      const typing = ["INPUT", "TEXTAREA"].includes(
        document.activeElement?.tagName ?? "",
      );
      if (event.key === "Escape" && !dialogOpen && !typing) {
        void navigate({ to: "/spaces" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  const step = setup?.step;
  const devices = setup?.devices ?? [];

  function submitAnswer() {
    if (step?.type !== "question") {
      return;
    }
    const other = input.other.trim();
    answer.mutate(
      { selected: input.selected, other: other || undefined },
      {
        onSuccess: (state) => {
          setAgreed(previewQuestion(step.question, input, agreed));
          setHistory((h) => [
            ...h,
            {
              question: step.question.question,
              answer: [...input.selected, other].filter(Boolean).join(", "),
            },
          ]);
          receive(state);
        },
      },
    );
  }

  function createSpace() {
    if (!review?.acceptGuidelines) {
      return;
    }
    create.mutate(
      { ...review, acceptGuidelines: true },
      {
        onSuccess: (result) => {
          if (result.created) {
            void navigate({
              to: "/spaces/$spaceId",
              params: { spaceId: result.space.id },
            });
          } else {
            setVerdict(result.verdict);
          }
        },
      },
    );
  }

  let preview = agreed;
  if (review) {
    preview = {
      name: review.name,
      deviceRefs: review.deviceRefs,
      instructions: splitInstructions(review.instructions, modes),
    };
  } else if (step?.type === "question") {
    preview = previewQuestion(step.question, input, agreed);
  }

  const thinking = start.isPending || answer.isPending;

  return (
    <div className="grid min-h-svh bg-background lg:h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex min-h-0 min-w-0 flex-col overflow-x-hidden lg:overflow-y-auto">
        <header className="flex items-center gap-2.5 px-6 py-5 md:px-10">
          <KlausMark className="size-5" />
          <span className="text-sm font-medium">New space</span>
          {history.length > 0 && (
            <span className="text-sm text-muted-foreground">
              · {review ? "Review" : `Step ${history.length + 1}`}
            </span>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            aria-label="Close"
            render={<Link to="/spaces" />}
          >
            <X />
          </Button>
        </header>

        <div className="flex flex-1 flex-col justify-center px-6 pb-16 md:px-10 lg:px-16">
          <div className="mx-auto w-full max-w-lg">
            {history.length > 0 && <AnsweredList history={history} />}

            {start.error ? (
              <Failed
                message={start.error.message}
                onRetry={() => start.mutate(undefined, { onSuccess: receive })}
              />
            ) : thinking || !step ? (
              <Thinking first={!setup} />
            ) : step.type === "question" ? (
              <>
                <QuestionStep
                  key={step.question.question}
                  question={step.question}
                  devices={devices}
                  input={input}
                  onInput={setInput}
                  onSubmit={submitAnswer}
                  pending={answer.isPending}
                />
                {answer.error && (
                  <p className="mt-4 text-sm text-destructive">
                    {answer.error.message}
                  </p>
                )}
              </>
            ) : (
              review && (
                <ReviewStep
                  summary={step.proposal.summary}
                  devices={devices}
                  value={review}
                  onChange={(value) => {
                    setReview(value);
                    const { acceptGuidelines: _, ...checked } = value;
                    const { acceptGuidelines: __, ...before } = review;
                    if (JSON.stringify(checked) !== JSON.stringify(before)) {
                      setVerdict(undefined);
                    }
                  }}
                  verdict={verdict}
                  onCreate={createSpace}
                  pending={create.isPending}
                  error={create.error?.message}
                />
              )
            )}
          </div>
        </div>
      </section>

      <aside className="relative flex items-center justify-center border-t bg-muted/60 px-6 py-12 lg:border-t-0 lg:border-l lg:px-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px] opacity-70"
        />
        <div className="relative flex w-full justify-center">
          <SpacePreview preview={preview} devices={devices} />
        </div>
      </aside>
    </div>
  );
}

function AnsweredList({ history }: { history: Array<Answered> }) {
  return (
    <ol className="mb-10 space-y-1.5">
      {history.map((item) => (
        <li
          key={item.question}
          className="flex min-w-0 items-baseline gap-2 text-sm text-muted-foreground"
        >
          <Check className="size-3.5 shrink-0 translate-y-0.5 text-foreground/60" />
          <span className="max-w-[55%] shrink-0 truncate">{item.question}</span>
          <span
            className="min-w-0 truncate font-medium text-foreground/80"
            title={item.answer}
          >
            {item.answer}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Thinking({ first }: { first: boolean }) {
  return (
    <div className="animate-in duration-500 fade-in" role="status">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-brand" />
        </span>
        {first ? "Looking at your devices" : "Thinking about your answer"}
      </div>
      <div className="mt-6 space-y-3">
        <div className="h-9 w-4/5 animate-pulse rounded-lg bg-muted" />
        <div className="h-4 w-3/5 animate-pulse rounded bg-muted" />
      </div>
      <div className="mt-8 space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-xl border bg-card" />
        ))}
      </div>
    </div>
  );
}

function Failed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="animate-in fade-in">
      <h1 className="font-heading text-3xl tracking-tight">
        Klaus couldn&apos;t start setup
      </h1>
      <p className="mt-3 text-muted-foreground">{message}</p>
      <div className="mt-8 flex gap-2">
        <Button onClick={onRetry}>Try again</Button>
        <Button variant="ghost" render={<Link to="/spaces" />}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
