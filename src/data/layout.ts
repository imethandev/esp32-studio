import { H, MM, R, RAIL, ROWS, RY, boardWidth, isHole, isPoint, isRail, pos } from "./board";
import type { Upright } from "./library";
import type { AdapterShape, HoleRef, Item, Part, PointRef, RailKey, RailRef, RailSupply, Ref, RowLetter, Wire, WireColor } from "./types";

/** Wire colors the layout designer can pick, mapped onto the board's palette. */
export const WIRE_COLORS = {
  red: "--w-pwr",
  black: "--w-gnd",
  yellow: "--w-pot",
  orange: "--w-led",
  green: "--w-btn",
  purple: "--w-scl",
  blue: "--w-sda",
  teal: "--w-dht",
} as const satisfies Record<string, WireColor>;
export type WireColorName = keyof typeof WIRE_COLORS;

export type LayoutPlacement = {
  ref: string;
  partId: string;
  /** Sits beside the board rather than in it; wires reach its pins as "REF.PIN" (jumpers onto its header, or into its plug). */
  offboard?: boolean;
  /** Pin → hole for parts on the board; empty for off-board parts. */
  pins: { pin: string; hole: string }[];
  /** A power module's jumpers: what each side's pair of rails gets (top feeds T+/T-, bottom B+/B-). */
  jumpers?: { top: RailSupply; bottom: RailSupply };
};
export type LayoutWire = { from: string; to: string; color: WireColorName; label: string };
/** A board design, in the notation the designer writes: holes "e12", rails "B+12", pins reached by jumper "DISP1.SDA". */
export type BoardLayout = { placements: LayoutPlacement[]; wires: LayoutWire[]; notes: string[] };

/** What validation needs to know about each part the project has. */
type PartSpec = { id: string; name: string; pins: string[]; qty: number; overhang?: number; upright?: Upright; femalePlug?: true; powerModule?: PowerModule; pinCopies?: number; body?: Body; adapter?: AdapterShape; headerSide?: "left" | "right" };
type PowerModule = { header: string[] };
type Body = { length: number; edge: number; rows: number; digits?: number };

const RAIL_PATTERN = /^([TB])\s*([+-])\s*(\d{1,2})$/i;

/**
 * "e12" → hole, "T+12" or "B-3" → rail hole, anything else (or off the board) → null. With two
 * boards, "2:e12" and "2:B+3" are on the second one (columns as printed on it); "1:" is optional.
 */
export function parseHole(text: string, cols: number, boards = 1): Ref | null {
  const m = /^(?:([12])\s*:\s*)?(.+)$/.exec(text.trim().replace(/−/g, "-"))!;
  const b = m[1] === "2" ? 2 : undefined;
  if ((m[1] && boards < 2) || !m[2]) return null;
  const t = m[2];
  const hole = /^([a-j])\s*(\d{1,2})$/i.exec(t);
  if (hole) {
    const c = Number(hole[2]);
    return c >= 1 && c <= cols ? H(hole[1].toLowerCase() as RowLetter, c, b) : null;
  }
  const rail = RAIL_PATTERN.exec(t);
  if (rail) {
    const c = Number(rail[3]);
    return c >= 1 && c <= cols ? R(`${rail[1].toUpperCase()}${rail[2]}` as RailKey, c, b) : null;
  }
  return null;
}

/** "DISP1.SDA" → { ref: "DISP1", pin: "SDA" }: a wire end on an off-board part's pin or a power module's header pin. */
export function parsePinEnd(text: string): { ref: string; pin: string } | null {
  const m = /^([A-Za-z][\w-]*)\.(.+)$/.exec(text.trim());
  return m ? { ref: m[1], pin: m[2].trim() } : null;
}

/** Canonical text for a hole: "e12", "B+12", or "2:e12" on a second board. */
const holeText = (ref: Ref) =>
  isPoint(ref) ? ref.name : `${ref.b === 2 ? "2:" : ""}${isRail(ref) ? `${ref.rail}${ref.c}` : `${ref.r}${ref.c}`}`;

const LETTERS = "abcdefghij";
const rowIndex = (r: RowLetter) => LETTERS.indexOf(r);

/** Holes a multi-row part sits over (rows strictly between its pin rows), e.g. rows c–i under an ESP32. */
function coveredHoles(refs: Ref[]): Set<string> {
  const holes = refs.filter(isHole);
  const covered = new Set<string>();
  if (holes.length < 3 || holes.some((h) => h.b !== holes[0].b)) return covered;
  const rows = holes.map((h) => rowIndex(h.r)), cols = holes.map((h) => h.c);
  const [r0, r1, c0, c1] = [Math.min(...rows), Math.max(...rows), Math.min(...cols), Math.max(...cols)];
  for (let r = r0 + 1; r < r1; r++) for (let c = c0; c <= c1; c++) covered.add(holeText(H(LETTERS[r] as RowLetter, c, holes[0].b)));
  return covered;
}

/**
 * Holes past a part's far end that it overhangs (the ESP32's antenna): the next `overhang`
 * columns away from pin 1, across all the rows its pins span.
 */
