import { MessageCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

/** Opens and closes the chat sidebar. Ctrl/⌘+B does the same (built into the shadcn sidebar). */
export function ChatToggle() {
  const { toggleSidebar, open, openMobile, isMobile } = useSidebar();
  return (
    <Button variant="outline" size="sm" onClick={toggleSidebar} aria-expanded={isMobile ? openMobile : open} title="Chat (Ctrl/⌘ + B)">
      <MessageCircleIcon />
      Chat
    </Button>
  );
}
