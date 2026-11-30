import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Markdown } from "@/components/markdown";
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
          <Markdown text={body.join("\n")} className="prose-sm" />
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
