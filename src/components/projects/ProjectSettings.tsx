import { useState, type FormEvent } from "react";
import { Trash2Icon } from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateProject, type Project } from "@/lib/projects";
import { DeleteProjectDialog } from "./DeleteProjectDialog";

/** The project's Settings tab: rename, describe or delete it. The breadboard is a part, in the Parts tab. */
export function ProjectSettings({ project }: { project: Project }) {
  const navigate = useNavigate();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const changed = name.trim() !== project.name || description.trim() !== project.description;

  const save = (e: FormEvent) => {
    e.preventDefault();
    const next = { name: name.trim() || project.name, description: description.trim() };
    updateProject(project.id, () => next);
    setName(next.name);
    setDescription(next.description);
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <form onSubmit={save} className="contents">
          <CardHeader>
            <CardTitle>Project</CardTitle>
            <CardDescription>The layout designer reads the description, so say what the project should do.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="ps-name">Name</Label>
              <Input id="ps-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ps-desc">What it should do</Label>
              <Textarea id="ps-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-24" />
            </div>
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!changed}
              onClick={() => {
                setName(project.name);
                setDescription(project.description);
              }}
            >
              Discard
            </Button>
            <Button type="submit" disabled={!changed}>Save changes</Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Delete project</CardTitle>
          <CardDescription>Removes its parts list, layout, chat, notes and code. A save folder keeps a copy in .deleted/.</CardDescription>
        </CardHeader>
        <CardFooter className="justify-end">
          <DeleteProjectDialog project={project} onDeleted={() => navigate("/")}>
            <Button variant="outline" className="text-destructive hover:text-destructive"><Trash2Icon />Delete project</Button>
          </DeleteProjectDialog>
        </CardFooter>
      </Card>
    </div>
  );
}
