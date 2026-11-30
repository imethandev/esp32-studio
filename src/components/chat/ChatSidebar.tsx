import { useEffect, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import type { UseChatHelpers } from "@ai-sdk/react";
import { getToolName, isToolUIPart, type UIMessage } from "ai";
import {
  ArrowUpIcon,
  CheckIcon,
  FileCode2Icon,
  KeyRoundIcon,
  Loader2Icon,
  MessageCircleIcon,
  RotateCcwIcon,
  SparklesIcon,
  SquareIcon,
  SquarePenIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { Link } from "react-router";
import Markdown, { defaultUrlTransform, type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { PartDialog } from "@/components/parts/PartDialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail, useSidebar } from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import type { LibraryPart } from "@/data/library";
import { MODELS, isModelId } from "@/ai/models";
import { modelLabel, updateAiSettings, useChatRoute } from "@/lib/aiSettings";
import { useLibrary } from "@/lib/library";
import { CODE_TOOL, DESIGN_TOOL, type CodeInput } from "@/data/project";
import { PART_URL, partMatcher, remarkPartLinks } from "./partLinks";
import { PowerCheck, type PowerOutput } from "./PowerCheck";

type Props = ComponentProps<typeof Sidebar> & {
  chat: UseChatHelpers<UIMessage>;
  /** Sends a message along with this page's context (board size, project parts…). */
  onSend: (text: string) => void;
  onRetry: () => void;
  onNewChat: () => void;
  title: string;
  subtitle: string;
  suggestions: string[];
  footnote: ReactNode;
  /** Footer of a part's details when it's opened from a link in an answer, e.g. adding it to the project. */
  partActions?: (part: LibraryPart) => ReactNode;
  /** Opens the code panel at the version a write_code call saved. */
  onOpenCode?: (toolCallId: string) => void;
};

type MarkdownSetup = { remarkPlugins: NonNullable<ComponentProps<typeof Markdown>["remarkPlugins"]>; components: Components };

// part: links come from remarkPartLinks; everything else gets the usual sanitizing.
const urlTransform = (url: string) => (url.startsWith(PART_URL) ? url : defaultUrlTransform(url));

/**
 * Right-hand chat panel, built on shadcn's sidebar-14 block ("a sidebar on the right").
 * The page owns the conversation (useChat) so it can also send messages from its own buttons.
 */
export function ChatSidebar({ chat, onSend, onRetry, onNewChat, title, subtitle, suggestions, footnote, partActions, onOpenCode, ...props }: Props) {
  const { isMobile, setOpen, setOpenMobile } = useSidebar();
  const { messages, status, error, stop } = chat;
  const [draft, setDraft] = useState("");
  const threadRef = useRef<HTMLDivElement>(null);
  const route = useChatRoute();
  const busy = status === "submitted" || status === "streaming";
  const { all, byId } = useLibrary();
  const [partView, setPartView] = useState({ id: "", open: false });
  const viewed = byId.get(partView.id);

  // Parts named in answers link to their details.
  const markdown = useMemo<MarkdownSetup>(
    () => ({
      remarkPlugins: [remarkGfm, remarkPartLinks(partMatcher(all))],
      components: {
        a: ({ href, children, node: _node, ...rest }) =>
          href?.startsWith(PART_URL) ? (
            <button
              type="button"
              onClick={() => setPartView({ id: href.slice(PART_URL.length), open: true })}
              className="cursor-pointer font-medium text-primary underline decoration-dotted underline-offset-2 hover:decoration-solid"
              title="Show part details"
            >
              {children}
            </button>
          ) : (
            <a {...rest} href={href} target="_blank" rel="noreferrer">{children}</a>
          ),
      },
    }),
    [all],
  );

  // Keep the newest message in view as it streams in.
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    onSend(t);
    setDraft("");
  };

  const close = () => (isMobile ? setOpenMobile(false) : setOpen(false));

  return (
    <>
      <Sidebar side="right" aria-label="Chat" {...props}>
        <SidebarHeader className="flex-row items-center gap-2 border-b px-3 py-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <MessageCircleIcon className="size-4" />
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <h2 className="font-heading text-base font-semibold">{title}</h2>
            <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onNewChat} disabled={!messages.length && !error} aria-label="New chat" title="New chat">
            <SquarePenIcon />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={close} aria-label="Close chat" title="Close chat">
            <XIcon />
          </Button>
        </SidebarHeader>

        <SidebarContent ref={threadRef} className="p-3">
          {messages.length === 0 ? (
            <EmptyState suggestions={suggestions} onPick={send} needsKey={route?.via === "none"} />
          ) : (
            <div className="mt-auto flex flex-col gap-3">
              {messages.map((m, i) => (
                <Bubble key={m.id} message={m} markdown={markdown} live={busy && i === messages.length - 1} onOpenCode={onOpenCode} onShowPart={(id) => setPartView({ id, open: true })} />
              ))}
              {(status === "submitted" || (status === "streaming" && !hasVisibleParts(messages[messages.length - 1]))) && <Thinking />}
              {error && <ErrorNote message={error.message} onRetry={onRetry} />}
            </div>
          )}
        </SidebarContent>

        <SidebarFooter className="border-t p-3">
          <Composer value={draft} busy={busy} model={route?.model} onChange={setDraft} onSend={() => send(draft)} onStop={() => void stop()} />
          <KeyStatus route={route} />
          <p className="px-1 text-xs text-muted-foreground">{footnote}</p>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <PartDialog
        part={viewed}
        open={partView.open}
        onOpenChange={(open) => setPartView((v) => ({ ...v, open }))}
        actions={viewed && partActions?.(viewed)}
      />
    </>
  );
}

function EmptyState({ suggestions, onPick, needsKey }: { suggestions: string[]; onPick: (text: string) => void; needsKey: boolean }) {
  if (needsKey) {
    return (
      <div className="m-auto flex w-full flex-col items-center gap-3 py-6 text-center">
        <KeyRoundIcon className="size-8 text-muted-foreground" />
        <div>
          <p className="font-medium">Add your Gemini key to chat</p>
          <p className="text-sm text-muted-foreground">
            The chat runs on your own Google Gemini API key. It stays in this browser and there’s a free tier.
          </p>
        </div>
        <Button asChild>
          <Link to="/settings">Open AI settings</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="m-auto flex w-full flex-col items-center gap-3 py-6 text-center">
      <MessageCircleIcon className="size-8 text-muted-foreground" />
      <div>
        <p className="font-medium">How can I help?</p>
        <p className="text-sm text-muted-foreground">Ask a question, or start with one of these.</p>
      </div>
      <div className="flex w-full flex-col gap-2">
        {suggestions.map((s) => (
          <Button key={s} variant="outline" className="h-auto justify-start py-2 text-left whitespace-normal" onClick={() => onPick(s)}>
            {s}
          </Button>
        ))}
      </div>
    </div>
  );
}

const isVisible = (p: UIMessage["parts"][number]) => ((p.type === "text" || p.type === "reasoning") && p.text) || isToolUIPart(p);
const hasVisibleParts = (m: UIMessage | undefined) => !!m && m.role === "assistant" && m.parts.some(isVisible);

/** live: this reply is still coming in. A saved reply that was cut off can't still be thinking or designing. */
type BubbleProps = { message: UIMessage; markdown: MarkdownSetup; live: boolean; onOpenCode?: (toolCallId: string) => void; onShowPart: (partId: string) => void };

function Bubble({ message, markdown, live, onOpenCode, onShowPart }: BubbleProps) {
  if (message.role === "user") {
    const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm break-words whitespace-pre-wrap text-primary-foreground">
          {text}
        </div>
      </div>
    );
  }
  const visible = message.parts.filter(isVisible);
  if (!visible.length) return null;
  return (
    <div className="chat-md flex max-w-full flex-col gap-2 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 break-words">
      {visible.map((p, i) =>
        p.type === "reasoning" ? (
          <Reasoning key={i} text={p.text} streaming={live && p.state === "streaming"} />
        ) : p.type === "text" ? (
          <Markdown key={i} remarkPlugins={markdown.remarkPlugins} components={markdown.components} urlTransform={urlTransform}>
            {p.text}
          </Markdown>
        ) : isToolUIPart(p) ? (
          <ToolStatus
            key={p.toolCallId}
            name={getToolName(p)}
            state={p.state}
            live={live}
            input={p.input}
            output={"output" in p ? p.output : undefined}
            errorText={"errorText" in p ? p.errorText : undefined}
            onOpenCode={onOpenCode && (() => onOpenCode(p.toolCallId))}
            onShowPart={onShowPart}
          />
        ) : null,
      )}
    </div>
  );
}

/** Gemini's thought summary: the latest heading while it thinks, the full text on demand. */
function Reasoning({ text, streaming }: { text: string; streaming: boolean }) {
  const headings = [...text.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]);
  const latest = headings[headings.length - 1];
  return (
    <details className="text-xs text-muted-foreground">
      <summary className="flex cursor-pointer items-center gap-1.5">
        {streaming ? <Loader2Icon className="size-3.5 shrink-0 animate-spin" /> : <SparklesIcon className="size-3.5 shrink-0" />}
        <span className="truncate">{streaming ? `Thinking${latest ? `: ${latest}` : "…"}` : "Show reasoning"}</span>
      </summary>
      <div className="mt-1 max-h-48 overflow-y-auto border-l-2 pl-2 whitespace-pre-wrap">{text.replace(/\*\*/g, "")}</div>
    </details>
  );
}

