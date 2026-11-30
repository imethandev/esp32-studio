import { memo, useMemo } from "react";
import { RY, cx } from "../../data/board";
import { ESP_BOT, ESP_TOP, espWires } from "../../data/circuit";
import type { Filter, Item, Wire } from "../../data/types";
import { cn, cssVar } from "@/lib/utils";
import { Upright } from "./Upright";

type Props = { items: Item[]; filter: Filter };

/**
 * ESP32 DevKit seated across the center channel, header pins in rows b and j, so the module
 * covers rows b–j. Pins are colored by the wire they drive.
 */
export const Esp32 = memo(function Esp32({ items, filter }: Props) {
  // Keyed by the free hole beside each pin, e.g. "a1".
  const used = useMemo(() => {
    const map = new Map<string, Wire>();
    for (const w of espWires(items)) if ("r" in w.a) map.set(w.a.r + w.a.c, w);
    return map;
  }, [items]);

  const x1 = cx(1) - 26, x2 = cx(15) + 70;
  const mid = (RY.j + RY.b) / 2; // center line of the module, across the rows
  const chipMid = (cx(9) + cx(15) + 32) / 2;

  // Only the row-b header has a free row (a) beside it; the row-j header has none.
  const header = (names: string[], row: "j" | "b", labelY: number, freeRow: "a" | null) =>
    names.map((name, i) => {
      const c = i + 1;
      const w = freeRow ? used.get(freeRow + c) : undefined;
      return (
        <g key={name + c} data-comp={w?.comp} className={w && cn("esppin", filter !== "all" && w.comp !== filter && "dim")}>
          <rect x={cx(c) - 4} y={RY[row] - 4} width={8} height={8} stroke="#0d141b" style={{ fill: w ? cssVar(w.color) : "#c7a74a" }} />
          <Upright x={cx(c)} y={labelY} fontSize={8.5} fontWeight={w ? 700 : 500} fill={w ? "#ffffff" : "#7f90a0"}>{name}</Upright>
        </g>
      );
    });

  return (
    <g>
      <rect x={x1} y={RY.j - 12} width={x2 - x1} height={RY.b - RY.j + 24} rx={6} fill="#1d2733" stroke="#0d141b" strokeWidth={2} />
      <rect x={cx(1) - 48} y={mid - 14} width={30} height={28} rx={3} fill="#aeb6be" stroke="#6f7880" />
      <rect x={cx(9) - 4} y={mid - 44} width={cx(15) - cx(9) + 36} height={88} rx={4} fill="#b8c0c8" />
      <text x={chipMid} y={mid - 4} textAnchor="middle" fontSize={12} fontWeight={600} fill="#2a3240">ESP32</text>
      <text x={chipMid} y={mid + 12} textAnchor="middle" fontSize={10} fill="#2a3240">WROOM-32</text>
      <path d={`M${cx(15) + 44} ${mid - 36} v24 h10 v-24 h10 v40 h-10 v-8 h-10 v32`} fill="none" stroke="#c7a74a" strokeWidth={2.5} />
      <text x={(cx(1) + cx(8)) / 2} y={mid + 4} textAnchor="middle" fontSize={13} fontWeight={600} fill="#8fa0b0">ESP32 DevKit V1</text>
      <text x={cx(1) - 33} y={mid + 32} textAnchor="middle" fontSize={9} fill="#8fa0b0">USB</text>
      {header(ESP_TOP, "j", RY.j + 15, null)}
      {header(ESP_BOT, "b", RY.b - 15, "a")}
    </g>
  );
});
