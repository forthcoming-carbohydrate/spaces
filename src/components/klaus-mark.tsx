import { cn } from "cn";

export function KlausMark({ className }: { className?: string }) {
  return (
    <img
      src="/klaus-logo-128.png"
      alt=""
      aria-hidden
      className={cn("size-6 object-contain", className)}
    />
  );
}
