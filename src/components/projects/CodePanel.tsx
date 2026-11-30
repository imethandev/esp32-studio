import { useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon, CopyIcon, DownloadIcon, FileCode2Icon, RotateCcwIcon, SparklesIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { lineDiff, type DiffLine } from "@/lib/lineDiff";
import { restoreCodeVersion, type Project } from "@/lib/projects";
import { cn } from "@/lib/utils";

export type CodeView = {
  open: boolean;
  /** The version shown; null follows the latest as new ones arrive. */
  version: number | null;
  /** The whole sketch, or what changed since the version before. */
  mode: "code" | "changes";
};

type Props = {
  project: Project;
  view: CodeView;
  onViewChange: (view: CodeView) => void;
  /** Asks the layout designer to write the first version. */
  onAsk: () => void;
};

const when = (t: number) => new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const fileName = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "sketch"}.ino`;

/**
 * The project's sketch, opened over the chat. Every time the chat writes code it's saved as a new
 * version; pick one to read it, or see what changed from the version before.
 */
export function CodePanel({ project, view, onViewChange, onAsk }: Props) {
  const versions = project.code ?? [];
  const latest = versions[versions.length - 1];
  const current = versions.find((v) => v.n === view.version) ?? latest;
  const previous = current && versions.find((v) => v.n === current.n - 1);
  const file = fileName(project.name);
  const ref = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => ref.current?.focus(), []);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);

  const close = () => onViewChange({ ...view, open: false });
  const show = (change: Partial<CodeView>) => onViewChange({ ...view, ...change });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(current.code);
      setCopied(true);
    } catch {
      // Clipboard blocked: the code can still be selected by hand.
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([current.code], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: file });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label="Code"
      // Escape closes it, but not when it comes from a menu (those are portaled outside the panel).
      onKeyDown={(e) => e.key === "Escape" && e.currentTarget.contains(e.target as Node) && close()}
      className="fixed inset-y-0 right-0 z-20 flex w-full flex-col border-l bg-background shadow-2xl outline-none duration-200 animate-in fade-in-0 slide-in-from-right-10 sm:w-[min(48rem,94vw)]"
    >
      <header className="flex items-center gap-2 border-b px-3 py-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <FileCode2Icon className="size-4" />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <h2 className="font-heading text-base font-semibold">Code</h2>
          <p className="truncate font-mono text-xs text-muted-foreground">{file}</p>
        </div>
        {current && (
          <>
            <Button variant="ghost" size="icon-sm" onClick={() => void copy()} aria-label="Copy code" title={copied ? "Copied" : "Copy code"}>
              {copied ? <CheckIcon /> : <CopyIcon />}
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={download} aria-label={`Download ${file}`} title={`Download ${file}`}>
              <DownloadIcon />
            </Button>
          </>
        )}
        <Button variant="ghost" size="icon-sm" onClick={close} aria-label="Close code" title="Back to chat">
          <XIcon />
        </Button>
      </header>

      {current ? (
        <>
          <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
            <Select value={String(current.n)} onValueChange={(v) => show({ version: Number(v) === latest.n ? null : Number(v) })}>
              <SelectTrigger size="sm" aria-label="Version">
                <SelectValue>v{current.n}{current === latest ? " · latest" : ""}</SelectValue>
              </SelectTrigger>
              <SelectContent className="max-w-[min(32rem,90vw)]">
                {[...versions].reverse().map((v) => (
                  <SelectItem key={v.n} value={String(v.n)}>
                    <span className="font-medium">v{v.n}</span>
                    <span className="truncate text-muted-foreground">{v.summary}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div role="group" aria-label="Show" className="inline-flex rounded-lg border p-0.5">
              {(["code", "changes"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={view.mode === m}
                  onClick={() => show({ mode: m })}
                  className="rounded-md px-2.5 py-0.5 text-sm font-medium text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
                >
                  {m === "code" ? "Code" : "Changes"}
                </button>
              ))}
            </div>
            {current !== latest && (
              <Button size="sm" variant="outline" className="ml-auto" onClick={() => { restoreCodeVersion(project.id, current.n); show({ version: null }); }}>
                <RotateCcwIcon />Restore v{current.n}
              </Button>
            )}
          </div>
          <p className="border-b px-3 py-2 text-sm">
            <span className="font-medium">v{current.n}</span>
            <span className="text-muted-foreground"> · {when(current.createdAt)} · </span>
            {current.summary}
          </p>
          <div className="min-h-0 flex-1 overflow-auto bg-card">
            {view.mode === "changes" ? (
              <DiffView key={current.n} before={previous?.code ?? ""} after={current.code} against={previous ? `v${previous.n}` : null} />
            ) : (
              <CodeLines code={current.code} />
            )}
          </div>
        </>
      ) : (
        <div className="m-auto flex max-w-sm flex-col items-center gap-3 p-6 text-center">
          <FileCode2Icon className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">No code yet</p>
            <p className="text-sm text-muted-foreground">
              Ask the layout designer to write the sketch for this project. Each time it changes the code, a new version
              is saved here so you can see what changed.
            </p>
          </div>
          <Button onClick={onAsk}><SparklesIcon />Write code with AI</Button>
        </div>
      )}
    </aside>
  );
}

// No ligatures: "<=" should look like what you type, not "≤".
const LINES = "min-w-max py-2 font-mono text-[12.5px] leading-5 [font-variant-ligatures:none]";
const GUTTER = "w-11 shrink-0 pr-3 text-right text-muted-foreground/70 select-none";

function CodeLines({ code }: { code: string }) {
  return (
    <pre className={LINES}>
      {code.split("\n").map((line, i) => (
        <div key={i} className="flex">
          <span className={GUTTER}>{i + 1}</span>
          <span className="pr-4 whitespace-pre">{line || " "}</span>
        </div>
      ))}
    </pre>
  );
}

/** Unchanged lines kept around each change; longer unchanged stretches fold away. */
const CONTEXT = 3;

type Row = DiffLine | { gap: number; from: number; count: number };

function DiffView({ before, after, against }: { before: string; after: string; against: string | null }) {
  const diff = useMemo(() => lineDiff(before, after), [before, after]);
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const added = diff.filter((l) => l.kind === "add").length;
  const removed = diff.filter((l) => l.kind === "del").length;

  const rows = useMemo(() => {
    const out: Row[] = [];
    for (let s = 0; s < diff.length; ) {
      if (diff[s].kind !== "same") {
        out.push(diff[s++]);
        continue;
      }
      let e = s;
      while (e < diff.length && diff[e].kind === "same") e++;
      // Keep context next to changes only: none before the first change or after the last.
      const head = s === 0 ? 0 : CONTEXT;
      const tail = e === diff.length ? 0 : CONTEXT;
      if (e - s > head + tail + 1 && !opened.has(s)) {
        out.push(...diff.slice(s, s + head), { gap: s, from: s + head, count: e - s - head - tail }, ...diff.slice(e - tail, e));
      } else {
        out.push(...diff.slice(s, e));
      }
      s = e;
    }
    return out;
  }, [diff, opened]);

  return (
    <>
      <p className="sticky top-0 left-0 z-10 border-b bg-card/95 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur">
        <span className="font-medium text-emerald-700 dark:text-emerald-400">+{added}</span>{" "}
        <span className="font-medium text-red-700 dark:text-red-400">−{removed}</span>{" "}
        {against ? `compared with ${against}` : "· first version, so every line is new"}
      </p>
      {added + removed === 0 ? (
        <p className="px-3 py-4 text-sm text-muted-foreground">Same code as {against}.</p>
      ) : (
        <pre className={LINES}>
          {rows.map((r, i) =>
            "gap" in r ? (
              <button
                key={`gap-${r.gap}`}
                type="button"
                onClick={() => setOpened((o) => new Set(o).add(r.gap))}
                className="sticky left-0 my-0.5 block w-full bg-muted/60 px-3 py-0.5 text-left font-sans text-xs text-muted-foreground hover:bg-muted"
              >
                ⋯ Show {r.count} unchanged line{r.count === 1 ? "" : "s"}
              </button>
            ) : (
              <div
                key={i}
                className={cn(
                  "flex",
                  r.kind === "add" && "bg-emerald-500/12 text-emerald-950 dark:text-emerald-100",
                  r.kind === "del" && "bg-red-500/12 text-red-950 dark:text-red-100",
                )}
              >
                <span className={GUTTER}>{r.kind === "del" ? r.oldNo : r.newNo}</span>
                <span className={cn("w-4 shrink-0 select-none", r.kind === "add" ? "text-emerald-700" : "text-red-700")} aria-hidden>
                  {r.kind === "add" ? "+" : r.kind === "del" ? "−" : ""}
                </span>
                <span className="pr-4 whitespace-pre">
                  {r.kind !== "same" && <span className="sr-only">{r.kind === "add" ? "Added: " : "Removed: "}</span>}
                  {r.text || " "}
                </span>
              </div>
            ),
          )}
        </pre>
      )}
    </>
  );
}
