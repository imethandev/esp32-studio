import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { AppSidebar } from "@/components/nav/AppSidebar";
import { NavSidebarBridge } from "@/components/nav/NavSidebar";
import { NewProjectDialog } from "@/components/projects/NewProjectDialog";
import { SidebarProvider } from "@/components/ui/sidebar";
import { startFolderSync } from "@/lib/folderSync";
import { DashboardPage } from "@/pages/DashboardPage";
import { GuidePage } from "@/pages/GuidePage";
import { PartsPage } from "@/pages/PartsPage";
import { ProjectPage } from "@/pages/ProjectPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { StoragePage } from "@/pages/StoragePage";

/**
 * App shell: navigation on the left, the routed page beside it. Pages that chat (the guide and
 * projects) add their own chat sidebar on the right, so Ctrl/⌘+B stays with the chat.
 */
export default function App() {
  // Keep projects in the studio-data/ folder too, so clearing the browser loses nothing.
  useEffect(() => startFolderSync(), []);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const { pathname } = useLocation();

  // Block body: newer browsers return a Promise from scrollTo, which React would treat as a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <SidebarProvider keyboardShortcut={null} resizable={{ storageKey: "breadboard-studio/nav-width", min: 200, max: 400 }}>
      <AppSidebar onNewProject={() => setNewProjectOpen(true)} />
      <div className="min-w-0 flex-1">
        <NavSidebarBridge>
          <Routes>
            <Route path="/" element={<DashboardPage onNewProject={() => setNewProjectOpen(true)} />} />
            <Route path="/parts" element={<PartsPage />} />
            <Route path="/projects/:id" element={<ProjectPage />} />
            <Route path="/guide" element={<GuidePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/storage" element={<StoragePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </NavSidebarBridge>
      </div>
      <NewProjectDialog open={newProjectOpen} onOpenChange={setNewProjectOpen} />
    </SidebarProvider>
  );
}
