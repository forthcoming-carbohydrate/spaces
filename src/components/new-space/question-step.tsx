import { cn } from "cn";
import { ArrowRight, Check, CornerDownLeft, Eye, Zap } from "lucide-react";
import { useEffect, useEffectEvent } from "react";
import { Button } from "@/components/ui/button";
import type { QuestionInput } from "@/lib/setup-preview";
import type { AvailableDevice, SetupOption, SetupQuestion } from "@/lib/setup-schema";

export function QuestionStep({
  question,
  devices,
  input,
  onInput,
  onSubmit,
  pending,
}: {
  question: SetupQuestion;
  devices: Array<AvailableDevice>;
  input: QuestionInput;
  onInput: (input: QuestionInput) => void;
  onSubmit: () => void;
  pending: boolean;
}) {
  const { options, multiSelect } = question;
  const canSubmit =
    !pending && (input.selected.length > 0 || input.other.trim().length > 0);

  function toggle(label: string) {
    if (multiSelect) {
      onInput({
        ...input,
        selected: input.selected.includes(label)
          ? input.selected.filter((l) => l !== label)
          : [...input.selected, label],
      });
    } else {
      onInput({ ...input, selected: [label], other: "" });
    }
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const typing = document.activeElement?.tagName === "INPUT";
    if (typing || event.metaKey || event.ctrlKey) {
      return;
    }
    const option = options[Number(event.key) - 1];
    if (option) {
      event.preventDefault();
      toggle(option.label);
    } else if (event.key === "Enter" && canSubmit) {
      event.preventDefault();
      onSubmit();
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      className="animate-in duration-500 fade-in slide-in-from-bottom-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) {
          onSubmit();
        }
      }}
    >
      <h1 className="font-heading text-3xl leading-tight tracking-tight text-balance md:text-4xl">
        {question.question}
      </h1>
      {question.detail && (
        <p className="mt-3 text-pretty text-muted-foreground">{question.detail}</p>
      )}

      <div
        role={multiSelect ? "group" : "radiogroup"}
        aria-label={question.question}
        className="mt-8 space-y-2"
        onMouseLeave={() => onInput({ ...input, focused: undefined })}
      >
        {options.map((option, i) => (
          <OptionCard
            key={option.label}
            option={option}
            index={i}
            devices={devices}
            multiSelect={multiSelect}
            selected={input.selected.includes(option.label)}
            disabled={pending}
            onToggle={() => toggle(option.label)}
            onFocus={() => onInput({ ...input, focused: option.label })}
          />
        ))}
      </div>

      <label className="mt-2 flex items-center gap-3 rounded-xl border border-dashed px-4 py-3 transition-colors focus-within:border-foreground/40 focus-within:bg-card">
        <span className="sr-only">Your own answer</span>
        <input
          value={input.other}
          disabled={pending}
          onChange={(event) =>
            onInput({
              ...input,
              other: event.target.value,
              selected: multiSelect || !event.target.value ? input.selected : [],
            })
          }
          placeholder={
            question.otherPlaceholder ??
            (options.length ? "Or type your own answer" : "Type your answer")
          }
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          autoFocus={options.length === 0}
        />
        {input.other && (
          <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
        )}
      </label>

      <div className="mt-8 flex items-center gap-4">
        <Button type="submit" size="lg" disabled={!canSubmit}>
          Continue
          <ArrowRight data-icon="inline-end" />
        </Button>
        {options.length > 0 && (
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Press {options.length > 1 ? `1–${options.length}` : "1"} to choose,
            Enter to continue
          </span>
        )}
      </div>
    </form>
  );
}

function OptionCard({
  option,
  index,
  devices,
  multiSelect,
  selected,
  disabled,
  onToggle,
  onFocus,
}: {
  option: SetupOption;
  index: number;
  devices: Array<AvailableDevice>;
  multiSelect: boolean;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
  onFocus: () => void;
}) {
  const uses = devices
    .filter((d) => option.instruction && option.deviceRefs?.includes(d.ref))
    .map((d) => d.name);
  const ModeIcon = option.mode === "act" ? Zap : Eye;

  return (
    <button
      type="button"
      role={multiSelect ? "checkbox" : "radio"}
      aria-checked={selected}
      disabled={disabled}
      onClick={onToggle}
      onMouseEnter={onFocus}
      onFocus={onFocus}
      className={cn(
        "group flex w-full items-start gap-3.5 rounded-xl border bg-card px-4 py-3.5 text-left transition-all outline-none",
        "hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-60",
        selected && "border-foreground/70 shadow-[0_0_0_1px_var(--foreground)]",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center border text-[11px] font-medium text-muted-foreground transition-colors",
          multiSelect ? "rounded-md" : "rounded-full",
          selected && "border-foreground bg-foreground text-background",
        )}
      >
        {selected ? <Check className="size-3" strokeWidth={3} /> : index + 1}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-snug">{option.label}</span>
        {option.description && (
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {option.description}
          </span>
        )}
        {option.mode && (
          <span className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ModeIcon
              className={cn("size-3.5", option.mode === "act" && "text-brand")}
            />
            {option.mode === "act" ? "Klaus acts" : "Klaus watches"}
            {uses.length > 0 && <span>· {uses.join(", ")}</span>}
          </span>
        )}
      </span>
    </button>
  );
}
