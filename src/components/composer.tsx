import {
  ArrowUp,
  Check,
  ChevronDown,
  Mic,
  Plus,
  AudioLines,
} from "lucide-react";
import { useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { useSpaces } from "@/lib/spaces";
import { Link } from "@tanstack/react-router";

type ComposerProps = {
  placeholder?: string;
  initialText?: string;
  onDraftChange?: (text: string) => void;
  onSubmit: (text: string) => Promise<void>;
  busy?: boolean;
  autoFocus?: boolean;
  space?: { value: string | undefined; onChange: (spaceId: string) => void };
};

export function Composer({
  placeholder,
  initialText,
  onDraftChange,
  onSubmit,
  autoFocus,
  busy,
  space,
}: ComposerProps) {
  const [text, setText] = useState(initialText ?? "");
  const trimmed = text.trim();

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!trimmed || busy) {
      return;
    }
    setText("");
    onSubmit(trimmed).catch(() => setText((current) => current || trimmed));
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div className="w-full">
      <form
        onSubmit={submit}
        className="rounded-2xl border bg-card px-4 pt-4 pb-3 shadow-[0_1px_2px_oklch(0_0_0/4%),0_4px_16px_oklch(0_0_0/4%)] transition-colors focus-within:border-ring/60"
      >
        <Textarea
          variant="ghost"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onDraftChange?.(e.target.value);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? "How can I help you today?"}
          autoFocus={autoFocus}
          aria-label="Message"
        />
        <div className="mt-2 flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Add files or devices"
          >
            <Plus />
          </Button>
          <div className="ml-auto flex items-center gap-1">
            {trimmed ? (
              <Button
                type="submit"
                size="icon"
                aria-label="Send"
                disabled={busy}
                className="animate-in duration-150 zoom-in-75 fade-in"
              >
                <ArrowUp />
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Dictate"
                >
                  <Mic />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Voice mode"
                >
                  <AudioLines />
                </Button>
              </>
            )}
          </div>
        </div>
      </form>
      <div className="mt-2 flex items-center px-2 text-sm">
        {space && <SpacePicker {...space} />}
        <span className="ml-auto">Haiku 5.5</span>
      </div>
    </div>
  );
}

function SpacePicker({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (spaceId: string) => void;
}) {
  const spaces = useSpaces().data ?? [];
  const selected = spaces.find((s) => s.id === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
        {selected ? selected.name : "Space"}
        <ChevronDown data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {spaces.map((s) => (
          <DropdownMenuItem key={s.id} onClick={() => onChange(s.id)}>
            {s.name}
            {s.id === value && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link to="/spaces/new" />}>
          <Plus />
          New space
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