function overhangHoles(pl: LayoutPlacement, part: PartSpec, cols: number, boards: number): Set<string> {
  const covered = new Set<string>();
  const holes = pl.pins.map((p) => ({ pin: p.pin, ref: parseHole(p.hole, cols, boards) }));
  const first = holes.find((h) => h.pin === part.pins[0])?.ref;
  if (!part.overhang || !first || !isHole(first)) return covered;
  const placed = holes.flatMap((h) => (h.ref && isHole(h.ref) && h.ref.b === first.b ? [h.ref] : []));
  if (!placed.length) return covered;
  const far = placed.reduce((a, b) => (Math.abs(b.c - first.c) > Math.abs(a.c - first.c) ? b : a));
  const dir = Math.sign(far.c - first.c) || 1;
  const rows = placed.map((h) => rowIndex(h.r));
  for (let i = 1; i <= part.overhang; i++) {
    const c = far.c + dir * i;
    if (c < 1 || c > cols) continue;
    for (let r = Math.min(...rows); r <= Math.max(...rows); r++) covered.add(holeText(H(LETTERS[r] as RowLetter, c, first.b)));
  }
  return covered;
}

/**
 * Why a two-header module's placement is mirrored, or null if it isn't (or its pins aren't in two rows
 * across the gap). `side` is where the first half of its pins belongs, seen from above with the end of
 * its first pin toward column 1.
 */
function mirroredHeaders(pl: LayoutPlacement, pins: string[], side: "left" | "right", cols: number, boards: number): string | null {
  const byPin = new Map(pl.pins.map((p) => [p.pin, parseHole(p.hole, cols, boards)]));
  const n = pins.length / 2;
  const [first, last, other] = [byPin.get(pins[0]), byPin.get(pins[n - 1]), byPin.get(pins[n])];
  if (!first || !last || !other || !isHole(first) || !isHole(last) || !isHole(other) || first.c === last.c) return null;
  const sideOf = (h: HoleRef) => (rowIndex(h.r) < 5 ? "left" : "right");
  if (sideOf(first) === sideOf(other)) return null;
  const towardOne = last.c > first.c; // the first pin's end points toward column 1
  const want = towardOne ? side : side === "left" ? "right" : "left";
  if (sideOf(first) === want) return null;
  const rows = (s: string) => (s === "left" ? "rows a–e" : "rows f–j");
  return `with ${pins[0]}'s end toward column ${towardOne ? "1" : cols}, the header with ${pins[0]} … ${pins[n - 1]} sits on the ${rows(want)} side.`;
}

/** A circuit board's thickness, in mm: an upright module's board stands this thick along its pin row. */
const PCB_MM = 1.6;

/** Whether all of a part's pins are main holes in one row of one board: how an upright module stands. */
const inOneRow = (refs: Ref[]): refs is HoleRef[] =>
  refs.length > 0 && refs.every((r) => isHole(r) && r.r === (refs[0] as HoleRef).r && r.b === (refs[0] as HoleRef).b);

/** Which way across the board (+1 or -1 in y) is away from the center gap, from a row at `y`. */
const awayFromGap = (y: number) => (y > (RY.e + RY.f) / 2 ? 1 : -1);

/**
 * Which way an upright module's front faces (+1 or -1 in y), from its pins in the part's own order:
 * seen from the front they run left to right, so their order fixes the side. In row j that puts the
 * first pin in the highest column when it faces off the board's edge, and in row a in the lowest.
 */
export function uprightFront(pins: HoleRef[]) {
  const step = Math.sign(pos(pins[pins.length - 1])[0] - pos(pins[0])[0]);
  return step || awayFromGap(pos(pins[0])[1]);
}

/**
 * The top-down rectangle an upright module covers, in board units: its board along the pin row,
 * centered on the pins, plus what sticks out of its front, the side its pin order says it faces.
 * The drawing (PartItem) and the hole check below both use it.
 */
export function uprightArea(pins: HoleRef[], size: Upright) {
  const xs = pins.map((h) => pos(h)[0]);
  const y = pos(pins[0])[1];
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const front = uprightFront(pins);
  const [pcb, width, depth] = [PCB_MM * MM, size.width * MM, size.depth * MM];
  const [back, tip] = [y - (front * pcb) / 2, y + front * (pcb / 2 + depth)];
  return { x0: mid - width / 2, x1: mid + width / 2, y0: Math.min(back, tip), y1: Math.max(back, tip), mid, y, front, face: y + (front * pcb) / 2, depth };
}

/**
 * Why an upright module's pins face it the wrong way: in the order given, its front would point over
 * the board toward the center gap. Turned round to face off the edge, the same holes would put each
 * pin where its mirror image was (VCC where GND should be, on a sensor), so the fix reverses them.
 */
function facesIn(ref: string, pins: string[], at: HoleRef[]): string {
  const row = at[0].r;
  const lowFirst = rowIndex(row) < 5; // facing away from the gap, the first pin is in the lowest column in rows a–e
  const cs = at.map((h) => h.c).sort((x, y) => (lowFirst ? x - y : y - x)); // the same holes, in the order the pins need
  const fixed = pins.map((pin, i) => `${pin} ${holeText(H(row, cs[i], at[0].b))}`).join(", ");
  return `${ref} faces the wrong way: seen from its front, its pins run ${pins.join(", ")} left to right, so in this order its front points over the board toward the center gap. To face it off the board's edge in rows ${lowFirst ? "a–e" : "f–j"}, ${pins[0]} goes in the ${lowFirst ? "lowest" : "highest"} column: ${fixed}. Plugged in facing out with the pins as they are, ${pins[0]} and ${pins[pins.length - 1]} would swap.`;
}

/** Holes and rail holes of a part's board inside `area` (an upright module, a power module), other than its own pins. */
function holesUnder(area: { x0: number; x1: number; y0: number; y1: number }, pins: (HoleRef | RailRef)[], cols: number): Set<string> {
  const own = new Set(pins.map(holeText));
  const covered = new Set<string>();
  for (let c = 1; c <= cols; c++) {
    for (const ref of [...ROWS.map((r) => H(r, c, pins[0].b)), ...(Object.keys(RAIL) as RailKey[]).map((k) => R(k, c, pins[0].b))]) {
      const [x, y] = pos(ref);
      if (x >= area.x0 && x <= area.x1 && y >= area.y0 && y <= area.y1 && !own.has(holeText(ref))) covered.add(holeText(ref));
    }
  }
  return covered;
}

