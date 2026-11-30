import type { KeyboardEvent, ReactNode } from "react";
import { refName, refSub } from "@/data/board";
import type { Wire } from "@/data/types";
import { cn, cssVar } from "@/lib/utils";

/**
 * Shared by the guide's wire table and a project's layout table: rows point at their item on the
 * board. Hovering highlights it; a click, Enter or Space pins it.
 */
export function itemRowProps(id: string, active: boolean, onHover: (id: string | null) => void, onToggle: (id: string) => void) {
  return {
    className: cn("row", active && "active"),
    tabIndex: 0,
    "data-id": id,
    onMouseEnter: () => onHover(id),
    onMouseLeave: () => onHover(null),
    onClick: () => onToggle(id),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onToggle(id);
      }
    },
  };
}

/** A wire's tag, color, name and both ends, as the cells of one row. */
export function WireCells({ wire, tag }: { wire: Wire; tag: ReactNode }) {
  return (
    <>
      <td><span className="tag">{tag}</span><span className="sw" style={{ background: cssVar(wire.color) }} />{wire.name}</td>
      <td><span className="hole">{refName(wire.a)}</span><small>{wire.an || refSub(wire.a)}</small></td>
      <td><span className="hole">{refName(wire.b)}</span><small>{wire.bn || refSub(wire.b)}</small></td>
    </>
  );
}
