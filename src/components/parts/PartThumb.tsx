import { useState } from "react";
import { CpuIcon } from "lucide-react";
import type { LibraryPart } from "@/data/library";
import { cn } from "@/lib/utils";
import { PartDialog } from "./PartDialog";

/**
 * Square photo of a part that opens its details, with a larger photo and its credit. Parts
 * without a photo (custom ones) get a plain chip icon.
 */
export function PartThumb({ part, size = 48, className }: { part: LibraryPart | undefined; size?: number; className?: string }) {
  const [open, setOpen] = useState(false);
  const box = { width: size, height: size };

  if (!part?.photo) {
    return (
      <div className={cn("flex shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground", className)} style={box} aria-hidden>
        <CpuIcon className="size-1/2" />
      </div>
    );
  }
  const { photo } = part;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={cn("shrink-0 overflow-hidden rounded-md border bg-white transition-shadow hover:ring-2 hover:ring-ring", className)}
        style={box}
        aria-label={`View details of ${part.name}`}
        title="View details"
      >
        <img src={photo.src} alt="" loading="lazy" className="size-full object-cover" />
      </button>
      <PartDialog part={part} open={open} onOpenChange={setOpen} />
    </>
  );
}
