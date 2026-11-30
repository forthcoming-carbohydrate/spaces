import { Link } from "@tanstack/react-router";
import {
  Box,
  Cpu,
  FileText,
  MessageSquare,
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
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { KlausMark } from "@/components/klaus-mark";
import { useNewFindings } from "@/lib/seen-findings";
import { useConversations } from "@/lib/spaces";

const nav = [
  { to: "/spaces", label: "Spaces", icon: Warehouse },
  { to: "/devices", label: "Devices", icon: Cpu },
] as const;

export function AppSidebar() {
  const { data: recents = [] } = useConversations(8);
  const spacesWithFindings = [...useNewFindings().values()].filter(
    (count) => count > 0,
  ).length;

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
              <SidebarMenuButton tooltip="Chat" render={<Link to="/" />}>
                <MessageSquare />
                <span>Chat</span>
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
                {item.to === "/spaces" && spacesWithFindings > 0 && (
                  <SidebarMenuBadge className="top-1/2 -translate-y-1/2 rounded-full bg-brand text-white peer-hover/menu-button:text-white peer-data-active/menu-button:text-white peer-data-[size=default]/menu-button:top-1/2">
                    {spacesWithFindings}
                  </SidebarMenuBadge>
                )}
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
                      to="/chat/$chatId"
                      params={{ chatId: conversation.id }}
                      activeProps={{ "data-active": "" }}
                    />
                  }
                >
                  <span>{conversation.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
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
