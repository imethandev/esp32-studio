import { useMemo, useState } from "react";
import { getToolName, isToolUIPart, type UIMessage } from "ai";
import { CircuitBoardIcon, FileCode2Icon, PlusIcon, SparklesIcon, TriangleAlertIcon } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";
import { BoardPanel } from "@/components/board/BoardPanel";
import { useBoardSelection } from "@/components/board/useBoardSelection";
import { ChatLayout } from "@/components/chat/ChatLayout";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatToggle } from "@/components/chat/ChatToggle";
import { usePageChat } from "@/components/chat/usePageChat";
import { Header } from "@/components/Header";
import { PartThumb } from "@/components/parts/PartThumb";
import { CodePanel, type CodeView } from "@/components/projects/CodePanel";
import { LayoutTable } from "@/components/projects/LayoutTable";
import { PartInProject, PartPicker, QtyStepper } from "@/components/projects/PartPicker";
import { ProjectNotes } from "@/components/projects/ProjectNotes";
import { ProjectSettings } from "@/components/projects/ProjectSettings";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useSidebar } from "@/components/ui/sidebar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { PROJECT_BOARDS, isWorkspace, workspaceGrid, workspaceLabel, type Workspace } from "@/data/board";
import { layoutItems, normalizeLayout, type AdapterWiring, type BoardLayout } from "@/data/layout";
import { partSummary, type LibraryPart } from "@/data/library";
import { CODE_TOOL, DESIGN_TOOL, type CodeInput, type ProjectContext } from "@/data/project";
import { useLibrary } from "@/lib/library";
import { addCodeVersions, breadboardOf, hasAdapter, isBoardPart, maxBoards, partsKey, setPartQty, shownLayout, updateProject, useProject, workspaceOf, type Project } from "@/lib/projects";

const DESIGN_PROMPT = "Design a breadboard layout for the parts in this project.";
const CODE_PROMPT = "Write the ESP32 code for this layout.";

