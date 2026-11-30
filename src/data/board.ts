import type { BoardSize, HoleRef, Layout, PointRef, RailKey, RailRef, Ref, RowLetter } from "./types";

export const SIZES = {
  mini: { name: "Mini", holes: 170, cols: 17, rails: false },
  half: { name: "Half", holes: 400, cols: 30, rails: true, layout: { P: 20, L: 23, B: 28, O: 20, D: 24, BR: 18, BM: 19 } },
  full: { name: "Full", holes: 830, cols: 63, rails: true, layout: { P: 21, L: 25, B: 31, O: 21, D: 26, BR: 37, BM: 38 } },
} satisfies Record<string, BoardSize>;

export type SizeKey = keyof typeof SIZES;
export const SIZE_KEYS = Object.keys(SIZES) as SizeKey[];

/**
 * Boards a project can be built on, set by the breadboards in its parts list: one half, one full, or
 * two halves clipped together end to end. The mini board has no power rails. `cols` is per board.
 */
export const PROJECT_BOARDS = {
  half: { ...SIZES.half, boards: 1, label: "half breadboard" },
  full: { ...SIZES.full, boards: 1, label: "full breadboard" },
  halves: { ...SIZES.half, name: "Two half", holes: 800, boards: 2, label: "two half breadboards" },
} as const satisfies Record<string, BoardSize & { label: string }>;
export type ProjectBoard = keyof typeof PROJECT_BOARDS;

/**
 * What a project is built on: its breadboard, or with no breadboard the ESP32-S3 terminal adapter,
 * which every part then wires straight to.
 */
export type Workspace = ProjectBoard | "adapter";
export const workspaceLabel = (w: Workspace) => (w === "adapter" ? "terminal adapter (no breadboard)" : PROJECT_BOARDS[w].label);
/** "Half breadboard", "Two half breadboards", "Terminal adapter (no breadboard)" for headings. */
export const boardTitle = (w: Workspace) => workspaceLabel(w).replace(/^./, (ch) => ch.toUpperCase());
export const isWorkspace = (v: unknown): v is Workspace => v === "adapter" || (typeof v === "string" && v in PROJECT_BOARDS);
/** The holes a layout can use: none on the adapter alone. */
export const workspaceGrid = (w: Workspace) => (w === "adapter" ? { cols: 0, boards: 1 } : PROJECT_BOARDS[w]);
export const isSizeKey = (v: unknown): v is SizeKey => typeof v === "string" && v in SIZES;

/** Last breadboard column the build occupies. */
export const lastColumn = (l: Layout) => Math.max(l.B + 2, l.BR, l.BM);

/** Whether the build fits the chosen board, in a sentence or two. */
export function fitSummary(size: BoardSize): { fits: boolean; text: string } {
  if (!size.rails) {
    return {
      fits: false,
      text: "A 170-hole mini board is too small. It has 17 columns and no power rails, and the ESP32 alone needs about 18 columns once you count the antenna overhang. Pick Half or Full, or put the ESP32 on its own board and wire the parts on a second one.",
    };
  }
  const last = lastColumn(size.layout);
  return {
    fits: true,
    text: size.cols - last <= 0
      ? "Fits exactly: the ESP32 takes columns 1–15 (its antenna overhangs 16–18), parts fill 20–30. The two rail bridges run over the antenna end at columns 18 and 19."
      : `Fits with room to spare: the build uses columns 1–${last}, leaving ${last + 1}–${size.cols} free for more parts.`,
  };
}

/* ---------- Geometry (SVG units) ---------- */
/** Hole spacing in SVG units: 0.1 in, or 2.54 mm. */
const PITCH = 20;
/** Millimetres to SVG units, for parts drawn at their real size. */
export const MM = PITCH / 2.54;
export const X0 = 90;
export const BOARD_H = 450;

export const RY: Record<RowLetter, number> = { j: 140, i: 160, h: 180, g: 200, f: 220, e: 260, d: 280, c: 300, b: 320, a: 340 };
export const ROWS = Object.keys(RY) as RowLetter[];

export const RAIL: Record<RailKey, number> = { "T+": 80, "T-": 100, "B-": 380, "B+": 400 };
const RAIL_NAME: Record<RailKey, string> = { "T+": "Top + rail", "T-": "Top − rail", "B-": "Bottom − rail", "B+": "Bottom + rail" };

export const cx = (c: number) => X0 + (c - 1) * PITCH;

/** How far the second of two half boards sits along from the first: one board's length plus the joint. */
export const SECOND_BOARD_DX = cx(SIZES.half.cols) - X0 + 80 + 12;
export const boardWidth = (cols: number, boards: number = 1) => (boards === 2 ? SECOND_BOARD_DX : 0) + cx(cols) + 60;

export const H = (r: RowLetter, c: number, b?: 2): HoleRef => (b ? { r, c, b } : { r, c });
export const R = (rail: RailKey, c: number, b?: 2): RailRef => (b ? { rail, c, b } : { rail, c });
export const isRail = (ref: Ref): ref is RailRef => "rail" in ref;
export const isPoint = (ref: Ref): ref is PointRef => "at" in ref;
export const isHole = (ref: Ref): ref is HoleRef => "r" in ref;

export const pos = (ref: Ref): [number, number] =>
  isPoint(ref) ? ref.at : [cx(ref.c) + (ref.b === 2 ? SECOND_BOARD_DX : 0), isRail(ref) ? RAIL[ref.rail] : RY[ref.r]];
export const refName = (ref: Ref) =>
  isPoint(ref) ? ref.name
  : isRail(ref) ? (ref.b === 2 ? `Board 2 ${RAIL_NAME[ref.rail].toLowerCase()}` : RAIL_NAME[ref.rail])
  : `${ref.b === 2 ? "2:" : ""}${ref.r}${ref.c}`;
export const refSub = (ref: Ref) =>
  isPoint(ref) ? (ref.plug ? "male end goes in" : "female end, on the module") : isRail(ref) ? `any hole, e.g. by column ${ref.c}` : "";

/** Straight line for short or steep wires, otherwise a gentle arc bowing toward `dir`. */
export function arcPath(a: [number, number], b: [number, number], dir: number, straight?: boolean) {
  const [x1, y1] = a, [x2, y2] = b;
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  if (straight || Math.abs(dy) > Math.abs(dx) || len < 45) return `M${x1} ${y1} L${x2} ${y2}`;
  const off = Math.min(150, len * 0.3);
  let nx = -dy / len, ny = dx / len;
  if ((dir < 0 && ny > 0) || (dir > 0 && ny < 0)) { nx = -nx; ny = -ny; }
  return `M${x1} ${y1} Q${(x1 + x2) / 2 + nx * off} ${(y1 + y2) / 2 + ny * off} ${x2} ${y2}`;
}
