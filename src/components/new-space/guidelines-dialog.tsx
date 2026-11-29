import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

export function GuidelinesDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, error } = useQuery({
    queryKey: ["guidelines", "spaces"],
    queryFn: async () => {
      const res = await api.guidelines.spaces.$get();
      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
      }
      return res.text();
    },
    enabled: open,
    staleTime: Infinity,
  });
  const [title, ...body] = (data ?? "").split("\n");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">
            {title?.replace(/^#\s*/, "") || "Klaus Space Guidelines"}
          </DialogTitle>
        </DialogHeader>
        {error ? (
          <p className="text-sm text-destructive">
            Couldn&apos;t load the guidelines: {error.message}
          </p>
        ) : data ? (
          <Markdown text={body.join("\n")} />
        ) : (
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function inline(text: string): Array<ReactNode> {
  return text
    .split(/\*\*(.+?)\*\*/g)
    .map((part, i) =>
      i % 2 === 1 ? <strong key={part}>{part}</strong> : part,
    );
}

// Just enough Markdown for the guidelines file: ## headings, paragraphs and
// "- " lists whose items wrap onto indented lines.
function Markdown({ text }: { text: string }) {
  const blocks = text.trim().split(/\n\s*\n/);
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {blocks.map((block) => {
        const joined = block.replaceAll(/\n\s+/g, " ");
        if (block.startsWith("## ")) {
          return (
            <h3 key={block} className="pt-3 font-heading text-lg">
              {block.slice(3)}
            </h3>
          );
        }
        if (block.startsWith("- ")) {
          return (
            <ul key={block} className="list-disc space-y-1.5 pl-5">
              {joined.split("\n").map((item) => (
                <li key={item}>{inline(item.replace(/^- /, ""))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={block} className="text-muted-foreground">
            {inline(block.replaceAll("\n", " "))}
          </p>
        );
      })}
    </div>
  );
}
