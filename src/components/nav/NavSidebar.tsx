import { createContext, useContext, type ReactNode } from "react";
import { PanelLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

type NavSidebar = { toggle: () => void; open: boolean; isMobile: boolean };

const NavSidebarContext = createContext<NavSidebar | null>(null);

/**
 * Pages nest a second SidebarProvider for the chat, so useSidebar() inside a page means the chat.
 * This hands the left navigation's controls down past it.
 */
export function NavSidebarBridge({ children }: { children: ReactNode }) {
  const { toggleSidebar, open, openMobile, isMobile } = useSidebar();
  return (
    <NavSidebarContext.Provider value={{ toggle: toggleSidebar, open: isMobile ? openMobile : open, isMobile }}>
      {children}
    </NavSidebarContext.Provider>
  );
}

/**
 * Opens the navigation on phones, where it's a sheet with nothing on screen until opened. On larger
 * screens the toggle lives in the sidebar's own header instead.
 */
export function NavTrigger() {
  const nav = useContext(NavSidebarContext);
  if (!nav?.isMobile) return null;
  return (
    <Button variant="ghost" size="icon-sm" onClick={nav.toggle} aria-label="Open menu" aria-expanded={nav.open} title="Menu">
      <PanelLeftIcon />
    </Button>
  );
}
