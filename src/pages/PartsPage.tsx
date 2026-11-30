import { useMemo, useState } from "react";
import { PencilIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { Header } from "@/components/Header";
import { SectionTitle } from "@/components/SectionTitle";
import { PartFormDialog } from "@/components/parts/PartFormDialog";
import { PhotoCredit } from "@/components/parts/PartDialog";
import { PartThumb } from "@/components/parts/PartThumb";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORIES, type LibraryPart, type PartCategory } from "@/data/library";
import { deleteCustomPart, useLibrary } from "@/lib/library";
import { useProjects } from "@/lib/projects";

/** The global parts list every project picks from: built-in parts plus your own. */
export function PartsPage() {
  const { all } = useLibrary();
  const projects = useProjects();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PartCategory | "all">("all");
  const [form, setForm] = useState<{ open: boolean; part: LibraryPart | null; key: number }>({ open: false, part: null, key: 0 });

  const usage = useMemo(() => {
    const count = new Map<string, number>();
    for (const p of projects) for (const { partId } of p.parts) count.set(partId, (count.get(partId) ?? 0) + 1);
    return count;
  }, [projects]);

  const q = query.trim().toLowerCase();
  const shown = all.filter(
    (p) => (category === "all" || p.category === category) && (!q || `${p.name} ${p.pins.join(" ")} ${p.notes}`.toLowerCase().includes(q)),
  );
  const openForm = (part: LibraryPart | null) => setForm((f) => ({ open: true, part, key: f.key + 1 }));

  return (
    <>
      <Header
        eyebrow="Workspace"
        actions={<Button onClick={() => openForm(null)}><PlusIcon />Add part</Button>}
      />
      <main className="wrap py-6">
        <SectionTitle as="h1" count={all.length}>Parts Library</SectionTitle>
        <p className="mb-4 max-w-prose text-muted-foreground">
          Every project picks its parts from this list. The layout designer works from each part’s pins and footprint note,
          so keep them accurate for parts you add.
        </p>

        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative w-full max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, pin or note" className="pl-8" aria-label="Search parts" />
          </div>
          <Select value={category} onValueChange={(v) => setCategory(v as PartCategory | "all")}>
            <SelectTrigger className="w-44" aria-label="Category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="tablewrap">
          <table className="std">
            <thead>
              <tr><th>Part</th><th>Pins</th><th>Notes</th><th className="w-24"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-start gap-3">
                      <PartThumb part={p} size={56} />
                      <div className="min-w-0">
                        <div className="font-medium">{p.name}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <Badge variant="secondary">{p.category}</Badge>
                          {p.custom && <Badge variant="outline">Custom</Badge>}
                          {usage.get(p.id) ? <Badge variant="outline">In {usage.get(p.id)} project{usage.get(p.id) === 1 ? "" : "s"}</Badge> : null}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="text-sm">
                    {p.board ? (
                      <span className="text-xs text-muted-foreground">None: it’s the board the other parts plug into</span>
                    ) : (
                      <>
                        <span className="font-medium">{p.pins.length}</span>
                        <span className="block max-w-56 text-xs text-muted-foreground">{p.pins.join(", ")}</span>
                      </>
                    )}
                  </td>
                  <td className="max-w-md text-sm text-muted-foreground">{p.notes}</td>
                  <td>
                    {p.custom && (
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.name}`} onClick={() => openForm(p)}><PencilIcon /></Button>
                        <DeletePart part={p} uses={usage.get(p.id) ?? 0} />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!shown.length && (
                <tr><td colSpan={4} className="text-muted-foreground">No parts match. Try another search, or add the part.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <details className="mt-6 text-sm text-muted-foreground">
          <summary className="cursor-pointer">Photo credits</summary>
          <p className="mt-2">Real photos from Wikimedia Commons, reused under their free licenses. Click any photo for a larger view.</p>
          <ul className="mt-2 space-y-1">
            {all.filter((p) => p.photo).map((p) => (
              <li key={p.id}><span className="text-foreground">{p.name}</span> — <PhotoCredit photo={p.photo!} /></li>
            ))}
          </ul>
        </details>
      </main>
      <PartFormDialog key={form.key} open={form.open} onOpenChange={(open) => setForm((f) => ({ ...f, open }))} part={form.part} />
    </>
  );
}

function DeletePart({ part, uses }: { part: LibraryPart; uses: number }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${part.name}`}><Trash2Icon /></Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {part.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            {uses ? `${uses} project${uses === 1 ? " uses" : "s use"} it; they’ll show it as an unknown part. ` : ""}This can’t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => deleteCustomPart(part.id)}>Delete part</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
