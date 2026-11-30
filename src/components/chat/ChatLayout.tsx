import type { CSSProperties, ReactNode } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";

/**
 * Page content with the chat sidebar on the right (shadcn sidebar-14 layout). It nests inside the
 * app's left navigation, so this provider owns Ctrl/⌘+B.
 */
export function ChatLayout({ children, chat }: { children: ReactNode; chat: ReactNode }) {
  return (
    <SidebarProvider
      defaultOpen={false}
      style={{ "--sidebar-width": "24rem" } as CSSProperties}
      resizable={{ storageKey: "breadboard-studio/chat-width", min: 320, max: 720 }}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {chat}
    </SidebarProvider>
  );
}
