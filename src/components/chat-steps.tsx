import {
  ChevronRight,
  FileText,
  FolderSearch,
  Search,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import type { Step } from "@/lib/spaces";

type ToolStep = Extract<Step, { type: "tool" }>;

function ToolIcon({ name }: { name: string }) {
  const className = "size-3.5 shrink-0 text-muted-foreground";
  switch (name) {
    case "read":
      return <FileText className={className} />;
    case "glob":
      return <FolderSearch className={className} />;
    case "grep":
      return <Search className={className} />;
    default:
      return <Wrench className={className} />;
  }
}

function groupLabel(tools: Array<ToolStep>) {
  const count = tools.length;
  if (tools.every((t) => t.name === "read")) {
    return count === 1 ? "Read 1 file" : `Read ${count} files`;
  }
  return count === 1 ? "Used 1 tool" : `Used ${count} tools`;
}

export function ChatSteps({ steps }: { steps: Array<Step> }) {
  const [open, setOpen] = useState(false);
  const tools = steps.filter((s): s is ToolStep => s.type === "tool");
  const failed = tools.some((t) => t.isError);

  return (
    <div className="mb-3 text-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
      >
        {groupLabel(tools)}
        {failed && <span className="text-destructive">· error</span>}
        <ChevronRight
          className={
            open
              ? "size-4 rotate-90 transition-transform"
              : "size-4 transition-transform"
          }
        />
      </button>
      {open && (
        <ol className="mt-2 space-y-1 border-l pl-3">
          {steps.map((step, i) =>
            step.type === "text" ? (
              <li
                key={i}
                className="py-1 whitespace-pre-wrap text-muted-foreground"
              >
                {step.text}
              </li>
            ) : (
              <li key={i}>
                <ToolRow step={step} />
              </li>
            ),
          )}
        </ol>
      )}
    </div>
  );
}

function ToolRow({ step }: { step: ToolStep }) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-accent/50"
      >
        <ToolIcon name={step.name} />
        <span
          className={step.isError ? "truncate text-destructive" : "truncate"}
        >
          {step.summary}
        </span>
        <ChevronRight
          className={
            open
              ? "ml-auto size-3.5 shrink-0 rotate-90 text-muted-foreground transition-transform"
              : "ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform"
          }
        />
      </button>
      {open && (
        <div className="mt-1 mb-2 space-y-2 pl-6">
          <ToolBlock label="Input" text={step.input} />
          <ToolBlock
            label={step.isError ? "Error" : "Output"}
            text={step.output}
          />
        </div>
      )}
    </div>
  );
}

function ToolBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <div className="mb-1 text-xs text-muted-foreground">{label}</div>
      <pre className="max-h-64 overflow-auto rounded-md bg-muted px-3 py-2 font-mono text-xs whitespace-pre-wrap">
        {text || "(empty)"}
      </pre>
    </div>
  );
}
