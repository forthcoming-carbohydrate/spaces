import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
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
import { recentConversations, useSpaces } from "@/lib/spaces";

const nav = [
  { to: "/spaces", label: "Spaces", icon: Warehouse },
  { to: "/devices", label: "Devices", icon: Cpu },
] as const;

export function AppSidebar() {
  const spaces = useSpaces();
  const recents = recentConversations(spaces);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex-row items-center gap-1">
        <SidebarTrigger />
        <Link
          to="/"
          className="font-heading text-xl font-medium tracking-tight group-data-[collapsible=icon]:hidden"
        >
          Spaces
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

        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Recents</SidebarGroupLabel>
          <SidebarMenu>
            {recents.map(({ space, conversation }) => (
              <SidebarMenuItem key={conversation.id}>
                <SidebarMenuButton
                  render={
                    <Link
                      to="/spaces/$spaceId/chat/$chatId"
                      params={{ spaceId: space.id, chatId: conversation.id }}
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

      <div className="px-2 pb-2 group-data-[collapsible=icon]:hidden">
        <DemoInfoCard />
      </div>

      <SidebarFooter className="border-t">
        <AccountCard />
      </SidebarFooter>
    </Sidebar>
  );
}

const demoLinks = [
  { label: "Device browser", href: "/sim/", icon: Box },
  {
    label: "Interview Question Responses",
    href: "https://github.com/forthcoming-carbohydrate/spaces/tree/main/interview-answers",
    icon: FileText,
  },
];

function DemoInfoCard() {
  return (
    <div className="rounded-xl bg-neutral-900 p-1 text-neutral-100 shadow-sm">
      <p className="flex h-8 items-center px-2 text-xs font-medium text-neutral-400">
        Demo information
      </p>
      <ul className="flex flex-col">
        {demoLinks.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="group/demo-link flex h-8 items-center gap-2.5 rounded-lg px-2 text-sm outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/30"
            >
              <link.icon className="size-4 shrink-0 text-neutral-400" />
              <span className="min-w-0 flex-1 truncate">{link.label}</span>
              <ArrowUpRight className="size-3.5 shrink-0 text-neutral-500 opacity-0 transition-opacity group-hover/demo-link:opacity-100" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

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
