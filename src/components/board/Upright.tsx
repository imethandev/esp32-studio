import type { SVGProps } from "react";

type Props = Omit<SVGProps<SVGTextElement>, "x" | "y"> & { x: number; y: number };

/**
 * Board text that reads upright even though the board is drawn rotated 90° (see Board.tsx).
 * (x, y) is the label's center in board coordinates. Use it for labels people need to read
 * at a glance: hole and pin names. Text printed on parts can rotate with the board instead.
 */
export function Upright({ x, y, ...rest }: Props) {
  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" transform={`rotate(-90 ${x} ${y})`} {...rest} />
  );
}
