import type { ReactNode } from "react";

export function InterviewPage({ children }: { children: ReactNode }) {
  return (
    <div className="w-full px-4 py-8 md:px-8 md:py-12">
      <article className="mx-auto max-w-180 font-heading text-[17px] leading-[26px] [&_a]:underline [&_a]:underline-offset-3 [&_h1]:mb-6 [&_h1]:font-sans [&_h1]:text-4xl [&_h1]:leading-tight [&_h1]:font-bold [&_h1]:tracking-tight [&_h2]:mt-12 [&_h2]:mb-6 [&_h2]:font-sans [&_h2]:text-[28px] [&_h2]:leading-[1.2] [&_h2]:font-bold [&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:font-sans [&_h3]:text-[22px] [&_h3]:leading-[1.25] [&_h3]:font-bold [&_li+li]:mt-2 [&_ol]:mb-5 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-5 [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </article>
    </div>
  );
}

export function Status({ children }: { children: string }) {
  return (
    <p className="-mt-3 font-sans text-[13px] leading-5 text-muted-foreground">
      {children}
    </p>
  );
}

export function ImagePlaceholder({ label }: { label: string }) {
  return (
    <div className="mb-5 flex aspect-video items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted px-6 text-center font-sans text-sm text-muted-foreground">
      Placeholder image: {label}
    </div>
  );
}

export function ExampleCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <aside className="mb-5 rounded-lg border border-brand/25 bg-brand/[0.06] px-5 pt-4 pb-0.5 text-[15px] leading-6 [&>section]:border-t [&>section]:border-brand/20 [&>section]:pt-4">
      <p className="mb-3! font-sans text-xs font-semibold tracking-wide text-brand uppercase">
        {title}
      </p>
      {children}
    </aside>
  );
}

export function Example({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <p className="mb-2! font-sans text-sm font-semibold">
        Example {number}: {title}
      </p>
      {children}
    </section>
  );
}