const TABS = [
  { id: "board", label: "Board" },
  { id: "parts", label: "Parts" },
  { id: "notes", label: "Notes" },
  { id: "settings", label: "Settings" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const isTab = (v: string | null): v is TabId => TABS.some((t) => t.id === v);

// Panels stay mounted (force-mounted, hidden when inactive) so board zoom and unsaved notes survive
// tab switches. They keep the page's text size rather than the tabs' text-sm.
const PANEL = "text-[length:inherit] data-[state=inactive]:hidden";

export function ProjectPage() {
  const { id } = useParams();
  const project = useProject(id);
  if (!project) {
    return (
      <main className="wrap flex flex-col items-start gap-3 py-12">
        <h1 className="font-heading text-2xl font-semibold">Project not found</h1>
        <p className="text-muted-foreground">It may have been deleted.</p>
        <Button asChild><Link to="/">Back to projects</Link></Button>
      </main>
    );
  }
  // Keyed so each project gets its own chat, selection and zoom.
  return <ProjectWorkspace key={project.id} project={project} />;
}

/**
 * The newest layout the designer saved successfully in this reply, with the board it was checked
 * against. Replies from before the tool said which board fall back to the project's board now.
 */
function designFrom(message: UIMessage, now: Workspace | null): { layout: BoardLayout; board: Workspace } | null {
  for (const part of [...message.parts].reverse()) {
    if (!isToolUIPart(part) || getToolName(part) !== DESIGN_TOOL || part.state !== "output-available") continue;
    const output = part.output as { ok?: boolean; board?: unknown };
    if (!output?.ok) continue;
    const board = isWorkspace(output.board) ? output.board : now;
    if (!board) return null;
    const input = part.input as BoardLayout;
    const { cols, boards } = workspaceGrid(board);
    return { layout: normalizeLayout({ ...input, notes: input.notes ?? [] }, cols, boards), board };
  }
  return null;
}

// Models sometimes wrap the sketch in a Markdown fence; the code panel shows plain code.
const unfence = (code: string) => code.replace(/^\s*```[\w+-]*\n([\s\S]*?)\n?```\s*$/, "$1");

/** Every sketch the designer saved in this reply, in order. Each becomes a new version. */
function codeFrom(message: UIMessage) {
  return message.parts.flatMap((part) => {
    if (!isToolUIPart(part) || getToolName(part) !== CODE_TOOL || part.state !== "output-available" || !(part.output as { ok?: boolean })?.ok) return [];
    const { code, summary } = part.input as CodeInput;
    return [{ code: unfence(code), summary, toolCallId: part.toolCallId }];
  });
}

function projectContext(project: Project, byId: Map<string, LibraryPart>): ProjectContext {
  return {
    name: project.name,
    description: project.description,
    board: workspaceOf(project),
    adapterWiring: project.adapterWiring ?? "terminal",
    parts: project.parts.flatMap(({ partId, qty }) => {
      const lp = byId.get(partId);
      return lp && !lp.board ? [{ id: lp.id, name: lp.name, category: lp.category, pins: lp.pins, footprint: lp.footprint, notes: lp.notes, overhang: lp.overhang, upright: lp.upright, femalePlug: lp.femalePlug, powerModule: lp.powerModule, pinCopies: lp.pinCopies, body: lp.body, adapter: lp.adapter, headerSide: lp.headerSide, qty }] : [];
    }),
    layout: shownLayout(project),
    code: project.code?.length ? { version: project.code.length, text: project.code[project.code.length - 1].code } : null,
  };
}

function ProjectWorkspace({ project }: { project: Project }) {
  const { byId } = useLibrary();
  const [codeView, setCodeView] = useState<CodeView>({ open: false, version: null, mode: "code" });
  const { chat, send, retry, newChat } = usePageChat({
    id: project.id,
    body: { mode: "project", project: projectContext(project, byId) },
    messages: project.messages,
    onFinish: ({ message, messages }) => {
      updateProject(project.id, (p) => {
        const design = designFrom(message, workspaceOf(p));
        return { messages, ...(design ? { layout: design.layout, layoutParts: partsKey(p.parts), layoutBoard: design.board } : {}) };
      });
      addCodeVersions(project.id, codeFrom(message));
    },
    onClear: () => updateProject(project.id, () => ({ messages: [] })),
  });

  return (
    <ChatLayout
      chat={
        <ChatSidebar
          chat={chat}
          onSend={send}
          onRetry={retry}
          onNewChat={newChat}
          title="Layout designer"
          subtitle="Gemini, with this project’s parts"
          suggestions={[DESIGN_PROMPT, CODE_PROMPT, "Is anything missing from my parts list?"]}
          partActions={(part) => <PartInProject project={project} part={part} />}
          onOpenCode={(toolCallId) => {
            // The version that call saved; the latest one is followed as it changes.
            const versions = project.code ?? [];
            const v = versions.find((x) => x.toolCallId === toolCallId);
            setCodeView({ open: true, version: v && v !== versions[versions.length - 1] ? v.n : null, mode: "changes" });
          }}
          footnote={<>Gemini designs from the parts list and board size. Every layout is checked for pin, hole and power mistakes before it’s saved; check the wiring before powering up.</>}
        />
      }
    >
      <ProjectContent
        project={project}
        onDesign={() => send(shownLayout(project) ? "Redesign the layout for the current parts list." : DESIGN_PROMPT)}
        onWriteCode={() => send(CODE_PROMPT)}
        codeView={codeView}
        onCodeViewChange={setCodeView}
      />
    </ChatLayout>
  );
}

type ContentProps = {
  project: Project;
  onDesign: () => void;
  onWriteCode: () => void;
  codeView: CodeView;
  onCodeViewChange: (view: CodeView) => void;
};

function ProjectContent({ project, onDesign, onWriteCode, codeView, onCodeViewChange }: ContentProps) {
  const { byId } = useLibrary();
  const chatSidebar = useSidebar();
  const selection = useBoardSelection();
  const [pickerOpen, setPickerOpen] = useState(false);
  // The tab lives in the URL (?tab=parts) so a reload or a shared link opens the same one.
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab: TabId = isTab(requested) ? requested : "board";
  const selectTab = (id: TabId) => {
    setParams(id === "board" ? {} : { tab: id }, { replace: true });
    window.scrollTo(0, 0);
  };
  const board = workspaceOf(project);
  // The breadboard to draw; the terminal adapter on its own has none, only the parts around it.
  const size = board && board !== "adapter" ? PROJECT_BOARDS[board] : null;
  const grid = board ? workspaceGrid(board) : null;
  const layout = shownLayout(project);
  // A layout made on the other breadboard stays saved for when they swap back.
  const otherBoard = project.layout && !layout ? project.layoutBoard : null;

  const items = useMemo(
    () => (layout && grid ? layoutItems(layout, grid.cols, (id) => byId.get(id), grid.boards, project.adapterWiring) : []),
    [layout, grid, byId, project.adapterWiring],
  );
  const partCount = project.parts.reduce((n, p) => n + p.qty, 0);
  const hasParts = project.parts.some((p) => !isBoardPart(p.partId));
  const stale = layout !== null && project.layoutParts !== partsKey(project.parts);

  const codeVersions = project.code?.length ?? 0;

  const openChat = () => (chatSidebar.isMobile ? chatSidebar.setOpenMobile(true) : chatSidebar.setOpen(true));
  const design = () => {
    openChat();
    onDesign();
  };
  const writeCode = () => {
    onCodeViewChange({ ...codeView, open: false });
    openChat();
    onWriteCode();
  };

  return (
    <>
      <Tabs value={tab} onValueChange={(v) => isTab(v) && selectTab(v)} className="contents">
        <Header
          eyebrow={
            <Breadcrumb>
              <BreadcrumbList className="flex-nowrap">
                <BreadcrumbItem>
                  <BreadcrumbLink asChild><Link to="/">Projects</Link></BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate">{project.name}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          }
          title={project.name}
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => onCodeViewChange({ open: true, version: null, mode: "code" })}>
                <FileCode2Icon />Code{codeVersions > 0 && <span className="text-muted-foreground">v{codeVersions}</span>}
              </Button>
              <ChatToggle />
            </>
          }
          tabs={TABS}
          titleInEyebrow
        />
        <main className="wrap py-4">
          <TabsContent value="board" forceMount className={`panel ${PANEL}`}>
            <div className="wiring">
              {board && (size || items.length) ? (
                <BoardPanel
                  key={board}
                  size={size}
                  items={items}
                  selection={selection}
                  hint={items.length ? undefined : "A fresh board. Add parts, then let the chat lay them out."}
                />
              ) : board ? (
                <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                  <CircuitBoardIcon className="size-8" />
                  <p className="max-w-64">No breadboard: your parts wire straight to the terminal adapter. Let the chat lay them out.</p>
                </div>
              ) : (
                <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                  <CircuitBoardIcon className="size-8" />
                  <p className="max-w-64">No breadboard yet. Add a half or full breadboard from the parts list to build on, or an ESP32 terminal adapter to wire parts straight to it.</p>
                  <Button size="sm" onClick={() => setPickerOpen(true)}><PlusIcon />Add a breadboard</Button>
                </div>
              )}

              <div className="wiring-main flex flex-col gap-4">
                {project.description && <p className="max-w-prose text-muted-foreground">{project.description}</p>}

                <Card>
                  <CardHeader>
                    <CardTitle>Layout</CardTitle>
                    <CardDescription>
                      {layout ? `${layout.placements.length} parts, ${layout.wires.length} wires` : "Not designed yet"}
                    </CardDescription>
                    <CardAction className="flex items-center gap-2">
                      {project.layout && (
                        <Button variant="ghost" size="sm" onClick={() => { selection.reset(); updateProject(project.id, () => ({ layout: null, layoutParts: null, layoutBoard: null })); }}>
                          Clear
                        </Button>
                      )}
                      <Button size="sm" variant={layout && !stale ? "outline" : "default"} disabled={!board || !hasParts} onClick={design}>
                        <SparklesIcon />{layout ? "Redesign" : "Design with AI"}
                      </Button>
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {hasAdapter(project.parts) && <AdapterOptions project={project} onBreadboardChange={selection.reset} />}
                    {!layout && (
                      <div className="flex items-start gap-3 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                        <CircuitBoardIcon className="mt-0.5 size-5 shrink-0" />
                        {!board
                          ? "Add a breadboard first, or an ESP32 terminal adapter. It’s what the designer lays your parts out on."
                          : hasParts
                            ? "Ask the layout designer to place your parts and wires. It explains its choices in the chat, and you can ask for changes."
                            : (
                            <span>
                              Add parts first in the{" "}
                              <button type="button" className="cursor-pointer font-medium text-primary underline-offset-2 hover:underline" onClick={() => selectTab("parts")}>
                                Parts tab
                              </button>
                              . The designer only uses what’s in this project.
                            </span>
                          )}
                      </div>
                    )}
                    {otherBoard && (
                      <div className="flex items-center gap-2 rounded-lg bg-[var(--warn-bg)] px-3 py-2 text-sm text-[var(--warn)]">
                        <TriangleAlertIcon className="size-4 shrink-0" />
                        {savedElsewhere(otherBoard, board, project)}
                      </div>
                    )}
                    {stale && (
                      <div className="flex items-center gap-2 rounded-lg bg-[var(--warn-bg)] px-3 py-2 text-sm text-[var(--warn)]">
                        <TriangleAlertIcon className="size-4 shrink-0" />The parts list changed since this layout was designed.
                      </div>
                    )}
                    {layout?.notes.length ? (
                      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                        {layout.notes.map((n) => <li key={n}>{n}</li>)}
                      </ul>
                    ) : null}
                    {layout && <LayoutTable items={items} selection={selection} />}
                    {layout && (
                      <div className="flex flex-wrap gap-1.5">
                        {[...new Set(layout.placements.map((p) => p.partId))].map((id) => (
                          <Badge key={id} variant="secondary">{byId.get(id)?.name ?? id}</Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
          <TabsContent value="parts" forceMount className={`mx-auto max-w-3xl ${PANEL}`}>
            <Card>
              <CardHeader>
                <CardTitle>Parts in this project</CardTitle>
                <CardDescription>{partCount ? `${partCount} part${partCount === 1 ? "" : "s"} from the ` : "Pick them from the "}<Link to="/parts" className="underline">parts library</Link></CardDescription>
                <CardAction><Button size="sm" onClick={() => setPickerOpen(true)}><PlusIcon />Add parts</Button></CardAction>
              </CardHeader>
              <CardContent>
                {project.parts.length ? (
                  <ul className="divide-y">
                    {project.parts.map(({ partId, qty }) => {
                      const part = byId.get(partId);
                      return (
                        <li key={partId} className="flex items-center gap-3 py-2">
                          <PartThumb part={part} size={40} />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium">{part?.name ?? `Unknown part (${partId})`}</div>
                            {part && <div className="text-xs text-muted-foreground">{partSummary(part)}</div>}
                          </div>
                          <QtyStepper value={qty} max={part?.board ? maxBoards(partId) : undefined} onChange={(v) => setPartQty(project.id, partId, v)} label={part?.name ?? partId} />
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No parts yet. Start with a breadboard and your microcontroller, then add what connects to them.</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="notes" forceMount className={`mx-auto max-w-3xl ${PANEL}`}>
            <ProjectNotes project={project} />
          </TabsContent>
          <TabsContent value="settings" forceMount className={`mx-auto max-w-3xl ${PANEL}`}>
            <ProjectSettings project={project} />
          </TabsContent>
        </main>
      </Tabs>

      {codeView.open && <CodePanel project={project} view={codeView} onViewChange={onCodeViewChange} onAsk={writeCode} />}
      <PartPicker project={project} open={pickerOpen} onOpenChange={setPickerOpen} />
    </>
  );
}

const ADAPTER_WIRING: { value: AdapterWiring; label: string; note: string }[] = [
  { value: "terminal", label: "Screw terminals", note: "Stripped wire or a jumper's pin, clamped on the edge" },
  { value: "socket", label: "Spare sockets", note: "Jumpers' male ends, in the header beside the ESP32" },
];

/**
 * How the project uses the ESP32-S3 terminal adapter. The breadboard switch turns the breadboard off
 * (every part wires straight to the adapter); it can only be on when the parts list has one. The
 * wiring choice says where each pin's first wire goes, the terminal or the spare socket; a second
 * wire on the same pin uses the other.
 */
function AdapterOptions({ project, onBreadboardChange }: { project: Project; onBreadboardChange: () => void }) {
  const breadboard = breadboardOf(project.parts);
  const wiring = project.adapterWiring ?? "terminal";
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
      <div
        className="flex items-center gap-2"
        title={breadboard ? "Off: wire every part straight to the terminal adapter with jumpers" : "Add a breadboard from the parts list to use one"}
      >
        <Switch
          id="breadboard-switch"
          size="sm"
          checked={!!breadboard && !project.noBreadboard}
          disabled={!breadboard}
          onCheckedChange={(checked) => {
            onBreadboardChange();
            updateProject(project.id, () => ({ noBreadboard: !checked }));
          }}
        />
        <Label htmlFor="breadboard-switch" className="font-normal text-muted-foreground">Breadboard</Label>
      </div>
      <div className="flex items-center gap-2">
        <Label htmlFor="adapter-wiring" className="font-normal text-muted-foreground">Wire into the adapter’s</Label>
        <Select value={wiring} onValueChange={(v) => updateProject(project.id, () => ({ adapterWiring: v as AdapterWiring }))}>
          <SelectTrigger id="adapter-wiring" size="sm" className="h-7 gap-1">
            <SelectValue>{ADAPTER_WIRING.find((o) => o.value === wiring)?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent position="popper" align="start" className="w-72">
            {ADAPTER_WIRING.map((o) => (
              <SelectItem key={o.value} value={o.value} className="items-start py-2">
                <div className="flex flex-col gap-0.5">
                  <span>{o.label}</span>
                  <span className="text-xs text-muted-foreground">{o.note}</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

/** Why the saved layout isn't shown: it was made on another board, or with the breadboard on or off. */
function savedElsewhere(savedOn: Workspace, now: Workspace | null, project: Project) {
  const intro = `The saved layout is for the ${workspaceLabel(savedOn)}.`;
  if (now === "adapter" && savedOn !== "adapter" && breadboardOf(project.parts)) return `${intro} Turn the breadboard back on to see it, or redesign without it.`;
  if (savedOn === "adapter" && now && now !== "adapter" && hasAdapter(project.parts)) return `${intro} Turn the breadboard off to see it, or redesign for this one.`;
  return `${intro} ${now ? "Swap back to see it, or redesign for this one." : "Add it back to see the layout."}`;
}
