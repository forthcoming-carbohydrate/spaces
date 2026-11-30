import { cn } from "cn";
import { Fragment, useRef } from "react";
import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from "react";
import {
  ACCESS_CODE_GROUP,
  ACCESS_CODE_LENGTH,
  accessCodeChars,
} from "@/lib/auth-schema";

type AccessCodeInputProps = {
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  labelledBy: string;
  describedBy?: string;
};

const slots = Array.from({ length: ACCESS_CODE_LENGTH }, (_, i) => i);

export function AccessCodeInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  labelledBy,
  describedBy,
}: AccessCodeInputProps) {
  const boxes = useRef<Array<HTMLInputElement | null>>([]);

  function focusBox(index: number) {
    const box = boxes.current[Math.max(0, Math.min(index, slots.length - 1))];
    box?.focus();
    box?.select();
  }

  function update(next: string, focusIndex: number) {
    const code = next.slice(0, ACCESS_CODE_LENGTH);
    onChange(code);
    if (code.length === ACCESS_CODE_LENGTH) {
      boxes.current[focusIndex]?.blur();
      onComplete(code);
    } else {
      focusBox(focusIndex);
    }
  }

  // Characters typed, pasted or autofilled into box `index` overwrite from
  // there on. Boxes after the first empty one can't hold a character, so
  // input always lands at the end of what's filled.
  function insert(index: number, text: string) {
    const chars = accessCodeChars(text);
    if (!chars) {
      return;
    }
    const start = Math.min(index, value.length);
    const next =
      value.slice(0, start) + chars + value.slice(start + chars.length);
    update(next, start + chars.length);
  }

  function handleChange(index: number, event: ChangeEvent<HTMLInputElement>) {
    const typed = event.target.value;
    // Android keyboards often report every key as "Unidentified", so their
    // Backspace never reaches handleKeyDown and only empties the box here.
    if (!typed) {
      onChange(value.slice(0, index) + value.slice(index + 1));
      return;
    }
    const current = (value[index] ?? "").toUpperCase();
    // Focus selects the box's character so typing replaces it, but a click
    // can move the caret beside it instead; drop the old character then.
    const replaced =
      current && typed.length === 2 && typed.includes(current)
        ? typed.replace(current, "")
        : typed;
    insert(index, replaced);
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const chars = accessCodeChars(event.clipboardData.getData("text"));
    insert(chars.length >= ACCESS_CODE_LENGTH ? 0 : index, chars);
  }

  function handleKeyDown(
    index: number,
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    switch (event.key) {
      case "Backspace": {
        event.preventDefault();
        const target = value[index] ? index : index - 1;
        if (target >= 0) {
          onChange(value.slice(0, target) + value.slice(target + 1));
          focusBox(target);
        }
        return;
      }
      case "Delete": {
        event.preventDefault();
        onChange(value.slice(0, index) + value.slice(index + 1));
        return;
      }
      case "ArrowLeft": {
        event.preventDefault();
        focusBox(index - 1);
        return;
      }
      case "ArrowRight": {
        event.preventDefault();
        focusBox(Math.min(index + 1, value.length));
        return;
      }
      case "Home": {
        event.preventDefault();
        focusBox(0);
        return;
      }
      case "End": {
        event.preventDefault();
        focusBox(value.length);
        return;
      }
      default: {
        // Retyping the character already in a box changes nothing, so no
        // change event fires to move focus on.
        if (
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey &&
          event.key.toLowerCase() === value[index]
        ) {
          event.preventDefault();
          update(value, index + 1);
        }
      }
    }
  }

  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="flex items-center justify-center gap-2"
    >
      {slots.map((index) => (
        <Fragment key={index}>
          {index === ACCESS_CODE_GROUP && (
            <span
              aria-hidden
              className="w-3 text-center text-xl text-muted-foreground"
            >
              –
            </span>
          )}
          <input
            ref={(box) => {
              boxes.current[index] = box;
            }}
            value={(value[index] ?? "").toUpperCase()}
            onChange={(event) => handleChange(index, event)}
            onPaste={(event) => handlePaste(index, event)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onFocus={(event) => event.target.select()}
            // Clicking past the filled boxes jumps back to the next empty one.
            onMouseDown={(event) => {
              if (index > value.length) {
                event.preventDefault();
                focusBox(value.length);
              }
            }}
            autoFocus={index === 0}
            disabled={disabled}
            aria-label={`Character ${index + 1} of ${ACCESS_CODE_LENGTH}`}
            aria-invalid={invalid}
            autoComplete={index === 0 ? "one-time-code" : "off"}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            className={cn(
              "size-12 rounded-xl border bg-card text-center font-heading text-2xl caret-transparent shadow-[0_1px_2px_oklch(0_0_0/4%),0_4px_16px_oklch(0_0_0/4%)] outline-none transition-colors focus:border-ring focus:ring-3 focus:ring-ring/20 disabled:opacity-60",
              invalid &&
                "border-destructive/60 focus:border-destructive focus:ring-destructive/20",
            )}
          />
        </Fragment>
      ))}
    </div>
  );
}