type DesignOutput = { ok: boolean; errors?: string[]; placements?: number; wires?: number; power?: PowerOutput };
type CodeOutput = { ok: boolean; version?: number };

type ToolStatusProps = {
  name: string;
  state: string;
  live: boolean;
  input?: unknown;
  output?: unknown;
  errorText?: string;
  onOpenCode?: () => void;
  onShowPart: (partId: string) => void;
};

/** One line per tool call, so people can see when the board was (re)designed or the code changed. */
function ToolStatus({ name, state, live, input, output, errorText, onOpenCode, onShowPart }: ToolStatusProps) {
  const isCode = name === CODE_TOOL;
  const label = name === DESIGN_TOOL ? "board layout" : isCode ? "code" : name;
  const row = "flex items-start gap-2 rounded-lg border bg-card px-2.5 py-1.5 text-xs";
  if (state === "output-error") {
    return <div className={row}><TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />Couldn’t save the {label}: {errorText}</div>;
  }
  if (state !== "output-available" && !live) {
    return <div className={row}><TriangleAlertIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />Stopped before the {label} was saved.</div>;
  }
  if (state !== "output-available") {
    return <div className={row}><Loader2Icon className="mt-0.5 size-3.5 shrink-0 animate-spin" />{isCode ? "Writing the code…" : `Designing the ${label}…`}</div>;
  }
  if (isCode) {
    const { version } = output as CodeOutput;
    const { summary } = (input ?? {}) as Partial<CodeInput>;
    return (
      <div className={row}>
        <FileCode2Icon className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">Code updated{version ? ` to v${version}` : ""}{summary ? `: ${summary}` : "."}</span>
        {onOpenCode && (
          <button type="button" onClick={onOpenCode} className="shrink-0 cursor-pointer font-medium text-primary underline-offset-2 hover:underline">
            View changes
          </button>
        )}
      </div>
    );
  }
  const out = output as DesignOutput;
  if (out?.ok) {
    return (
      <>
        <div className={row}>
          <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-primary" />
          Board updated: {out.placements} parts, {out.wires} wires.
        </div>
        {out.power && <PowerCheck power={out.power} onShowPart={onShowPart} />}
      </>
    );
  }
  return (
    <details className={row}>
      <summary className="cursor-pointer">
        <TriangleAlertIcon className="mr-1.5 inline size-3.5 text-destructive" />
        The layout had {out?.errors?.length ?? 0} problems; revising.
      </summary>
      <ul className="mt-1 list-disc pl-4">{out?.errors?.slice(0, 8).map((e) => <li key={e}>{e}</li>)}</ul>
    </details>
  );
}

