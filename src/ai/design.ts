import { tool } from "ai";
import { z } from "zod";
import { PROJECT_BOARDS, workspaceGrid } from "../data/board";
import { BUILT_IN_PARTS, CATEGORIES } from "../data/library";
import { WIRE_COLORS, layoutText, validateLayout, type BoardLayout, type WireColorName } from "../data/layout";
import { checkPower, mergeItems, powerText } from "../data/power";
import { CODE_TOOL, DESIGN_TOOL, type ProjectContext } from "../data/project";

const COLOR_NAMES = Object.keys(WIRE_COLORS) as [WireColorName, ...WireColorName[]];
const SUPPLY = z.enum(["3.3V", "5V", "off"]);

const layoutSchema = z.object({
  placements: z.array(
    z.object({
      ref: z.string().describe('Short reference shown on the board, e.g. "U1", "R1", "LED1"'),
      partId: z.string().describe("partId from the project's parts list"),
      offboard: z
        .boolean()
        .optional()
        .describe("true for a part that sits beside the breadboard and connects by jumpers (onto header pins, or into a female plug); give it no pins"),
      pins: z.array(
        z.object({
          pin: z.string().describe("Pin name exactly as listed for the part"),
          hole: z.string().describe('Main hole like "e12", or a rail hole like "B+12"'),
        }),
      ),
      jumpers: z
        .object({ top: SUPPLY, bottom: SUPPLY })
        .optional()
        .describe("Power modules only (the MB102): what each side's jumper is set to; top feeds T+/T-, bottom feeds B+/B-"),
    }),
  ),
  wires: z.array(
    z.object({
      from: z.string().describe('Hole like "a5" or "B-12", an off-board part\'s pin like "DISP1.SDA", or a power module\'s header pin like "PWR1.5V"'),
      to: z.string().describe('Hole like "f21" or "T+20", an off-board part\'s pin like "DISP1.SDA", or a power module\'s header pin like "PWR1.5V"'),
      color: z.enum(COLOR_NAMES).describe("red for power, black for ground, other colors for signals"),
      label: z.string().describe('What it connects, e.g. "D21 to OLED SDA"'),
    }),
  ),
  notes: z.array(z.string()).optional().describe("A few short build notes: what to place first, what to watch for"),
  additions: z
    .array(
      z.object({
        partId: z.string().optional().describe("Its partId in the library (e.g. res-10k, cap-10u, mb102), if it has one"),
        name: z.string().describe('What to add, e.g. "Resistor, 10 kΩ"'),
        qty: z.number().int().positive(),
        level: z.enum(["critical", "optional"]).describe("critical: without it something can be damaged, the supply can trip, or it won't work; optional: it makes the build more reliable"),
        why: z.string().describe("One sentence: what it does and where it goes"),
      }),
    )
    .optional()
    .describe("Parts this circuit needs that the project doesn't have. The user sees them as a list with Critical or Optional badges, beside what the power check finds itself."),
});

const layoutShape: z.ZodType<BoardLayout> = layoutSchema.omit({ additions: true }).extend({ notes: z.array(z.string()) });

/** Library parts the designer can suggest adding: the passives, semiconductors and power parts that fix power problems. */
const FIX_PARTS = BUILT_IN_PARTS.filter((p) => ["Passive", "Semiconductor", "Power"].includes(p.category) && p.pins.length);
const partName = (project: ProjectContext) => (id: string) => project.parts.find((p) => p.id === id)?.name ?? BUILT_IN_PARTS.find((p) => p.id === id)?.name;

/** The project details the client sends (ProjectContext), checked before use. */
export const projectSchema: z.ZodType<ProjectContext> = z.object({
  name: z.string(),
  description: z.string(),
  board: z.enum(["half", "full", "halves", "adapter"]).nullable(),
  adapterWiring: z.enum(["terminal", "socket"]).optional(),
  parts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      category: z.enum(CATEGORIES),
      pins: z.array(z.string()),
      footprint: z.string(),
      notes: z.string(),
      overhang: z.number().int().nonnegative().optional(),
      upright: z.object({ width: z.number().positive(), depth: z.number().nonnegative() }).optional(),
      femalePlug: z.literal(true).optional(),
      powerModule: z.object({ header: z.array(z.string()) }).optional(),
      pinCopies: z.number().int().positive().optional(),
      body: z.object({ length: z.number().positive(), edge: z.number().nonnegative(), rows: z.number().int().positive(), digits: z.number().int().positive().optional() }).optional(),
      headerSide: z.enum(["left", "right"]).optional(),
      adapter: z.object({ length: z.number().positive(), depth: z.number().positive(), board: z.enum(["esp32-s3-devkitc", "esp32-devkit-v1"]) }).optional(),
      qty: z.number().int().positive(),
    }),
  ),
  layout: layoutShape.nullable(),
  code: z.object({ version: z.number().int().positive(), text: z.string() }).nullable(),
});

