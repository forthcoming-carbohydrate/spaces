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
        {/* The app has no dark mode, so toasts mustn't follow the OS theme. */}
        <Toaster theme="light" />
      </TooltipProvider>
    ),
  },
);
