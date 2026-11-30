import { memo } from "react";
import { RAIL, ROWS, RY, X0, cx } from "../../data/board";
import type { BoardSize, RailKey } from "../../data/types";
import { Upright } from "./Upright";

const HOLE = { fill: "var(--hole)" };
const MUTED = { fill: "var(--fg-muted)" };

const RAIL_LINES: [key: RailKey, lineY: number, color: string][] = [
  ["T+", 68, "var(--rail-pos)"],
  ["T-", 112, "var(--rail-neg)"],
  ["B-", 368, "var(--rail-neg)"],
  ["B+", 412, "var(--rail-pos)"],
];

function Hole({ x, y }: { x: number; y: number }) {
  return <rect x={x - 3} y={y - 3} width={6} height={6} rx={1} style={HOLE} />;
}

/** The bare breadboard: body, center channel, rails, holes and row/column labels. */
export const BoardBase = memo(function BoardBase({ size }: { size: BoardSize }) {
  const cols = Array.from({ length: size.cols }, (_, i) => i + 1);
  const right = cx(size.cols);
  const top = size.rails ? 52 : 112;
  const bot = size.rails ? 428 : 368;

  return (
    <g>
      <rect x={X0 - 40} y={top} width={right - X0 + 80} height={bot - top} rx={12}
        style={{ fill: "var(--bb)", stroke: "var(--bb-edge)", strokeWidth: 2 }} />
      <rect x={X0 - 30} y={236} width={right - X0 + 60} height={8} rx={3} style={{ fill: "var(--hole)", opacity: 0.45 }} />

      {size.rails && RAIL_LINES.map(([key, lineY, color]) => {
        const sym = key.endsWith("+") ? "+" : "−";
        const label = { fill: color };
        return (
          <g key={key}>
            <line x1={X0 - 20} y1={lineY} x2={right + 20} y2={lineY} style={{ stroke: color, strokeWidth: 2 }} />
            <Upright x={X0 - 30} y={RAIL[key]} fontSize={15} fontWeight={700} style={label}>{sym}</Upright>
            <Upright x={right + 30} y={RAIL[key]} fontSize={15} fontWeight={700} style={label}>{sym}</Upright>
            {cols.map((c) => <Hole key={c} x={cx(c)} y={RAIL[key]} />)}
          </g>
        );
      })}

      {ROWS.map((r) => (
        <g key={r}>
          {cols.map((c) => <Hole key={c} x={cx(c)} y={RY[r]} />)}
          <Upright x={X0 - 22} y={RY[r]} fontSize={11} fontWeight={600} style={MUTED}>{r}</Upright>
          <Upright x={right + 22} y={RY[r]} fontSize={11} fontWeight={600} style={MUTED}>{r}</Upright>
        </g>
      ))}

      {cols.filter((c) => c === 1 || c % 5 === 0).map((c) => (
        <g key={c}>
          <Upright x={cx(c)} y={120} fontSize={10} style={MUTED}>{c}</Upright>
          <Upright x={cx(c)} y={360} fontSize={10} style={MUTED}>{c}</Upright>
        </g>
      ))}
    </g>
  );
});