/**
 * design_board: validates a complete layout and reports problems so the model can fix them.
 * write_code: saves the whole sketch; the browser stores each call as a new version.
 */
export function projectTools(project: ProjectContext) {
  let version = project.code?.version ?? 0;
  return {
    [CODE_TOOL]: tool({
      description: "Save the project's complete ESP32 sketch, replacing the current code. Each call becomes a new version the user can compare with the last.",
      inputSchema: z.object({
        code: z.string().min(1).describe("The complete sketch (Arduino C++ for the ESP32), not an excerpt or a diff."),
        summary: z.string().describe("One short line on what this version changes, e.g. \"Blink the LED on D23 every 500 ms\"."),
      }),
      execute: async ({ code }) => ({ ok: true, version: ++version, lines: code.split("\n").length }),
    }),
    [DESIGN_TOOL]: tool({
      description: "Save a complete breadboard layout for this project, replacing the current one. It is checked for pin and hole mistakes first.",
      inputSchema: layoutSchema,
      execute: async ({ additions, ...input }) => {
        // Kept even without a breadboard, so earlier design calls in the chat history still match a tool.
        if (!project.board) return { ok: false, errors: ["The project has no breadboard. Ask the user to add one from the parts list first."] };
        const { cols, boards } = workspaceGrid(project.board);
        const layout = { ...input, notes: input.notes ?? [] };
        const errors = validateLayout(layout, cols, project.parts, boards);
        if (errors.length) return { ok: false, errors };
        // Wiring that could burn something and can be fixed with the project's own parts goes back to be fixed.
        const power = checkPower(layout, cols, project.parts, boards);
        if (power.errors.length) return { ok: false, errors: power.errors };
        return {
          ok: true,
          placements: input.placements.length,
          wires: input.wires.length,
          // The board it was checked against, so the app saves the layout for that board even if the
          // project's board changed while the reply streamed.
          board: project.board,
          power: { supplies: power.supplies, items: mergeItems(power.items, additions ?? [], partName(project)), warnings: power.warnings },
        };
      },
    }),
  };
}

