import { cn } from "cn";

// Product mark: a radial burst, rendered in the brand color.
export function SpacesMark({ className }: { className?: string }) {
  const rays = 12;
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("size-6 text-brand", className)}
    >
      {Array.from({ length: rays }, (_, i) => (
        <line
          key={i}
          x1="12"
          y1="12"
          x2="12"
          y2={i % 2 === 0 ? 1.5 : 3.5}
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          transform={`rotate(${(360 / rays) * i} 12 12)`}
        />
      ))}
    </svg>
  );
}
