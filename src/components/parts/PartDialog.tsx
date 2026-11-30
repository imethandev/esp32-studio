import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { partSummary, type LibraryPart, type PartPhoto } from "@/data/library";

type Props = {
  part: LibraryPart | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shown in the footer, e.g. adding the part to the open project. */
  actions?: ReactNode;
};

/** "Photo: Jane Doe, CC BY-SA 4.0, cropped, via Wikimedia Commons" with links. */
export function PhotoCredit({ photo, className }: { photo: PartPhoto; className?: string }) {
  return (
    <span className={className}>
      Photo:{" "}
      <a href={photo.source} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{photo.author}</a>,{" "}
      {photo.licenseUrl ? (
        <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{photo.license}</a>
      ) : (
        photo.license
      )}
      {photo.edited ? `, ${photo.edited}` : ""}, via Wikimedia Commons
    </span>
  );
}

/** A part's details: photo, pins, how it sits on the breadboard and notes. Opened from photos and chat links. */
export function PartDialog({ part, open, onOpenChange, actions }: Props) {
  if (!part) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{part.name}</DialogTitle>
          <DialogDescription>{partSummary(part)}</DialogDescription>
        </DialogHeader>
        {part.photo && (
          <figure className="flex flex-col gap-1.5">
            <img src={part.photo.src} alt={`Photo of ${part.name}`} className="max-h-[40vh] w-full rounded-lg bg-white object-contain" />
            <figcaption><PhotoCredit photo={part.photo} className="text-xs text-muted-foreground" /></figcaption>
          </figure>
        )}
        <dl className="grid gap-3 text-sm">
          {part.pins.length > 0 && (
            <div>
              <dt className="font-medium">Pins</dt>
              <dd className="mt-1 flex flex-wrap gap-1">
                {part.pins.map((pin) => <Badge key={pin} variant="outline" className="font-mono">{pin}</Badge>)}
              </dd>
            </div>
          )}
          <div>
            <dt className="font-medium">On the breadboard</dt>
            <dd className="mt-0.5 text-muted-foreground">{part.footprint}</dd>
          </div>
          {part.notes && (
            <div>
              <dt className="font-medium">Notes</dt>
              <dd className="mt-0.5 text-muted-foreground">{part.notes}</dd>
            </div>
          )}
        </dl>
        {actions && <DialogFooter>{actions}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