export function projectInstructions(p: ProjectContext): string {
  if (!p.board) {
    return [
      `You are the layout designer in Breadboard Studio, helping someone build "${p.name}".`,
      p.description ? `What it should do: ${p.description}` : "",
      "",
      "The project has no breadboard yet, so you can't design a layout. If they ask for one, tell them to add a half or full breadboard from the parts list on the project page first (or an ESP32 terminal adapter for their dev board). Meanwhile, answer questions about their parts briefly and practically.",
      "",
      "## Parts in this project",
      ...(p.parts.length ? p.parts.map((x) => `- ${x.name} × ${x.qty}. Pins: ${x.pins.join(", ")}.${x.notes ? ` Notes: ${x.notes}` : ""}`) : ["- None yet."]),
    ].join("\n");
  }
  const setup = p.board === "adapter" ? ADAPTER_SETUP : breadboardSetup(PROJECT_BOARDS[p.board]);
  const lines = [
    `You are the layout designer in Breadboard Studio, helping someone build "${p.name}" on ${setup.on}.`,
    p.description ? `What it should do: ${p.description}` : "",
    "",
    setup.heading,
    ...setup.lines,
    ...(p.parts.some((x) => x.adapter) ? [ADAPTER_WIRING_LINE[p.adapterWiring ?? "terminal"]] : []),
    "",
    "## Parts in this project",
    ...(p.parts.length
      ? p.parts.map((x) => `- ${x.name} (partId ${x.id}) × ${x.qty}. Pins: ${x.pins.join(", ")}. Footprint: ${x.footprint}${x.notes ? ` Notes: ${x.notes}` : ""}`)
      : ["- None yet. Ask the user to add parts on the project page before designing."]),
    "",
    "## Current layout",
    p.layout ? layoutText(p.layout) : "None yet.",
    ...(p.layout ? ["", "## Power check of the current layout", ...powerText(checkPower(p.layout, workspaceGrid(p.board).cols, p.parts, workspaceGrid(p.board).boards))] : []),
    "",
    p.code ? `## Current code (version ${p.code.version})\n\`\`\`cpp\n${p.code.text}\n\`\`\`` : "## Current code\nNone yet.",
    "",
    "## How to work",
    `- When asked for a layout or a change, call ${DESIGN_TOOL} with the COMPLETE layout: every part you place and every wire. It replaces the current layout.`,
    `- Use only the parts listed, each at most its quantity. ${setup.pinRule}`,
    `- ${setup.powerRule}`,
    "- Spread parts out so they don't collide, keep wires short, and follow each part's footprint. Red for power, black for ground, other colors for signals; label every wire by what it connects.",
    `- If ${DESIGN_TOOL} reports problems, fix all of them and call it again.`,
    "- After it succeeds, explain briefly: which pins each part uses and why, and what to place first. If the power check lists parts to add, say in one sentence which are critical and must be in place before powering on. The list itself shows under the board update, with a link to add each part, so don't list them again. Never use parts that aren't listed.",
    "",
    "## Power",
    `- Every layout gets a power check when ${DESIGN_TOOL} saves it. It traces each net and looks for shorts, parts plugged in reversed, 5 V reaching an ESP32 pin, LEDs and display segments with no resistor, motors on a pin or without a flyback diode, and supplies asked for more current than they have: a USB port gives about 500 mA, and the ESP32 takes up to 250 mA of it in Wi-Fi bursts; the dev board's 3.3 V regulator can spare about 250 mA; the MB102 gives about 700 mA. Wiring you can fix with the project's own parts comes back as problems to fix. Parts the project lacks come back as a list the user sees with Critical or Optional badges.`,
    "- Think the power through before you save: what each part draws and from which supply, which outputs reach a pin at 5 V, which LEDs need a resistor, and whether a motor or servo could trip the USB port. Use the project's resistors where they're needed. When the circuit needs a part the project lacks, put it in additions: its partId, how many, critical or optional, and one sentence on what it does and where it goes. If it's critical, never wire around it in a way that would damage something built as drawn (an LED straight to a pin, a motor on a pin, a 5 V output straight into a GPIO): leave that one connection out and say in a note where the missing part goes. The check adds what it finds itself, so list what it can't know, like a pull-up resistor or a level shifter.",
    `- Library parts you can suggest adding: ${FIX_PARTS.map((x) => `${x.id} (${x.name})`).join(", ")}.`,
    "",
    "## Code",
    `- The project has one Arduino sketch for the ESP32. To write or change it, call ${CODE_TOOL} with the COMPLETE sketch and a one-line summary of what changed. Each call is saved as a new version the user can compare, so only call it when the code actually changes.`,
    "- Write code when the user asks for it. When you change the layout and code already exists, update the code to match the new pins in the same reply; if there's no code yet, offer to write it.",
    "- Use the ESP32 pins from the current layout, defined as named constants at the top. Note any library to install in a comment. Keep it readable for a beginner: short comments, and Serial output at 115200 baud so they can see it working.",
    "- Don't paste the sketch into your reply; it shows in the code panel. Say briefly what it does and what changed.",
    "",
    "- For other questions, answer briefly and practically.",
  ];
  return lines.join("\n");
}

type Setup = { on: string; heading: string; lines: string[]; pinRule: string; powerRule: string };

