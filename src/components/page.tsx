import { cn } from "cn";
import type { ReactNode } from "react";

/** Standard content page: centered column with a serif title row. */
export function Page({
  title,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-4xl px-4 py-8 md:px-8 md:py-12",
        className,
      )}
    >
      <div className="mb-6 flex items-center gap-4">
        <h1 className="min-w-0 flex-1 truncate font-heading text-3xl tracking-tight">
          {title}
        </h1>
        {actions}
      </div>
      {children}
    </div>
  );
}
