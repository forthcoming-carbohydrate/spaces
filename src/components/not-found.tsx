import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24 text-center">
      <p className="font-heading text-2xl">Nothing here</p>
      <p className="text-muted-foreground">
        This space or chat doesn&apos;t exist anymore.
      </p>
      <Button variant="outline" render={<Link to="/spaces" />}>
        Back to spaces
      </Button>
    </div>
  );
}
