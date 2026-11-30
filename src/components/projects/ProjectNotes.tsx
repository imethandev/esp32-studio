import { useEffect, useRef, useState } from "react";
import { CheckIcon, Loader2Icon, Trash2Icon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { setProjectNotes, type Project } from "@/lib/projects";

const SAVE_DELAY = 500;

/** A scratch pad for the project, saved in this browser as you type. */
export function ProjectNotes({ project }: { project: Project }) {
  const saved = project.notes ?? "";
  const [draft, setDraft] = useState(saved);
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  });

  // Save shortly after typing stops, so each keystroke doesn't rewrite every project.
  useEffect(() => {
    const timer = setTimeout(() => setProjectNotes(project.id, draft), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [project.id, draft]);

  // Don't lose the last few keystrokes when leaving the project or closing the tab.
  useEffect(() => {
    const flush = () => setProjectNotes(project.id, draftRef.current);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [project.id]);

  const words = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes</CardTitle>
        <CardDescription>Scratch space for this project: measurements, pin ideas, to-dos, things to try.</CardDescription>
        <CardAction>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" disabled={!draft}><Trash2Icon />Clear</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear these notes?</AlertDialogTitle>
                <AlertDialogDescription>All the text on this page will be deleted. This can’t be undone.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => setDraft("")}>Clear notes</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <label htmlFor="project-notes" className="sr-only">Notes for {project.name}</label>
        <Textarea
          id="project-notes"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => setProjectNotes(project.id, draft)}
          placeholder="Write anything here…"
          className="min-h-[60vh] resize-y text-base leading-relaxed"
        />
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground" aria-live="polite">
          <span className="flex items-center gap-1">
            {draft === saved ? <><CheckIcon className="size-3.5" />Saved in this browser</> : <><Loader2Icon className="size-3.5 animate-spin" />Saving…</>}
          </span>
          <span>{words} word{words === 1 ? "" : "s"}</span>
        </div>
      </CardContent>
    </Card>
  );
}
