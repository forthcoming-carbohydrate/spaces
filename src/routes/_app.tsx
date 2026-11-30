import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { AutoWatch } from "@/components/auto-watch";
import { SimulationHost } from "@/components/simulation";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { api } from "@/lib/api";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ location }) => {
    const res = await api.auth.session.$get();
    if (!res.ok) {
      redirect({
        to: "/login",
        search: { redirect: location.href },
        throw: true,
      });
    }
  },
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
      <AutoWatch />
    </SidebarProvider>
  );
}