/** A row's place across a real breadboard in holes: a–e are 0–4, and the center gap is 3 holes wide, so f–j are 7–11. */
const realRow = (r: RowLetter) => (rowIndex(r) < 5 ? rowIndex(r) : rowIndex(r) + 2);

/**
 * Whether a body part's pins (in the part's own pin order) sit as they really do: the first half left
 * to right along one row, the rest right to left along the row `rows` holes across, so the last pin
 * is opposite the first. Seen from above, pins count counterclockwise, so the turn can't be mirrored.
 */
function dipFits(pins: (Ref | null)[], rows: number): pins is HoleRef[] {
  const n = pins.length / 2;
  if (n < 2 || !Number.isInteger(n) || !pins.every((p): p is HoleRef => !!p && isHole(p))) return false;
  const [a, b] = [pins.slice(0, n), pins.slice(n)];
  const step = Math.sign(a[1].c - a[0].c);
  const up = Math.sign(pos(b[0])[1] - pos(a[0])[1]);
  if (!step || step * up !== -1 || Math.abs(realRow(a[0].r) - realRow(b[0].r)) !== rows) return false;
  return a.every((h, k) => h.r === a[0].r && h.b === a[0].b && h.c === a[0].c + step * k)
    && b.every((h, k) => h.r === b[0].r && h.b === a[0].b && h.c === a[n - 1 - k].c);
}

/** The rectangle a body part covers on the board: `length` along its pins, centered, and `edge` past its outer rows. */
export function bodyArea(pins: Ref[], body: { length: number; edge: number }) {
  const xs = pins.map((p) => pos(p)[0]), ys = pins.map((p) => pos(p)[1]);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2, half = (body.length / 2) * MM, edge = body.edge * MM;
  return { x0: mid - half, x1: mid + half, y0: Math.min(...ys) - edge, y1: Math.max(...ys) + edge };
}

/** The MB102's board in mm: across the rails, front to back, and how far its rail pins sit from its edge over the board (3½ holes). */
const POWER_MM = { width: 53, depth: 33, inset: 3.5 * 2.54 };

/** Rail a power module pin goes in, from its name: "Top +" → T+, "Bottom −" → B-. */
function railFor(pin: string): RailKey | null {
  const m = /^(top|bottom)\s*([+−-])$/i.exec(pin.trim());
  return m ? (`${m[1][0].toUpperCase()}${m[2] === "+" ? "+" : "-"}` as RailKey) : null;
}

/**
 * A power module's rail holes, in pin order, when its pins sit across the rails in one column, each
 * in its own rail (the one its name says: "Top +" in T+). Otherwise null.
 */
function acrossRails(pins: LayoutPlacement["pins"], cols: number, boards: number): RailRef[] | null {
  const refs = pins.map((p) => parseHole(p.hole, cols, boards));
  const first = refs[0];
  if (!first || !isRail(first)) return null;
  const fits = refs.every((r, i) => r && isRail(r) && r.c === first.c && r.b === first.b && (railFor(pins[i].pin) ?? r.rail) === r.rail);
  return fits && new Set(refs.map((r) => (r as RailRef).rail)).size === refs.length ? (refs as RailRef[]) : null;
}

/** Which way a power module hangs off the board: past the nearer end, -1 beyond column 1 and 1 beyond the last column. */
function powerModuleOut(pin: RailRef, cols: number, boards: number): 1 | -1 {
  return pin.b === 2 || (boards === 1 && pin.c > (cols + 1) / 2) ? 1 : -1;
}

/**
 * Where a power module lies, in board units: across all four rails, reaching 3½ holes onto the board
 * from its pins, the rest hanging off the end. `pt(u, v)` places a spot on it given in mm as seen on
 * its photo with the jacks toward you: u along the long edge from the left, v from the edge over the
 * board toward the jacks. The drawing (PartItem) and the hole check both use it.
 */
export function powerModuleArea(pin: RailRef, out: 1 | -1) {
  const inner = pos(pin)[0] - out * POWER_MM.inset * MM;
  const mid = (RAIL["T+"] + RAIL["B+"]) / 2, half = (POWER_MM.width / 2) * MM;
  // A turn, not a mirror: hanging off the other end flips both axes.
  const pt = (u: number, v: number): [number, number] => [inner + out * v * MM, mid + out * (half - u * MM)];
  const far = inner + out * POWER_MM.depth * MM;
  return { pt, x0: Math.min(inner, far), x1: Math.max(inner, far), y0: mid - half, y1: mid + half };
}

/** Where a power module's header pins are, in mm on the module (see powerModuleArea): two columns of 0.1 in pins near the middle of its edge over the board. */
export function powerHeaderSpots(count: number): [u: number, v: number][] {
  const rows = Math.ceil(count / 2);
  return Array.from({ length: count }, (_, i) => [30.6 + 2.54 * Math.floor(i / rows), 2 + 2.54 * (i % rows)]);
}

/**
 * Checks a layout against the board and the project's parts. Returns a list of problems in plain
 * language (empty when the layout is usable) so the designer can fix them.
 */
