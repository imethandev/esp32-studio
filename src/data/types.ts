export type RowLetter = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j";
export type RailKey = "T+" | "T-" | "B-" | "B+";

/** b: 2 for the second of two half boards clipped together end to end; columns are as printed on that board. */
export type HoleRef = { r: RowLetter; c: number; b?: 2 };
export type RailRef = { rail: RailKey; c: number; b?: 2 };
/** A spot off the breadboard, in board coordinates: a module's pin reached with a female-to-male jumper. */
export type PointRef = {
  at: [number, number];
  name: string;
  /** A socket in a part's female plug (a servo's cable): the jumper's male pin goes in. Otherwise a header pin the jumper's female end goes onto. */
  plug?: true;
};
export type Ref = HoleRef | RailRef | PointRef;

export type CompKey = "power" | "pot" | "led" | "btn" | "oled" | "dht";
export type Filter = CompKey | "all";

/** Group an item belongs to: a CompKey in the starter guide, a part ref ("U1") in projects. */
export type Group = string;

export type WireColor = `--w-${"gnd" | "pwr" | "pot" | "led" | "btn" | "scl" | "sda" | "dht"}`;

export type Wire = {
  id: string;
  comp: Group;
  kind: "wire";
  color: WireColor;
  a: Ref;
  b: Ref;
  name: string;
  /** Note under the "from" hole. */
  an: string;
  /** Note under the "to" hole. */
  bn?: string;
  straight?: boolean;
};

/** Hand-drawn shapes for the starter guide, plus generic "lead2" and "module" shapes for project parts. */
export type PartDraw = "pot" | "resH" | "resV" | "led" | "btn" | "oled" | "dht" | "lead2" | "round" | "upright" | "module" | "offboard" | "power" | "adapter" | "seg7";

/** A terminal adapter's board in mm (along its screw terminals, and across) and the dev board that sits on it. */
export type AdapterShape = { length: number; depth: number; board: "esp32-s3-devkitc" | "esp32-devkit-v1" };

/** What a power module's jumper sets one side's pair of rails to. */
export type RailSupply = "3.3V" | "5V" | "off";

export type Part = {
  id: string;
  comp: Group;
  kind: "part";
  draw: PartDraw;
  holes: Ref[];
  legs: string[];
  name: string;
  legText?: string;
  /** Short label drawn on generic parts, e.g. "U1". */
  label?: string;
  /** Body style for generic parts. */
  tone?: "dark" | "light" | "resistor" | "led" | "capacitor" | "sonar" | "servo";
  /** Across a "round" part's body, in board units. */
  diameter?: number;
  /** An "upright" module's size in mm; uprightArea() turns it into board space. */
  upright?: { width: number; depth: number };
  /**
   * A power module (the MB102) lying across the rails: which way it hangs off the board (-1 past
   * column 1, 1 past the last column), how its jumpers are set (unknown in older layouts), and the
   * header pins on top, which are wire ends.
   */
  power?: { out: 1 | -1; top?: RailSupply; bottom?: RailSupply; header: PointRef[] };
  /** A terminal adapter's size and the dev board drawn on it; its pins are its terminals. */
  adapter?: AdapterShape;
  /** A body bigger than its pins (a 7-segment display), in mm: along its pin rows, past the outer rows, and across in all, and its digits. */
  body?: { length: number; edge: number; depth: number; digits: number };
  /** Outline of a part that reaches past its holes (an off-board card, an upright module), in board coordinates. The canvas grows to fit it. */
  bounds?: { x0: number; y0: number; x1: number; y1: number };
};

export type Item = Wire | Part;

/**
 * Column positions on a board with power rails: pot, LED, button, OLED, DHT22, and the
 * + and − rail bridges (BR, BM).
 */
export type Layout = { P: number; L: number; B: number; O: number; D: number; BR: number; BM: number };

export type BoardSize =
  | { name: string; holes: number; cols: number; rails: false; boards?: 1 }
  | { name: string; holes: number; cols: number; rails: true; layout: Layout; boards?: 1 | 2 };
