import { SIZES, fitSummary, refName, refSub, type SizeKey } from "./board";
import { COMPS, ESP_BOT, ESP_TOP, ORDER, buildItems, espWires, itemTags } from "./circuit";
import { AVOIDED_PINS, partsList } from "./parts";
import { IDE_SETUP, SKETCH, SKETCH_FILENAME } from "./sketch";
import { STEPS, TROUBLESHOOTING } from "./steps";
import type { Ref } from "./types";

const hole = (ref: Ref, note?: string) => {
  const sub = note || refSub(ref);
  return sub ? `${refName(ref)} (${sub})` : refName(ref);
};

const header = (names: string[]) => names.map((n, i) => `${i + 1} ${n}`).join(", ");

/**
 * Plain-text description of the whole build on the chosen breadboard: placement, every part and
 * wire hole by hole, pins, parts, steps and the test sketch. The chat model gets this as context.
 */
export function buildSpec(sizeKey: SizeKey): string {
  const size = SIZES[sizeKey];
  const items = size.rails ? buildItems(size.layout) : [];
  const tags = itemTags(items);
  const out: string[] = [];

  out.push(
    "# ESP32 breadboard build",
    "",
    "## Breadboard",
    `- Selected board: ${size.name}, ${size.holes} holes, ${size.cols} columns, ${size.rails ? "with" : "without"} power rails.`,
    `- Fit: ${fitSummary(size).text}`,
    "- Hole names are row letter + column number, e.g. j12. In each column, holes a–e are connected to each other and f–j are connected to each other; the center channel separates e from f.",
    "- Power rails (Top +, Top −, Bottom −, Bottom +) each run the full length of the board. Some boards split the rails halfway; bridge the break if so.",
    "- The app draws the board vertically: column 1 at the top, rows a–j left to right, the Bottom rails on the left edge and the Top rails on the right edge.",
    "",
    "## ESP32 placement",
    "- ESP32 DevKit V1, 30-pin (ESP32-WROOM-32), lengthwise with the USB end at column 1, filling columns 1–15; the antenna overhangs columns 16–18.",
    `- Header pins sit in rows b and j, so the module covers rows b–j (nine rows).`,
    `- Row-b header (3V3 side), by column: ${header(ESP_BOT)}. Each has one free hole beside it in row a; every jumper starts there.`,
    `- Row-j header, by column: ${header(ESP_TOP)}. These pins have no free hole beside them and aren't used.`,
    "",
  );

  out.push("## Wiring (place parts first, then wires; P/W numbers match the app's table)");
  if (!items.length) {
    out.push("No wiring layout: this board is too small for the build (see Fit).", "");
  }
  for (const comp of ORDER) {
    const group = items.filter((it) => it.comp === comp);
    if (!group.length) continue;
    const c = COMPS[comp];
    out.push(`### ${c.name}`, c.desc);
    for (const it of group) {
      out.push(it.kind === "part"
        ? `- ${tags.get(it.id)} ${it.name}: ${it.holes.map((h, i) => hole(h, it.legs[i])).join(", ")}${it.legText ? `, ${it.legText}` : ""}`
        : `- ${tags.get(it.id)} ${it.name}: ${hole(it.a, it.an)} → ${hole(it.b, it.bn)}`);
    }
    out.push(...c.notes.map((n) => `- Note: ${n}`), "");
  }

  const pins = espWires(items);
  if (pins.length) {
    out.push("## ESP32 pins used");
    for (const w of pins) out.push(`- ${w.an.replace("ESP32 ", "")}: free hole ${refName(w.a)} → ${refName(w.b)} (${w.name})`);
    out.push("");
  }

  out.push("## Pins this build avoids", ...AVOIDED_PINS.map(([p, why]) => `- ${p} ${why}`), "");
  out.push("## Parts list", ...partsList(size).map(([qty, part, note]) => `- ${qty} × ${part}. ${note}`), "");
  out.push("## Build steps", ...STEPS.map(([title, body], i) => `${i + 1}. ${title}: ${body}`), "");
  out.push("## Troubleshooting", ...TROUBLESHOOTING.map(([problem, fix]) => `- ${problem}: ${fix}`), "");
  out.push("## Arduino IDE setup", ...IDE_SETUP.map((line) => `- ${line}`), "");
  out.push(`## Test sketch (${SKETCH_FILENAME})`, "```cpp", SKETCH.trimEnd(), "```");

  return out.join("\n");
}
