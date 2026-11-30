import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { SimulationHost } from "@/components/simulation";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  return (
    <SidebarProvider>
      <AppSidebar />
      {/* Leaves room for the simulator bar along the bottom on phones. */}
      <SidebarInset className="pb-11 md:pb-0">
        <header className="flex h-12 items-center px-3 md:hidden">
          <SidebarTrigger />
        </header>
        <Outlet />
      </SidebarInset>
      <SimulationHost />
    </SidebarProvider>
  );
}
