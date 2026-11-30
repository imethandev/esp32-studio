import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, type LibraryPart, type PartCategory } from "@/data/library";
import { saveCustomPart } from "@/lib/library";

const splitPins = (text: string) => text.split(/[,\n]/).map((p) => p.trim()).filter(Boolean);

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);

type Props = { open: boolean; onOpenChange: (open: boolean) => void; part: LibraryPart | null };

/** Adds or edits a custom library part. Remount (key) it per part so the fields start fresh. */
export function PartFormDialog({ open, onOpenChange, part }: Props) {
  const [name, setName] = useState(part?.name ?? "");
  const [category, setCategory] = useState<PartCategory>(part?.category ?? "Sensor");
  const [pins, setPins] = useState(part?.pins.join(", ") ?? "");
  const [footprint, setFootprint] = useState(part?.footprint ?? "");
  const [notes, setNotes] = useState(part?.notes ?? "");
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pinList = splitPins(pins);
    if (!name.trim()) return setError("Give the part a name.");
    if (!pinList.length) return setError("List at least one pin.");
    const dupes = pinList.filter((p, i) => pinList.indexOf(p) !== i);
    if (dupes.length) return setError(`Pin names must be unique (${[...new Set(dupes)].join(", ")} repeats). Number them, like GND1, GND2.`);
    saveCustomPart({
      id: part?.id ?? `custom-${slug(name)}-${crypto.randomUUID().slice(0, 4)}`,
      name: name.trim(),
      category,
      pins: pinList,
      footprint: footprint.trim() || `${pinList.length} pins in a row, 0.1 in apart.`,
      notes: notes.trim(),
      custom: true,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{part ? "Edit part" : "Add a part"}</DialogTitle>
            <DialogDescription>The layout designer works from these pins and the footprint note, so match them to the real part.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
            <div className="grid gap-2">
              <Label htmlFor="pf-name">Name</Label>
              <Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="MPU-6050 accelerometer" autoFocus />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="pf-cat">Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as PartCategory)}>
                <SelectTrigger id="pf-cat" className="w-full"><SelectValue /></SelectTrigger>
                {/* Breadboards are built in: the board sizes are fixed. */}
                <SelectContent>{CATEGORIES.filter((c) => c !== "Breadboard").map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pf-pins">Pins, in order</Label>
            <Textarea id="pf-pins" value={pins} onChange={(e) => setPins(e.target.value)} placeholder="VCC, GND, SCL, SDA, XDA, XCL, AD0, INT" />
            <p className="text-xs text-muted-foreground">Comma or line separated, in the order they sit on the part.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pf-foot">How it sits on a breadboard</Label>
            <Textarea id="pf-foot" value={footprint} onChange={(e) => setFootprint(e.target.value)} placeholder="8-pin header in one row, adjacent columns." />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pf-notes">Notes (optional)</Label>
            <Textarea id="pf-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="3.3 V. I²C address 0x68." />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{part ? "Save part" : "Add part"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