/** What the designer needs to know about a breadboard setup. */
function breadboardSetup(board: (typeof PROJECT_BOARDS)[keyof typeof PROJECT_BOARDS]): Setup {
  const boardLines =
    board.boards === 2
      ? [
          `- Two half breadboards clipped together end to end, ${board.cols} columns each. Board 1's main holes are row letter + column: a1–j${board.cols}. Board 2 continues past board 1's column ${board.cols}; write its holes with a 2: prefix and its own printed columns: 2:a1–2:j${board.cols} (2:a1 sits by the joint). In each column of each board, holes a–e are connected to each other and f–j are connected to each other; the center gap separates e from f.`,
          "- Each board has its own four power rails: T+ and T- beside row j, B- and B+ beside row a, written like B+12 or T-3 on board 1 and 2:B+12 or 2:T-3 on board 2. Nothing connects across the joint: to power parts on board 2, run a red wire from a board-1 + rail to the same rail on board 2 (e.g. B+30 → 2:B+1) and a black one for −. Bridge top and bottom rails with wires if you use both.",
          "- Keep each part on one board; only a two-lead part like a resistor may reach across the joint. Put the microcontroller at an outer end as its footprint says (board 1's column 1 end, or board 2's last column for one whose USB end goes at the last column), and spread the other parts over the rest.",
        ]
      : [
          `- ${board.cols} columns. Main holes are row letter + column: a1–j${board.cols}. In each column, holes a–e are connected to each other and f–j are connected to each other; the center gap separates e from f.`,
          "- Four power rails run the full length: T+ and T- beside row j, B- and B+ beside row a. Write rail holes as rail + column, e.g. B+12 or T-3. Rails are separate from the main holes; bridge top and bottom rails with wires if you use both.",
        ];
  return {
    on: `${board.boards === 2 ? "" : "a "}${board.label}`,
    heading: board.boards === 2 ? "## The breadboards" : "## The breadboard",
    lines: [
      ...boardLines,
      "- Two pins never share a hole, and a wire never goes into a hole a pin uses: use another hole in the same 5-hole strip. Nothing goes in holes under a module.",
      "- Modules with header pins (displays, sensor breakouts, relay modules, the motor) can sit off the board instead: set offboard true and give no pins, then run one wire per pin you need from REF.PIN (e.g. DISP1.SDA) to a hole — a female-to-male jumper. Each pin takes one jumper, or two on a 1-into-2 terminal adapter (wire from the same REF.PIN twice). Do this when the user asks to plug a part in with jumpers, or when a module would cover holes you need.",
      "- A power module (the MB102) plugs onto one end of the board: its four pins go in T+, T-, B-, B+ in one column (column 1, or the last), each in the rail its name says, and it covers the main holes in that column and the 3 next to it. Always set its jumpers: top feeds T+/T-, bottom feeds B+/B-, each \"3.3V\", \"5V\" or \"off\". The pins on its header (3V3 ×2, 5V ×2, GND ×4) are live whenever it's on, whatever the jumpers say: run a wire from one, like PWR1.5V, to a hole (a female-to-male jumper) for an extra supply point, one jumper per pin. Use them when a rail is set to the other voltage or you need both 3.3 V and 5 V.",
      "- Parts that connect only through sockets (the servo's and keypad's plugs, the ESP32 terminal adapters; their footprint says \"Off the board only\") can never go in holes: always set offboard true and run a wire from each socket you need, like SERVO1.SIG, to a hole. Those wires are male-to-male jumpers.",
    ],
    pinRule: "Every pin of a placed part gets exactly one hole; use pin names exactly as listed.",
    powerRule: "Power logic parts from the microcontroller's 3.3 V pin through the rails. If the project has a power module (like the MB102), use it for parts that need 5 V or more current, never let two supplies drive the same rail, and join the grounds. Without one, 5 V parts take it from the dev board's VIN (or 5V) pin, seating the board so that pin has a free hole (its footprint says how), on rails that carry nothing else. Never put 5 V on an ESP32 GPIO.",
  };
}

/** With no breadboard (or it switched off), everything wires straight to a terminal adapter. */
const ADAPTER_SETUP: Setup = {
  on: "an ESP32 terminal adapter, without a breadboard (none in the project, or the user switched it off)",
  heading: "## The terminal adapter (no breadboard)",
  lines: [
    "- There's no breadboard. The dev board (the ESP32-S3-DevKitC-1 or the DevKit V1, whichever the adapter fits) sits on the terminal adapter, so leave the dev board out of the layout and place the adapter: offboard true, no pins. Every other part sits off the board too (offboard true, no pins).",
    "- Every wire runs pin to pin, from a part's pin like KEY1.R1 to an adapter pin like EXP1.GPIO4 (pin names as the adapter lists them). Each adapter pin has a screw terminal and a spare socket, so it takes two wires; a part's own pin takes one. Plugs (the keypad's, the servo's) take male-to-male jumpers; modules with header pins take female-to-male jumpers.",
    "- Power comes from the adapter too: its 3V3, 5 V (5V or VIN) and GND pins, two wires each. Wire each part's power and ground straight to them.",
    "- Bare parts (a 7-segment display, LEDs, resistors, buttons, potentiometers) are wired the same way: the jumper's female end slides onto the part's pin or leg, so it's a female-to-male jumper from an adapter pin and a female-to-female one between two parts. Ignore any footprint advice about seating a part in holes. A part that needs a resistor in line (an LED, each segment of a 7-segment display) gets it as its own off-board part: wire the adapter pin to one leg and the other leg to the part.",
    "- Each part's pin takes one wire, and each adapter pin two. If several parts must share one signal or supply beyond that, say so. If the circuit needs a part the project lacks (resistors, say), say so and suggest adding it instead of leaving it out silently.",
  ],
  pinRule: "Every placement is off the board with no pins; use pin names exactly as listed in wires.",
  powerRule: "Power logic parts from the adapter's 3V3 and 5 V parts from its 5V or VIN, and run every part's GND to a GND pin. Never put 5 V on an ESP32 GPIO.",
};

/** Where the user wants wires to go on the terminal adapter. The app draws each pin's first wire there. */
const ADAPTER_WIRING_LINE = {
  terminal: "- On the terminal adapter the user wires into the screw terminals: a pin's first wire goes in its screw terminal (stripped wire or a jumper's pin), and a second on the same pin plugs into its spare socket beside the ESP32. Call them terminals in your explanation.",
  socket: "- On the terminal adapter the user prefers the spare sockets beside the ESP32: a pin's first wire plugs into its socket (a jumper's male end), and a second on the same pin goes in its screw terminal. Call them sockets in your explanation.",
};
