import type { MouseEvent } from "react";
import { arcPath, isHole, isPoint, pos } from "../../data/board";
import type { Wire } from "../../data/types";
import { cssVar } from "@/lib/utils";

type Props = { wire: Wire; className?: string; onClick: (e: MouseEvent) => void };

export function WireItem({ wire, className, onClick }: Props) {
  const a = pos(wire.a), b = pos(wire.b);
  // Wires leaving the top half bow upward, the rest bow downward.
  const dir = isHole(wire.a) && "fghij".includes(wire.a.r) ? -1 : 1;
  const d = arcPath(a, b, dir, wire.straight);
  const color = cssVar(wire.color);

  return (
    <g className={className} data-id={wire.id} data-comp={wire.comp} onClick={onClick}>
      <title>{wire.name}</title>
      <path className="halo" d={d} style={{ fill: "none", stroke: color, strokeWidth: 16, strokeLinecap: "round" }} />
      <path d={d} style={{ fill: "none", stroke: "var(--shadow)", strokeWidth: 7, strokeLinecap: "round" }} />
      <path d={d} style={{ fill: "none", stroke: color, strokeWidth: 4.5, strokeLinecap: "round" }} />
      {[wire.a, wire.b].map((end, i) => {
        const [x, y] = i ? b : a;
        // A module's header pin gets the jumper's female housing; a breadboard hole, or a socket in a
        // part's female plug (a servo's), gets the male pin.
        return isPoint(end) && !end.plug ? (
          <rect key={i} x={x - 5.5} y={y - 9} width={11} height={18} rx={2} fill="#1b1f24" style={{ stroke: color, strokeWidth: 2 }} />
        ) : (
          <rect key={i} x={x - 4.5} y={y - 4.5} width={9} height={9} rx={2} fill="#30363d" style={{ stroke: color, strokeWidth: 2 }} />
        );
      })}
    </g>
  );
}
