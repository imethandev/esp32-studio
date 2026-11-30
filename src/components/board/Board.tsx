import { useMemo, type MouseEvent, type Ref } from "react";
import { BOARD_H, SECOND_BOARD_DX, boardWidth, cx, isPoint } from "../../data/board";
import type { BoardSize, Filter, Item, Part } from "../../data/types";
import { cn } from "@/lib/utils";
import { BoardBase } from "./BoardBase";
import { Esp32 } from "./Esp32";
import { PartItem } from "./PartItem";
import { Upright } from "./Upright";
import { WireItem } from "./WireItem";

/** Parts that jumpers plug onto lie under the wires: the power module, and anything beside the board. */
const underWires = (part: Part) => part.draw === "power" || (part.holes.length > 0 && isPoint(part.holes[0]));

type Props = {
  /** The breadboard; null for a terminal adapter on its own, drawn with only its parts. */
  size: BoardSize | null;
  items: Item[];
  filter: Filter;
  activeId: string | null;
  zoom: number;
  /** Draw the starter guide's ESP32 (fixed at columns 1–15). Project boards draw their own parts. */
  fixedEsp32?: boolean;
  svgRef: Ref<SVGSVGElement>;
  onItemClick: (id: string) => void;
  onBackgroundClick: () => void;
};

export function Board({ size, items, filter, activeId, zoom, fixedEsp32, svgRef, onItemClick, onBackgroundClick }: Props) {
  const itemClass = (it: Item) =>
    cn("item", filter !== "all" && it.comp !== filter && "dim", activeId === it.id && "blink");
  const clickHandler = (id: string) => (e: MouseEvent) => {
    e.stopPropagation();
    onItemClick(id);
  };

  // Two half boards clip together end to end; the second is drawn past the first's last column.
  const boards = size?.boards ?? 1;

  // The canvas: the breadboard plus room for any parts sitting beside it. Board coordinates
  // (x along the columns, y across the rows) map to the screen as (BOARD_H - y, x).
  const view = useMemo(() => {
    let [x0, x1, y0, y1] = size ? [0, BOARD_H, 0, boardWidth(size.cols, boards)] : [Infinity, -Infinity, Infinity, -Infinity];
    for (const it of items) {
      if (it.kind !== "part" || !it.bounds) continue;
      const b = it.bounds;
      [x0, x1] = [Math.min(x0, BOARD_H - b.y1 - 16), Math.max(x1, BOARD_H - b.y0 + 16)];
      [y0, y1] = [Math.min(y0, b.x0 - 16), Math.max(y1, b.x1 + 16)];
    }
    if (x0 > x1) [x0, x1, y0, y1] = [0, BOARD_H, 0, BOARD_H]; // nothing to show yet
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }, [items, size, boards]);

  // The board is modeled lengthwise (columns along x, rows along y) and drawn rotated 90°
  // clockwise, so column 1 is at the top and rows run a–j from left to right.
  return (
    <svg
      ref={svgRef}
      id="board"
      className={cn(activeId && "focusing")}
      role="img"
      aria-label="Breadboard layout"
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      style={{ width: `${zoom * 100}%` }}
      onClick={onBackgroundClick}
    >
      <defs>
        <pattern id="canvas-dots" width={20} height={20} patternUnits="userSpaceOnUse">
          <circle cx={10} cy={10} r={1.1} style={{ fill: "var(--border)" }} />
        </pattern>
      </defs>
      <rect x={view.x} y={view.y} width={view.w} height={view.h} fill="url(#canvas-dots)" />
      <g transform={`translate(${BOARD_H} 0) rotate(90)`}>
        {size && <BoardBase size={size} />}
        {size && boards === 2 && (
          <>
            <g transform={`translate(${SECOND_BOARD_DX} 0)`}>
              <BoardBase size={size} />
            </g>
            {[0, SECOND_BOARD_DX].map((dx, i) => (
              <Upright key={dx} x={cx(1) + dx} y={32} fontSize={11} fontWeight={600} style={{ fill: "var(--fg-muted)" }}>
                Board {i + 1}
              </Upright>
            ))}
          </>
        )}
        {fixedEsp32 && <Esp32 items={items} filter={filter} />}
        {/* Parts that jumpers plug onto lie under the wires, so each jumper's end shows on its pin:
            a power module's header, an off-board module's header or plug, a terminal adapter. */}
        <g>
          {items.map((it) => it.kind === "part" && underWires(it) && (
            <PartItem key={it.id} part={it} className={itemClass(it)} onClick={clickHandler(it.id)} />
          ))}
        </g>
        {/* Wires under the other parts: jumpers that cross the center gap pass under modules (the
            guide's D4 and D19 wires go past the OLED), and parts on top keep their pin labels
            readable. Focusing fades parts, so the highlighted wire still shows. */}
        <g>
          {items.map((it) => it.kind === "wire" && (
            <WireItem key={it.id} wire={it} className={itemClass(it)} onClick={clickHandler(it.id)} />
          ))}
        </g>
        <g>
          {items.map((it) => it.kind === "part" && !underWires(it) && (
            <PartItem key={it.id} part={it} className={itemClass(it)} onClick={clickHandler(it.id)} />
          ))}
        </g>
      </g>
    </svg>
  );
}