export function validateLayout(layout: BoardLayout, cols: number, parts: PartSpec[], boards = 1): string[] {
  // No breadboard (cols 0): every part sits off the board and wires run pin to pin via the terminal adapter.
  const holeHelp = !cols
    ? "there's no breadboard, so both ends of every wire are pins, like KEY1.R1 and EXP1.GPIO4"
    : boards === 2
      ? `use a1–j${cols} on board 1 and 2:a1–2:j${cols} on board 2, or a rail like B+5 or 2:T-3`
      : `use a1–j${cols}, or T+, T-, B-, B+ with a column`;
  const errors: string[] = [];
  const byId = new Map(parts.map((p) => [p.id, p]));
  const used = new Map<string, string>(); // hole → what's in it
  const covered = new Map<string, string>(); // hole → module covering it
  const placedCount = new Map<string, number>();
  const refs = new Set<string>();
  const offboard = new Map<string, { part: PartSpec; wired: Map<string, number> }>(); // pin → jumpers on it
  const headers = new Map<string, { part: PartSpec; left: Map<string, number> }>(); // power module → header pins still free

  for (const pl of layout.placements) {
    const part = byId.get(pl.partId);
    if (!part) {
      errors.push(`${pl.ref}: part "${pl.partId}" isn't in this project.`);
      continue;
    }
    // Cables, batteries, remotes and the like have no pins to place.
    if (!part.pins.length) {
      errors.push(`${pl.ref}: ${part.name} has no pins and doesn't go in the layout; leave it out and mention it in your notes if it matters.`);
      continue;
    }
    if (refs.has(pl.ref)) errors.push(`Reference ${pl.ref} is used twice.`);
    refs.add(pl.ref);
    placedCount.set(part.id, (placedCount.get(part.id) ?? 0) + 1);

    if (!cols && !pl.offboard) {
      errors.push(`${pl.ref}: there's no breadboard, so every part sits off the board: set offboard true, give it no pins, and wire its pins to the terminal adapter's, like ${pl.ref}.${part.pins[0]} to EXP1.GPIO4.`);
      continue;
    }
    if (part.femalePlug && !pl.offboard) {
      errors.push(`${pl.ref}: ${part.name} connects through sockets, not pins, so it can't go in the breadboard. Set offboard true, give it no pins, and run a male-to-male jumper from each socket you need (like ${pl.ref}.${part.pins[part.pins.length - 1]}) to a hole.`);
      continue;
    }
    if (pl.offboard) {
      offboard.set(pl.ref, { part, wired: new Map() });
      if (pl.pins.length) errors.push(`${pl.ref} sits off the board, so its pins don't go in holes: leave its pins empty and run a wire from ${pl.ref}.PIN to a hole.`);
      continue;
    }

    const seen = new Set<string>();
    const pinRefs: Ref[] = [];
    for (const { pin, hole } of pl.pins) {
      if (!part.pins.includes(pin)) errors.push(`${pl.ref}: "${pin}" isn't a pin of ${part.name} (pins: ${part.pins.join(", ")}).`);
      if (seen.has(pin)) errors.push(`${pl.ref}: pin ${pin} is placed twice.`);
      seen.add(pin);
      const ref = parseHole(hole, cols, boards);
      if (!ref) {
        errors.push(`${pl.ref}.${pin}: "${hole}" isn't a hole on this board (${holeHelp}).`);
        continue;
      }
      pinRefs.push(ref);
      const key = holeText(ref);
      const other = used.get(key);
      if (other) errors.push(`${pl.ref}.${pin} and ${other} are both in hole ${key}.`);
      else used.set(key, `${pl.ref}.${pin}`);
    }
    const missing = part.pins.filter((p) => !seen.has(p));
    if (missing.length) errors.push(`${pl.ref}: every pin needs a hole; missing ${missing.join(", ")}.`);
    // Only a two-lead part (like a resistor) can reach across the joint between two boards.
    if (pinRefs.length > 2 && pinRefs.some((r) => !isPoint(r) && r.b !== (pinRefs[0] as { b?: 2 }).b)) {
      errors.push(`${pl.ref} has pins on both boards; keep it on one board.`);
    }
    for (const h of coveredHoles(pinRefs)) covered.set(h, pl.ref);
    if (part.upright && !missing.length) {
      const byPin = new Map(pl.pins.map((p) => [p.pin, parseHole(p.hole, cols, boards)]));
      const ordered = part.pins.map((pin) => byPin.get(pin)).filter((r): r is Ref => !!r);
      if (!inOneRow(ordered)) errors.push(`${pl.ref} stands upright on a one-row header: put all its pins in one row of main holes.`);
      else if (uprightFront(ordered) !== awayFromGap(pos(ordered[0])[1])) errors.push(facesIn(pl.ref, part.pins, ordered));
      else for (const h of holesUnder(uprightArea(ordered, part.upright), ordered, cols)) covered.set(h, pl.ref);
    }
    if (part.body && !missing.length) {
      const byPin = new Map(pl.pins.map((p) => [p.pin, parseHole(p.hole, cols, boards)]));
      const ordered = part.pins.map((pin) => byPin.get(pin) ?? null);
      if (!dipFits(ordered, part.body.rows)) {
        const n = part.pins.length / 2;
        errors.push(`${pl.ref}'s pins sit in two rows of ${n} under its body, ${part.body.rows / 10} in apart (${part.body.rows} holes, the center gap counting as 3): ${part.pins.slice(0, n).join(", ")} left to right along one row, like row d, and ${part.pins.slice(n).join(", ")} right to left along the row across, like row h, so ${part.pins[part.pins.length - 1]} is opposite ${part.pins[0]}.`);
      } else {
        for (const h of holesUnder(bodyArea(ordered, part.body), ordered, cols)) covered.set(h, pl.ref);
      }
    }
    if (part.powerModule && !missing.length) {
      const rails = acrossRails(pl.pins, cols, boards);
      if (!rails) {
        const at = part.pins.map((p) => `${p} in ${railFor(p) ?? "a rail"}1`).join(", ");
        errors.push(`${pl.ref} plugs onto the end of the board across all four rails: put its pins in one column, each in its own rail (${at}), at column 1 or ${boards === 2 ? `board 2's column ${cols} (2:T+${cols}…)` : cols}.`);
      } else {
        for (const h of holesUnder(powerModuleArea(rails[0], powerModuleOut(rails[0], cols, boards)), rails, cols)) covered.set(h, pl.ref);
      }
      if (!pl.jumpers) errors.push(`${pl.ref}: say how its jumpers are set with jumpers { top, bottom }, each "3.3V", "5V" or "off" (top feeds T+/T-, bottom feeds B+/B-).`);
      const left = new Map<string, number>();
      for (const pin of part.powerModule.header) left.set(pin, (left.get(pin) ?? 0) + 1);
      headers.set(pl.ref, { part, left });
    }
    for (const h of overhangHoles(pl, part, cols, boards)) covered.set(h, pl.ref);
    if (part.headerSide && !missing.length) {
      const mirrored = mirroredHeaders(pl, part.pins, part.headerSide, cols, boards);
      if (mirrored) errors.push(`${pl.ref} would be mirrored, which the real board can't do: ${mirrored} Swap which rows its two headers go in, or turn it end for end, as its footprint says.`);
    }
  }

  if (!cols && !layout.placements.some((pl) => byId.get(pl.partId)?.adapter)) {
    errors.push("There's no breadboard, so the terminal adapter is the hub: place it (offboard true, no pins) and run the wires to its pins.");
  }

  for (const part of parts) {
    const n = placedCount.get(part.id) ?? 0;
    if (n > part.qty) errors.push(`${part.name} is placed ${n} times but the project has ${part.qty}.`);
  }

  layout.wires.forEach((w, i) => {
    const label = `Wire ${i + 1} (${w.label})`;
    for (const end of [w.from, w.to]) {
      const pinEnd = parsePinEnd(end);
      if (pinEnd) {
        const ob = offboard.get(pinEnd.ref);
        const header = headers.get(pinEnd.ref);
        if (header) {
          const left = header.left.get(pinEnd.pin);
          if (left === undefined) {
            errors.push(`${label}: "${pinEnd.pin}" isn't on ${pinEnd.ref}'s header (${[...header.left.keys()].join(", ")}); its other pins are in the rails, so use a rail hole.`);
          } else if (!left) {
            errors.push(`${label}: every ${pinEnd.pin} pin on ${pinEnd.ref}'s header already has a jumper; each takes one.`);
          } else {
            header.left.set(pinEnd.pin, left - 1);
          }
        } else if (!ob) {
          errors.push(refs.has(pinEnd.ref)
            ? `${label}: ${pinEnd.ref} is on the board, so end the wire in a hole in its strip instead of "${end}".`
            : `${label}: there's no off-board part called ${pinEnd.ref}.`);
        } else if (!ob.part.pins.includes(pinEnd.pin)) {
          errors.push(`${label}: "${pinEnd.pin}" isn't a pin of ${ob.part.name} (pins: ${ob.part.pins.join(", ")}).`);
        } else if ((ob.wired.get(pinEnd.pin) ?? 0) >= (ob.part.pinCopies ?? 1)) {
          const copies = ob.part.pinCopies ?? 1;
          errors.push(copies > 1
            ? `${label}: ${copies === 2 ? "both" : `all ${copies}`} of ${pinEnd.ref}.${pinEnd.pin}'s pins already have jumpers.`
            : `${label}: ${pinEnd.ref}.${pinEnd.pin} already has a jumper; each pin takes one.`);
        } else {
          ob.wired.set(pinEnd.pin, (ob.wired.get(pinEnd.pin) ?? 0) + 1);
        }
        continue;
      }
      const ref = parseHole(end, cols, boards);
      if (!ref) {
        errors.push(!cols ? `${label}: "${end}" isn't a part's pin (${holeHelp}).` : `${label}: "${end}" isn't a hole on this board (${holeHelp}) or an off-board pin like U2.SDA.`);
        continue;
      }
      const key = holeText(ref);
      const other = used.get(key);
      if (other) errors.push(`${label}: hole ${key} already holds ${other}; use another hole in the same strip.`);
      else used.set(key, label);
    }
  });

  for (const [ref, ob] of offboard) {
    if (!ob.wired.size) errors.push(`${ref} sits off the board but no wire reaches it.`);
  }

  for (const [hole, what] of used) {
    const module = covered.get(hole);
    if (module && !what.startsWith(`${module}.`)) errors.push(`${what} is in ${hole}, which is under ${module}.`);
  }
  return errors;
}

/** Normalizes hole text ("E12 " → "e12", "b+3" → "B+3") once a layout has validated. */
export function normalizeLayout(layout: BoardLayout, cols: number, boards = 1): BoardLayout {
  const fix = (h: string) => {
    const pinEnd = parsePinEnd(h);
    if (pinEnd) return `${pinEnd.ref}.${pinEnd.pin}`;
    const ref = parseHole(h, cols, boards);
    return ref ? holeText(ref) : h;
  };
  return {
    placements: layout.placements.map((p) => ({ ...p, pins: p.pins.map((x) => ({ pin: x.pin, hole: fix(x.hole) })) })),
    wires: layout.wires.map((w) => ({ ...w, from: fix(w.from), to: fix(w.to) })),
    notes: layout.notes,
  };
}

type PartInfo = { name: string; category: string; pins: string[]; round?: number; upright?: Upright; femalePlug?: true; powerModule?: PowerModule; pinCopies?: number; body?: Body; adapter?: AdapterShape };

const BOARD_EDGE = { top: 52, bottom: 428 }; // board outline across the rows, rails included
const CARD = { depth: 124, gap: 42, spacing: 16 };
type Bounds = NonNullable<Part["bounds"]>;
/** An off-board part: a generic card with a header facing the hub, the terminal adapter, or a body part at its real size. */
type OffboardCard = { pins: string[]; shape: "card" | "adapter" | "body"; points: Map<string, PointRef[]>; bounds: Bounds };
const bodyDepth = (body: Body) => body.rows * 2.54 + 2 * body.edge;
/** What the drawing needs about a body part. */
const partBody = (body: Body) => ({ length: body.length, edge: body.edge, depth: bodyDepth(body), digits: body.digits ?? 1 });

/**
 * Where a terminal adapter lies beside the board. `pt(u, v)` places a spot given in mm on
 * it: u along its terminals from the USB end of the ESP32 on top, v from its edge facing the board.
 * Beside rows f–j it's turned half round (a turn, not a mirror). The drawing uses it too.
 */
export function adapterArea(b: Bounds) {
  const below = b.y0 > (RY.e + RY.f) / 2;
  const pt = (u: number, v: number): [number, number] => (below ? [b.x0 + u * MM, b.y0 + v * MM] : [b.x1 - u * MM, b.y1 - v * MM]);
  return { pt };
}

/**
 * A terminal adapter's spots for each pin, in mm (see adapterArea): pin k (from the USB end) of J1, the
 * header toward the board, or of J3, the far one. Each has a screw terminal on the long edge (3.5 mm
 * apart, its wire entry at the very edge) and a spare socket beside the dev board's header; `seat` is
 * the inner socket the dev board's own pin sits in. The headers are 1 in apart across the middle.
 */
export function adapterSpots(a: { length: number; depth: number }, perSide: number) {
  const start = (pitch: number) => (a.length - (perSide - 1) * pitch) / 2;
  const row = (j3: boolean, out: number) => a.depth / 2 + (j3 ? 1 : -1) * (12.7 + out);
  return {
    terminal: (k: number, j3: boolean): [number, number] => [start(3.5) + 3.5 * k, j3 ? a.depth - 2 : 2],
    socket: (k: number, j3: boolean): [number, number] => [start(2.54) + 2.54 * k, row(j3, 2.54)],
    seat: (k: number, j3: boolean): [number, number] => [start(2.54) + 2.54 * k, row(j3, 0)],
  };
}

/**
 * What off-board parts gather around: the breadboard, or with no breadboard the terminal adapter.
 * Cards go above or below it (`top` and `bottom` are its edges across the rows), level with where
 * their wires land (`at` finds that spot for a wire's other end), within x0–x1 along it.
 */
type Hub = { x0: number; x1: number; top: number; bottom: number; at: (end: string) => [number, number] | null };

/** Where a terminal adapter lies when there's no breadboard: its J1 edge up, USB end at the left. */
const hubBounds = (a: AdapterShape): Bounds => ({ x0: 0, x1: a.length * MM, y0: 300, y1: 300 + a.depth * MM });

/** Where a pin's first wire goes on the terminal adapter: its screw terminal or its spare socket. A second wire uses the other. */
export type AdapterWiring = "terminal" | "socket";

/** A terminal adapter's connections: each pin's terminal and spare socket, the preferred one first. */
function adapterCard(pl: LayoutPlacement, pins: string[], bounds: Bounds, adapter: AdapterShape, wiring: AdapterWiring, plug?: true): OffboardCard {
  const { pt } = adapterArea(bounds);
  const half = Math.ceil(pins.length / 2);
  const spots = adapterSpots(adapter, half);
  const plugged = plug ? { plug } : {};
  const points = new Map(pins.map((pin, i): [string, PointRef[]] => {
    const [k, j3] = [i % half, i >= half];
    const terminal: PointRef = { at: pt(...spots.terminal(k, j3)), name: `${pl.ref} ${pin} terminal`, ...plugged };
    const socket: PointRef = { at: pt(...spots.socket(k, j3)), name: `${pl.ref} ${pin} socket`, ...plugged };
    return [pin, wiring === "socket" ? [socket, terminal] : [terminal, socket]];
  }));
  return { pins, shape: "adapter", points, bounds };
}

/**
 * Places off-board parts beside the hub: on the side where their wires land, level with those
 * spots, pushed apart so cards don't overlap.
 */
function placeOffboard(placements: LayoutPlacement[], wires: LayoutWire[], hub: Hub, partInfo: (id: string) => PartInfo | undefined, wiring: AdapterWiring) {
  const avg = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / ns.length;
  const plans = placements.map((pl) => {
    const info = partInfo(pl.partId);
    const pins = info?.pins ?? [];
    const adapter = info?.adapter;
    const targets: [number, number][] = [];
    for (const w of wires) {
      for (const [mine, other] of [[w.from, w.to], [w.to, w.from]]) {
        const target = parsePinEnd(mine)?.ref === pl.ref ? hub.at(other) : null;
        if (target) targets.push(target);
      }
    }
    const body = !adapter ? info?.body : undefined;
    const len = adapter ? adapter.length * MM : body ? body.length * MM : Math.max(110, pins.length * 20 + 30);
    return {
      pl,
      pins,
      plug: info?.femalePlug,
      copies: info?.pinCopies ?? 1,
      adapter,
      body,
      len,
      side: targets.length && avg(targets.map((t) => t[1])) < (hub.top + hub.bottom) / 2 ? ("top" as const) : ("bottom" as const),
      center: targets.length ? avg(targets.map((t) => t[0])) : hub.x0 + len / 2,
      x0: 0,
    };
  });

  for (const side of ["top", "bottom"] as const) {
    const cards = plans.filter((p) => p.side === side).sort((a, b) => a.center - b.center);
    let next = hub.x0;
    for (const c of cards) {
      c.x0 = Math.max(next, c.center - c.len / 2);
      next = c.x0 + c.len + CARD.spacing;
    }
    let limit = hub.x1;
    for (const c of [...cards].reverse()) {
      c.x0 = Math.min(c.x0, limit - c.len);
      limit = c.x0 - CARD.spacing;
    }
  }

  const cards = new Map<string, OffboardCard>();
  for (const { pl, pins, plug, copies, adapter, body, len, side, x0 } of plans) {
    const depth = adapter ? adapter.depth * MM : body ? bodyDepth(body) * MM : CARD.depth;
    const y0 = side === "bottom" ? hub.bottom + CARD.gap : hub.top - CARD.gap - depth;
    const bounds = { x0, x1: x0 + len, y0, y1: y0 + depth };
    if (adapter) {
      cards.set(pl.ref, adapterCard(pl, pins, bounds, adapter, wiring, plug));
      continue;
    }
    if (body) {
      // Its pins under the body as they really are: the first row along the edge facing the hub, the
      // second along the far edge running back, turned so the part reads the right way round.
      const n = pins.length / 2, mid = x0 + len / 2, dir = side === "bottom" ? -1 : 1, edge = body.edge * MM;
      const [near, far] = side === "bottom" ? [y0 + edge, y0 + depth - edge] : [y0 + depth - edge, y0 + edge];
      const points = new Map(pins.map((pin, i): [string, PointRef[]] => {
        const at: [number, number] = i < n ? [mid + dir * (i - (n - 1) / 2) * 20, near] : [mid - dir * (i - n - (n - 1) / 2) * 20, far];
        return [pin, [{ at, name: `${pl.ref} ${pin}` }]];
      }));
      cards.set(pl.ref, { pins, shape: "body", points, bounds });
      continue;
    }
    const header = side === "bottom" ? y0 + 10 : y0 + depth - 10; // pin row faces the hub
    const first = x0 + len / 2 - (pins.length - 1) * 10;
    const points = new Map(pins.map((pin, i): [string, PointRef[]] => {
      const point: PointRef = { at: [first + 20 * i, header], name: `${pl.ref} ${pin}`, ...(plug ? { plug } : {}) };
      return [pin, Array.from({ length: copies }, () => point)];
    }));
    cards.set(pl.ref, { pins, shape: "card", points, bounds });
  }
  return cards;
}

/**
 * Off-board cards for a layout. On a breadboard they sit beside it; with no breadboard (cols 0) the
 * terminal adapter takes the board's place and the other parts gather around it.
 */
function offboardCards(layout: BoardLayout, cols: number, boards: number, partInfo: (id: string) => PartInfo | undefined, wiring: AdapterWiring) {
  const offboard = layout.placements.filter((pl) => pl.offboard);
  const hubPl = cols === 0 ? offboard.find((pl) => partInfo(pl.partId)?.adapter) : undefined;
  if (!hubPl) {
    const at = (end: string) => {
      const ref = parseHole(end, cols, boards);
      return ref ? pos(ref) : null;
    };
    return placeOffboard(offboard, layout.wires, { x0: 10, x1: boardWidth(cols, boards) - 10, ...BOARD_EDGE, at }, partInfo, wiring);
  }
  const info = partInfo(hubPl.partId)!;
  const hubCard = adapterCard(hubPl, info.pins, hubBounds(info.adapter!), info.adapter!, wiring, info.femalePlug);
  const at = (end: string) => {
    const pinEnd = parsePinEnd(end);
    return pinEnd?.ref === hubPl.ref ? hubCard.points.get(pinEnd.pin)?.[0].at ?? null : null;
  };
  const b = hubCard.bounds;
  const hub = { x0: b.x0 + 10, x1: b.x1 - 10, top: b.y0, bottom: b.y1, at };
  const cards = placeOffboard(offboard.filter((pl) => pl !== hubPl), layout.wires, hub, partInfo, wiring);
  cards.set(hubPl.ref, hubCard);
  return cards;
}

/** Turns a validated layout into board items: one part per placement, then the wires. */
export function layoutItems(
  layout: BoardLayout,
  cols: number,
  partInfo: (id: string) => PartInfo | undefined,
  boards = 1,
  adapterWiring: AdapterWiring = "terminal",
): Item[] {
  const cards = offboardCards(layout, cols, boards, partInfo, adapterWiring);
  const headerPins = new Map<string, PointRef[]>(); // "PWR1.GND" → the header's GND pins, in order

  const parts = layout.placements.map((pl): Part | null => {
    const info = partInfo(pl.partId);
    const name = info?.name ?? pl.partId;
    const dark = !!info && ["Microcontroller", "Display"].includes(info.category);
    const card = cards.get(pl.ref);
    if (card) {
      const holes = card.pins.map((pin) => card.points.get(pin)![0]);
      const draw = card.shape === "adapter" ? "adapter" : card.shape === "body" ? "seg7" : "offboard";
      return {
        id: `p:${pl.ref}`, comp: pl.ref, kind: "part", draw, holes, legs: card.pins, name: `${pl.ref} · ${name}`,
        label: pl.ref, tone: /^servo/.test(pl.partId) ? "servo" : dark ? "dark" : "light", bounds: card.bounds,
        ...(info?.body ? { body: partBody(info.body) } : {}),
        ...(card.shape === "adapter" && info?.adapter ? { adapter: info.adapter } : {}),
      };
    }
    const rails = info?.powerModule ? acrossRails(pl.pins, cols, boards) : null;
    if (info?.powerModule && rails) {
      const out = powerModuleOut(rails[0], cols, boards);
      const { pt, ...bounds } = powerModuleArea(rails[0], out);
      const names = info.powerModule.header;
      const header = powerHeaderSpots(names.length).map(([u, v], i): PointRef => ({ at: pt(u, v), name: `${pl.ref} ${names[i]}` }));
      header.forEach((point, i) => {
        const key = `${pl.ref}.${names[i]}`;
        headerPins.set(key, [...(headerPins.get(key) ?? []), point]);
      });
      return {
        id: `p:${pl.ref}`, comp: pl.ref, kind: "part", draw: "power", holes: rails, legs: pl.pins.map((p) => p.pin),
        name: `${pl.ref} · ${name}`, label: pl.ref, power: { out, ...pl.jumpers, header }, bounds,
      };
    }
    if (info?.body) {
      // Drawn in the part's own pin order, which says which row is which.
      const byPin = new Map(pl.pins.map((p) => [p.pin, parseHole(p.hole, cols, boards)]));
      const ordered = info.pins.map((pin) => byPin.get(pin) ?? null);
      if (dipFits(ordered, info.body.rows)) {
        return {
          id: `p:${pl.ref}`, comp: pl.ref, kind: "part", draw: "seg7", holes: ordered, legs: info.pins, name: `${pl.ref} · ${name}`, label: pl.ref,
          body: partBody(info.body), bounds: bodyArea(ordered, info.body),
        };
      }
    }
    const holes = pl.pins.map((p) => parseHole(p.hole, cols, boards)).filter((r): r is Ref => r !== null);
    if (!holes.length) return null; // its holes aren't on this board (a layout saved for another one): nothing to draw
    const tone =
      /^res-/.test(pl.partId) ? "resistor"
      : /^led/.test(pl.partId) ? "led"
      : /^cap-/.test(pl.partId) ? "capacitor"
      : /^hc-sr04/.test(pl.partId) ? "sonar"
      : dark ? "dark" : "light";
    const round = holes.length === 2 && info?.round;
    // An upright module is drawn in the part's own pin order, which says which way it faces.
    const byPin = new Map(pl.pins.map((p) => [p.pin, parseHole(p.hole, cols, boards)]));
    const standing = info?.upright ? info.pins.map((pin) => byPin.get(pin)).filter((r): r is Ref => !!r) : [];
    const upright = info?.upright && standing.length === info.pins.length && inOneRow(standing) ? info.upright : undefined;
    return {
      id: `p:${pl.ref}`,
      comp: pl.ref,
      kind: "part",
      draw: upright ? "upright" : round ? "round" : holes.length === 2 ? "lead2" : "module",
      ...(round ? { diameter: round * MM } : {}),
      ...(upright ? { upright, bounds: uprightArea(standing as HoleRef[], upright) } : {}),
      holes: upright ? standing : holes,
      legs: upright ? info!.pins : pl.pins.map((p) => p.pin),
      name: `${pl.ref} · ${name}`,
      label: pl.ref,
      tone,
    };
  }).filter((part) => part !== null);

  // What sits in the same 5-hole strip as a wire end, e.g. "U1 D21".
  const strip = new Map<string, string>();
  const stripKey = (ref: HoleRef) => `${ref.b ?? 1}:${ref.c}${rowIndex(ref.r) < 5 ? "lo" : "hi"}`;
  for (const pl of layout.placements) {
    for (const p of pl.pins) {
      const ref = parseHole(p.hole, cols, boards);
      if (ref && isHole(ref)) strip.set(stripKey(ref), `${pl.ref} ${p.pin}`);
    }
  }
  const endNote = (ref: Ref) => (isHole(ref) ? strip.get(stripKey(ref)) ?? "" : "");
  // Wires to a pin name with several connections (a power module's GND header pins, a terminal
  // adapter's terminal and socket) take them in turn: the first "PWR1.GND" gets the first GND pin.
  const taken = new Map<string, number>();
  const endRef = (text: string): Ref | null => {
    const pinEnd = parsePinEnd(text);
    if (!pinEnd) return parseHole(text, cols, boards);
    const key = `${pinEnd.ref}.${pinEnd.pin}`, n = taken.get(key) ?? 0;
    taken.set(key, n + 1);
    return (cards.get(pinEnd.ref)?.points.get(pinEnd.pin) ?? headerPins.get(key))?.[n] ?? null;
  };

  const wires: Wire[] = [];
  layout.wires.forEach((w, i) => {
    const a = endRef(w.from), b = endRef(w.to);
    if (!a || !b) return;
    wires.push({ id: `w:${i}`, comp: "wires", kind: "wire", color: WIRE_COLORS[w.color] ?? "--w-sda", a, b, name: w.label, an: endNote(a), bn: endNote(b) });
  });
  return [...parts, ...wires];
}

/** The layout as plain text, for the designer's context. */
export function layoutText(layout: BoardLayout): string {
  const lines = [
    ...layout.placements.map((p) =>
      p.offboard
        ? `- ${p.ref} (${p.partId}): off the board, wired with jumpers`
        : `- ${p.ref} (${p.partId}): ${p.pins.map((x) => `${x.pin}→${x.hole}`).join(", ")}${p.jumpers ? `; jumpers: top ${p.jumpers.top}, bottom ${p.jumpers.bottom}` : ""}`),
    ...layout.wires.map((w, i) => `- Wire ${i + 1} ${w.color} "${w.label}": ${w.from} → ${w.to}`),
    ...layout.notes.map((n) => `- Note: ${n}`),
  ];
  return lines.join("\n");
}

