import { useState } from "react";
import { MinusIcon, PlusIcon, RepeatIcon, SearchIcon } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PartThumb } from "@/components/parts/PartThumb";
import { PROJECT_BOARDS } from "@/data/board";
import { partSummary, type LibraryPart } from "@/data/library";
import { useLibrary } from "@/lib/library";
import { breadboardOf, maxBoards, setPartQty, type Project } from "@/lib/projects";

/** Picks parts from the global library into a project. */
export function PartPicker({ project, open, onOpenChange }: { project: Project; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { all } = useLibrary();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = all.filter((p) => !q || `${p.name} ${p.category}`.toLowerCase().includes(q));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add parts</DialogTitle>
          <DialogDescription>
            Pick what you’re building with. Missing something? <Link to="/parts" className="underline">Add it to the parts library</Link>.
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search parts" className="pl-8" aria-label="Search parts" autoFocus />
        </div>
        <ul className="-mx-1 max-h-[50vh] overflow-y-auto">
          {shown.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-muted/60">
              <PartThumb part={p} size={40} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{p.name}</div>
                <div className="text-xs text-muted-foreground">{partSummary(p)}</div>
              </div>
              <PartAction project={project} part={p} />
            </li>
          ))}
          {!shown.length && <li className="px-1 py-3 text-sm text-muted-foreground">No parts match.</li>}
        </ul>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Add a part to the project, or change how many it has. Picking the other breadboard size swaps it; two halves are allowed. */
function PartAction({ project, part }: { project: Project; part: LibraryPart }) {
  const n = project.parts.find((p) => p.partId === part.id)?.qty ?? 0;
  const board = breadboardOf(project.parts);
  if (n > 0) return <QtyStepper value={n} max={part.board ? maxBoards(part.id) : undefined} onChange={(v) => setPartQty(project.id, part.id, v)} label={part.name} />;
  if (part.board && board) {
    return (
      <Button size="sm" variant="outline" onClick={() => setPartQty(project.id, part.id, 1)} title={`Replaces the ${PROJECT_BOARDS[board].label}`}>
        <RepeatIcon />Swap
      </Button>
    );
  }
  return <Button size="sm" variant="outline" onClick={() => setPartQty(project.id, part.id, 1)}><PlusIcon />Add</Button>;
}

/** Footer for a part's details on a project page: whether it's in the project, and the control to change that. */
export function PartInProject({ project, part }: { project: Project; part: LibraryPart }) {
  const inProject = project.parts.some((p) => p.partId === part.id);
  return (
    <div className="flex w-full items-center justify-between gap-3">
      <span className="text-sm text-muted-foreground">{inProject ? "In this project" : "Not in this project"}</span>
      <PartAction project={project} part={part} />
    </div>
  );
}

export function QtyStepper({ value, max, onChange, label }: { value: number; max?: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon-xs" onClick={() => onChange(value - 1)} aria-label={value === 1 ? `Remove ${label}` : `One fewer ${label}`}>
        <MinusIcon />
      </Button>
      <Badge variant="secondary" className="min-w-7 justify-center tabular-nums" aria-label={`${value} × ${label}`}>{value}</Badge>
      <Button variant="outline" size="icon-xs" onClick={() => onChange(value + 1)} disabled={max !== undefined && value >= max} aria-label={`One more ${label}`}>
        <PlusIcon />
      </Button>
    </div>
  );
}
