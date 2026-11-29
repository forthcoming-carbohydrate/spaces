import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Cpu, Plus, Warehouse } from "lucide-react";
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

      <div className="p-2 group-data-[collapsible=icon]:hidden">
        <DemoInfoCard />
      </div>

      <SidebarFooter className="border-t">
        <AccountCard />
      </SidebarFooter>
    </Sidebar>
  );
}

const demoLinks = [
  { label: "Device browser", href: "/sim/" },
  {
    label: "Interview Question Responses",
    href: "https://github.com/forthcoming-carbohydrate/spaces/tree/main/interview-answers",
  },
];

function DemoInfoCard() {
  return (
    <div className="rounded-lg bg-neutral-900 p-3 text-neutral-100 ring-1 ring-white/10">
      <p className="mb-2 text-xs font-medium tracking-wide text-neutral-400 uppercase">
        Demo information
      </p>
      <ul className="flex flex-col gap-0.5">
        {demoLinks.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="-mx-1.5 flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-white/10"
            >
              <span className="truncate">{link.label}</span>
              <ArrowUpRight className="size-3.5 shrink-0 text-neutral-400" />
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
