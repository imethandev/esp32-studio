import { BookOpenIcon, CircuitBoardIcon, CpuIcon, FolderIcon, HardDriveIcon, KeyRoundIcon, LayoutGridIcon, PlusIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useProjects } from "@/lib/projects";

const PAGES = [
  { to: "/", label: "Dashboard", icon: LayoutGridIcon },
  { to: "/parts", label: "Parts library", icon: CpuIcon },
  { to: "/guide", label: "Get Started Guide", icon: BookOpenIcon },
  { to: "/settings", label: "API Key", icon: KeyRoundIcon },
  { to: "/storage", label: "Local Storage", icon: HardDriveIcon },
];

/** Left navigation: main pages, then recent projects. Collapses to icons on desktop. */
export function AppSidebar({ onNewProject }: { onNewProject: () => void }) {
  const { pathname } = useLocation();
  const { isMobile, setOpenMobile, state } = useSidebar();
  const projects = useProjects();
  const recent = [...projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8);
  const closeOnMobile = () => isMobile && setOpenMobile(false);
  const toggleLabel = isMobile ? "Close menu" : state === "expanded" ? "Collapse sidebar" : "Expand sidebar";

  return (
    <Sidebar collapsible="icon">
      {/* The toggle sits beside the logo, or under it when the sidebar is collapsed to icons. */}
      <SidebarHeader className="flex-row items-center gap-1 group-data-[collapsible=icon]:flex-col">
        <SidebarMenu className="min-w-0 flex-1">
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <NavLink to="/" onClick={closeOnMobile}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <CircuitBoardIcon className="size-4" />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-heading text-base font-semibold">Breadboard Studio</span>
                  <span className="truncate text-xs text-muted-foreground">ESP32 projects</span>
                </div>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarTrigger className="shrink-0" aria-label={toggleLabel} title={toggleLabel} />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarMenu>
            {PAGES.map(({ to, label, icon: Icon }) => (
              <SidebarMenuItem key={to}>
                <SidebarMenuButton asChild isActive={to === "/" ? pathname === "/" : pathname.startsWith(to)} tooltip={label}>
                  <NavLink to={to} end={to === "/"} onClick={closeOnMobile}>
                    <Icon />
                    <span>{label}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Projects</SidebarGroupLabel>
          <SidebarGroupAction title="New project" onClick={onNewProject}>
            <PlusIcon />
            <span className="sr-only">New project</span>
          </SidebarGroupAction>
          <SidebarMenu>
            {recent.map((p) => (
              <SidebarMenuItem key={p.id}>
                <SidebarMenuButton asChild isActive={pathname === `/projects/${p.id}`} tooltip={p.name}>
                  <NavLink to={`/projects/${p.id}`} onClick={closeOnMobile}>
                    <FolderIcon />
                    <span>{p.name}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
            {!recent.length && (
              <p className="px-2 py-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">No projects yet.</p>
            )}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
