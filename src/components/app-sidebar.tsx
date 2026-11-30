import { Link } from "@tanstack/react-router";
import {
  Box,
  Cpu,
  FileText,
  Plus,
  Warehouse,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { KlausMark } from "@/components/klaus-mark";
import { useConversations } from "@/lib/spaces";

const nav = [
  { to: "/spaces", label: "Spaces", icon: Warehouse },
  { to: "/devices", label: "Devices", icon: Cpu },
] as const;

export function AppSidebar() {
  const { data: recents = [] } = useConversations(8);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex-row items-center gap-1">
        <SidebarTrigger />
        <Link
          to="/"
          className="flex items-center gap-1.5 font-heading text-xl font-medium tracking-tight group-data-[collapsible=icon]:hidden"
        >
          <KlausMark className="size-5" />
          Klaus
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="New" render={<Link to="/" />}>
                <Plus />
                <span>New</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            {nav.map((item) => (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton
                  tooltip={item.label}
                  render={
                    <Link to={item.to} activeProps={{ "data-active": "" }} />
                  }
                >
                  <item.icon />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Interview</SidebarGroupLabel>
          <SidebarMenu>
            {interviewLinks.map((link) => (
              <SidebarMenuItem key={link.to}>
                <SidebarMenuButton
                  tooltip={link.label}
                  render={
                    <Link to={link.to} activeProps={{ "data-active": "" }} />
                  }
                >
                  <FileText />
                  <span>{link.label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Device Simulation"
                render={
                  <Link to="/simulation" activeProps={{ "data-active": "" }} />
                }
              >
                <Box />
                <span>Device Simulation</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>

        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Recents</SidebarGroupLabel>
          <SidebarMenu>
            {recents.map((conversation) => (
              <SidebarMenuItem key={conversation.id}>
                <SidebarMenuButton
                  render={
                    <Link
                      to="/spaces/$spaceId/chat/$chatId"
                      params={{
                        spaceId: conversation.spaceId,
                        chatId: conversation.id,
                      }}
                      activeProps={{ "data-active": "" }}
                    />
                  }
                >
                  <span>{conversation.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
            <SidebarMenuItem>
              <SidebarMenuButton
                className="text-muted-foreground"
                render={<Link to="/spaces" />}
              >
                <span>View all</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t">
        <AccountCard />
      </SidebarFooter>
    </Sidebar>
  );
}

const interviewLinks = [
  { label: "Model capability", to: "/interview/capability" },
  { label: "Product proposal", to: "/interview/proposal" },
] as const;

function AccountCard() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          render={<div />}
          className="cursor-default"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-medium text-white">
            E
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate">Ender Wiggin</span>
            <span className="truncate text-xs text-muted-foreground">
              Ultra plan
            </span>
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
