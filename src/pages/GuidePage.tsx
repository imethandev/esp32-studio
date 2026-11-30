import { useMemo, useState, type ReactNode } from "react";
import { ChatLayout } from "@/components/chat/ChatLayout";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatToggle } from "@/components/chat/ChatToggle";
import { usePageChat } from "@/components/chat/usePageChat";
import { CodeTab } from "@/components/CodeTab";
import { Header } from "@/components/Header";
import { SectionTitle } from "@/components/SectionTitle";
import { PartsTab } from "@/components/PartsTab";
import { PinsTab } from "@/components/PinsTab";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { StepsTab } from "@/components/StepsTab";
import { WiringTab } from "@/components/wiring/WiringTab";
import { SIZES, isSizeKey, type SizeKey } from "@/data/board";
import { buildItems } from "@/data/circuit";
import type { BoardSize } from "@/data/types";
import { createStore, useStore } from "@/lib/store";

const TABS = [
  { id: "wiring", label: "Wiring" },
  { id: "parts", label: "Parts" },
  { id: "pins", label: "ESP32 pins" },
  { id: "steps", label: "Build steps" },
  { id: "code", label: "Test code" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** The breadboard size picked in the guide, remembered across visits. */
const guideSize = createStore<SizeKey>("esp32-bb-size", "half", isSizeKey);

/** The hand-made ESP32 starter build: wiring map, parts, pins, steps and test sketch. */
export function GuidePage() {
  const [tab, setTab] = useState<TabId>("wiring");
  const sizeKey = useStore(guideSize);
  const size: BoardSize = SIZES[sizeKey];
  const items = useMemo(() => (size.rails ? buildItems(size.layout) : []), [size]);
  const { chat, send, retry, newChat } = usePageChat({ id: "guide", body: { mode: "guide", sizeKey } });

  const selectTab = (id: TabId) => {
    setTab(id);
    window.scrollTo(0, 0);
  };

  // Every panel stays mounted (force-mounted, hidden when inactive) so filters, zoom and pins
  // survive tab switches. Panels keep the guide's text size rather than the tabs' text-sm.
  const panel = (id: TabId, children: ReactNode) => (
    <TabsContent value={id} forceMount className="panel text-[length:inherit] data-[state=inactive]:hidden">
      {children}
    </TabsContent>
  );

  return (
    <ChatLayout
      chat={
        <ChatSidebar
          chat={chat}
          onSend={send}
          onRetry={retry}
          onNewChat={newChat}
          title="Build assistant"
          subtitle="Gemini, with your board layout"
          suggestions={["Which ESP32 pins does the OLED use?", "Why is the knob on GPIO 4?", "My OLED stays blank. What should I check?"]}
          footnote={<>Answers come from Google Gemini, which is given your {size.name.toLowerCase()} board layout. Check them against the table.</>}
        />
      }
    >
      <Tabs value={tab} onValueChange={(v) => selectTab(v as TabId)} className="guide contents">
        <Header eyebrow="Starter guide" actions={<ChatToggle />} tabs={TABS} />
        <main className="wrap">
          <SectionTitle as="h1">ESP32 breadboard build</SectionTitle>
          {panel("wiring", <WiringTab sizeKey={sizeKey} size={size} items={items} onSizeChange={guideSize.set} />)}
          {panel("parts", <PartsTab size={size} />)}
          {panel("pins", <PinsTab items={items} />)}
          {panel("steps", <StepsTab />)}
          {panel("code", <CodeTab />)}
        </main>
      </Tabs>
    </ChatLayout>
  );
}
