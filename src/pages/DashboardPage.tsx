import { CircuitBoardIcon, FolderCheckIcon, HardDriveIcon, PlusIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react";
import { Link } from "react-router";
import { Header } from "@/components/Header";
import { SectionTitle } from "@/components/SectionTitle";
import { DeleteProjectDialog } from "@/components/projects/DeleteProjectDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { boardTitle } from "@/data/board";
import { reconnectFolder, useFolderStatus } from "@/lib/folderSync";
import { layoutFits, partsKey, useProjects, workspaceOf, type Project } from "@/lib/projects";

const updated = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Every project, newest first. */
export function DashboardPage({ onNewProject }: { onNewProject: () => void }) {
  const projects = [...useProjects()].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <>
      <Header eyebrow="Dashboard" title="Dashboard" titleInEyebrow actions={<Button onClick={onNewProject}><PlusIcon />New project</Button>} />
      <main className="wrap py-6">
        <SectionTitle count={projects.length}>Projects</SectionTitle>
        <SavedWhere />
        {projects.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => <ProjectCard key={p.id} project={p} />)}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
            <CircuitBoardIcon className="size-10 text-muted-foreground" />
            <div>
              <p className="font-medium">No projects yet</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                A project starts with a blank breadboard. Add the parts you’re using and the build assistant designs the layout.
              </p>
            </div>
            <Button onClick={onNewProject}><PlusIcon />New project</Button>
          </div>
        )}
      </main>
    </>
  );
}

/** Where projects are kept besides this browser, with a way to change it on the Local Storage page. */
function SavedWhere() {
  const s = useFolderStatus();
  const row = "mb-4 flex items-start gap-2 text-sm text-muted-foreground";
  const code = "rounded bg-muted px-1 font-mono text-xs";
  const link = "font-medium text-primary underline-offset-2 hover:underline";
  if (s.state === "checking") return null;
  if (s.state === "off") {
    return (
      <p className={row}>
        <HardDriveIcon className="mt-0.5 size-4 shrink-0" />
        <span>Saved in this browser only. <Link to="/storage" className={link}>Choose a folder</Link> so clearing the browser doesn’t lose them.</span>
      </p>
    );
  }
  if (s.state === "needs-permission") {
    return (
      <p role="alert" className={`${row} text-destructive`}>
        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
        <span>
          The browser needs permission again to save to “{s.name}”.{" "}
          <button type="button" className={`${link} cursor-pointer`} onClick={() => void reconnectFolder()}>Reconnect</button>
        </span>
      </p>
    );
  }
  const where = s.kind === "server" ? <><code className={code}>{s.name}/</code> folder</> : <>“{s.name}” folder</>;
  if (s.state === "error") {
    return (
      <p role="alert" className={`${row} text-destructive`}>
        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
        <span>Couldn’t save to the {where}: {s.message} Your changes are still in this browser. <Link to="/storage" className={link}>Local Storage</Link></span>
      </p>
    );
  }
  return (
    <p className={row}>
      <FolderCheckIcon className="mt-0.5 size-4 shrink-0" />
      <span>
        Also saved to the {where} on this computer, so clearing the browser loses nothing
        {s.restored ? `. Brought back ${s.restored} project${s.restored === 1 ? "" : "s"} from it.` : "."}{" "}
        <Link to="/storage" className={link}>Change</Link>
      </span>
    </p>
  );
}

function ProjectCard({ project: p }: { project: Project }) {
  const board = workspaceOf(p);
  const partCount = p.parts.reduce((n, x) => n + x.qty, 0);
  const stale = p.layout && (!layoutFits(p.layoutBoard, board) || p.layoutParts !== partsKey(p.parts));

  return (
    <Card className="relative transition-shadow focus-within:ring-2 focus-within:ring-ring hover:shadow-md">
      <CardHeader>
        <CardTitle className="truncate">
          {/* The link covers the card; the delete button sits above it. */}
          <Link to={`/projects/${p.id}`} className="outline-none after:absolute after:inset-0">{p.name}</Link>
        </CardTitle>
        <CardDescription className="line-clamp-2">{p.description || "No description"}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-1.5">
        <Badge variant="secondary">{board ? boardTitle(board) : "No breadboard"}</Badge>
        <Badge variant="secondary">{partCount} part{partCount === 1 ? "" : "s"}</Badge>
        {p.layout ? <Badge variant={stale ? "outline" : "default"}>{stale ? "Layout out of date" : "Layout ready"}</Badge> : <Badge variant="outline">No layout yet</Badge>}
      </CardContent>
      <CardFooter className="justify-between text-xs text-muted-foreground">
        Updated {updated(p.updatedAt)}
        <DeleteProjectDialog project={p}>
          <Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`Delete ${p.name}`}><Trash2Icon /></Button>
        </DeleteProjectDialog>
      </CardFooter>
    </Card>
  );
}
