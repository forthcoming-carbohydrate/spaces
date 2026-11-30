import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    component: () => (
      <TooltipProvider>
        <div className="min-h-svh bg-background text-foreground antialiased">
          <Outlet />
        </div>
        <Toaster />
      </TooltipProvider>
    ),
  },
);
