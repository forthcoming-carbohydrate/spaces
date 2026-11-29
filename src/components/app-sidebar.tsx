import { Link, useNavigate } from "@tanstack/react-router";
import {
  ChevronDown,
  LogOut,
  Moon,
  Plus,
  Search,
  Cpu,
  Sun,
  Warehouse,
} from "lucide-react";
import { useState } from "react";
import { SearchDialog } from "@/components/search-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  const [searchOpen, setSearchOpen] = useState(false);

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
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Search"
                onClick={() => setSearchOpen(true)}
              >
                <Search />
                <span>Search</span>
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

      <SidebarFooter className="border-t">
        <AccountMenu />
      </SidebarFooter>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </Sidebar>
  );
}

function AccountMenu() {
  const navigate = useNavigate();
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains("dark"),
  );

  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    setDark(next);
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-medium text-white">
              O
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate">Operator</span>
              <span className="truncate text-xs text-muted-foreground">
                Ultra plan
              </span>
            </span>
            <ChevronDown className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top">
            <DropdownMenuLabel>operator@example.com</DropdownMenuLabel>
            <DropdownMenuItem onClick={toggleTheme}>
              {dark ? <Sun /> : <Moon />}
              {dark ? "Light mode" : "Dark mode"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void navigate({ to: "/login" })}>
              <LogOut />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