function Thinking() {
  return (
    <div className="flex items-center gap-1 self-start rounded-2xl rounded-bl-sm bg-muted px-3 py-3" role="status" aria-label="Thinking">
      {[0, 150, 300].map((delay) => (
        <span key={delay} className="size-1.5 animate-pulse rounded-full bg-muted-foreground" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </div>
  );
}

// Errors a different key would fix: none set, rejected, or out of quota.
const KEY_ERROR = /api key|no gemini key|permission|quota|billing/i;

function ErrorNote({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm">
      <p className="text-foreground">{message || "Something went wrong."}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCcwIcon />
          Try again
        </Button>
        {KEY_ERROR.test(message) && (
          <Button variant="outline" size="sm" asChild>
            <Link to="/settings">
              <KeyRoundIcon />
              AI settings
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}

/** Whose Gemini key the next message uses, with a way to change it. */
function KeyStatus({ route }: { route: ReturnType<typeof useChatRoute> }) {
  if (!route) return null;
  // The model is picked in the box above; this line is about whose key pays.
  const text = route.via === "browser" ? "Your Gemini key" : route.via === "server" ? "Dev server’s key" : "No Gemini key yet";
  return (
    <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
      <KeyRoundIcon className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{text}</span>
      <Link to="/settings" className="shrink-0 font-medium text-primary underline-offset-4 hover:underline">
        {route.via === "browser" ? "Change" : route.via === "server" ? "Use your own" : "Add key"}
      </Link>
    </p>
  );
}

/**
 * Which Gemini model answers: a stronger one for big layouts and code, a quicker one for questions.
 * It's the same setting as on the API Key page, so the choice holds for every chat in this browser.
 */
function ModelPicker({ value }: { value: string | undefined }) {
  if (!value) return <span />;
  return (
    <Select value={value} onValueChange={(v) => isModelId(v) && updateAiSettings({ model: v })}>
      <SelectTrigger size="sm" aria-label="Model" title="Model for the chat"
        className="h-7 gap-1 border-0 bg-transparent px-2 text-xs text-muted-foreground shadow-none hover:bg-muted hover:text-foreground dark:bg-transparent">
        <SelectValue>{modelLabel(value)}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" side="top" align="start" className="w-72">
        {MODELS.map((m) => (
          <SelectItem key={m.id} value={m.id} className="items-start py-2">
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{m.label}</span>
              <span className="text-xs whitespace-normal text-muted-foreground">{m.note}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type ComposerProps = {
  value: string;
  busy: boolean;
  /** The model that will answer; undefined while the app checks which key is in use. */
  model: string | undefined;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
};

function Composer({ value, busy, model, onChange, onSend, onStop }: ComposerProps) {
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
      className="@container rounded-xl border bg-background transition-shadow focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30"
    >
      <label htmlFor="chat-input" className="sr-only">Message</label>
      <Textarea
        id="chat-input"
        rows={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Ask about this build…"
        className="max-h-40 min-h-11 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
      />
      <div className="flex items-center gap-2 px-1 pb-1.5 pr-2">
        <ModelPicker value={model} />
        {/* Only when the panel is wide enough to fit it beside the model picker. */}
        <span className="ml-auto hidden truncate text-xs text-muted-foreground @sm:inline">Shift+Enter for a new line</span>
        {busy ? (
          <Button type="button" size="icon-sm" variant="secondary" className="ml-auto @sm:ml-0" onClick={onStop} aria-label="Stop answer" title="Stop">
            <SquareIcon className="fill-current" />
          </Button>
        ) : (
          <Button type="submit" size="icon-sm" className="ml-auto @sm:ml-0" disabled={!value.trim()} aria-label="Send message">
            <ArrowUpIcon />
          </Button>
        )}
      </div>
    </form>
  );
}
