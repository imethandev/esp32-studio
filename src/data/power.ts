import { isRail } from "./board";
import { parseHole, parsePinEnd, type BoardLayout } from "./layout";
import { BUILT_IN_PARTS } from "./library";
import type { RailSupply } from "./types";

/**
 * The power check every saved layout gets: it traces which pins share a net (strips, rails, wires),
 * then looks for what burns parts or trips a USB port: shorts, reversed power, 5 V reaching an ESP32
 * pin, LEDs with no resistor, motors on a pin, and supplies asked for more current than they have.
 *
 * Wiring the designer can fix with the project's own parts comes back as errors. Parts it lacks come
 * back as items to add, critical (needed before powering on) or optional (makes it more reliable).
 */

export type PowerLevel = "critical" | "optional";
/** A part the circuit needs and the project lacks, as the chat lists it. */
export type PowerItem = { level: PowerLevel; partId?: string; name: string; qty: number; why: string };
/** What one supply is asked for: typical draw, the worst moment (motors starting, Wi-Fi bursts), and what it can give. */
export type PowerSupply = { name: string; mA: number; peak: number; limit: number };
export type PowerReport = { errors: string[]; items: PowerItem[]; warnings: string[]; supplies: PowerSupply[] };

/** What the check needs to know about each part in the project. */
type PartSpec = { id: string; name: string; pins: string[]; qty: number; powerModule?: { header: string[] } };

/**
 * A part's power needs: supply pins and the voltage range they take, ground pins, typical and peak
 * draw in mA, and outputs that swing to its supply voltage (5 V signals when it runs on 5 V).
 * `pullups` are I²C lines the module pulls up to its supply: 5 V there is out of spec, not a short.
 */
type Spec = { vcc: string[]; min: number; max: number; gnd: string[]; mA: number; peak?: number; outs?: string[]; pullups?: string[] };

const module3to5 = (vcc: string, outs: string[], mA: number): Spec => ({ vcc: [vcc], min: 3.3, max: 5.5, gnd: ["GND"], mA, outs });

// Typical figures from datasheets and common module boards; peaks are start-up, stall or radio bursts.
const SPECS: Record<string, Spec> = {
  "hc-sr04": { vcc: ["VCC"], min: 4.5, max: 5.5, gnd: ["GND"], mA: 15, outs: ["ECHO"] },
  "hall-module": { vcc: ["VCC"], min: 4.5, max: 24, gnd: ["GND"], mA: 5, outs: ["SIG"] },
  mq2: { vcc: ["VCC"], min: 4.5, max: 5.5, gnd: ["GND"], mA: 150, peak: 180, outs: ["DO", "AO"] },
  "pir-hc-sr501": { vcc: ["VCC"], min: 4.5, max: 20, gnd: ["GND"], mA: 1 },
  "servo-sg90": { vcc: ["V+"], min: 4.8, max: 6, gnd: ["GND"], mA: 150, peak: 650 },
  "relay-module": { vcc: ["VCC"], min: 4.5, max: 5.5, gnd: ["GND"], mA: 75, peak: 90 },
  uln2003: { vcc: ["VCC"], min: 5, max: 12, gnd: ["GND"], mA: 240, peak: 300 },
  l9110: { vcc: ["VCC"], min: 2.5, max: 12, gnd: ["GND"], mA: 10 },
  "ic-l293d": { vcc: ["VCC1"], min: 4.5, max: 7, gnd: ["GND1", "GND2", "GND3", "GND4"], mA: 20 },
  "ic-74hc595": { vcc: ["VCC"], min: 2, max: 6, gnd: ["GND"], mA: 1 },
  "ws2812-strip": { vcc: ["5V"], min: 3.5, max: 5.5, gnd: ["GND"], mA: 100, peak: 480 },
  "lcd1602-i2c": { vcc: ["VCC"], min: 3.3, max: 5.5, gnd: ["GND"], mA: 25, peak: 40, pullups: ["SDA", "SCL"] },
  "bluetooth-module": { vcc: ["VCC"], min: 3.6, max: 6, gnd: ["GND"], mA: 40 },
  "esp-01": { vcc: ["3V3"], min: 3, max: 3.6, gnd: ["GND"], mA: 80, peak: 300 },
  "rfid-rc522": { vcc: ["3.3V"], min: 2.5, max: 3.6, gnd: ["GND"], mA: 26, peak: 100 },
  bme280: { vcc: ["VIN"], min: 1.7, max: 3.6, gnd: ["GND"], mA: 1 },
  bmp280: { vcc: ["VCC"], min: 1.7, max: 3.6, gnd: ["GND"], mA: 1 },
  ssd1306: { vcc: ["VCC"], min: 3.3, max: 5.5, gnd: ["GND"], mA: 20, peak: 30 },
  dht22: { vcc: ["VCC"], min: 3.3, max: 6, gnd: ["GND"], mA: 2 },
  mpu6050: { vcc: ["VCC"], min: 3, max: 5.5, gnd: ["GND"], mA: 4 },
  vl53l0x: { vcc: ["VIN"], min: 2.6, max: 5.5, gnd: ["GND"], mA: 20, peak: 40 },
  max30102: { vcc: ["VIN"], min: 3.3, max: 5.5, gnd: ["GND"], mA: 5, peak: 50 },
  "ds1302-rtc": { vcc: ["VCC"], min: 2, max: 5.5, gnd: ["GND"], mA: 1 },
  "soil-moisture": { vcc: ["VCC"], min: 3.3, max: 5.5, gnd: ["GND"], mA: 5 },
  "buzzer-passive-module": { vcc: ["VCC"], min: 3.3, max: 5.5, gnd: ["GND"], mA: 30 },
  pcf8591: { vcc: ["VCC"], min: 2.5, max: 6, gnd: ["GND"], mA: 1, outs: ["SDA", "SCL"] },
  dht11: module3to5("VCC", ["DATA"], 3),
  "ds18b20-module": module3to5("VCC", ["DATA"], 2),
  joystick: module3to5("+5V", ["VRx", "VRy"], 1),
  "pot-module": module3to5("VCC", ["SIG"], 1),
  "light-sensor-module": module3to5("VCC", ["DO", "AO"], 5),
  "rain-sensor": module3to5("VCC", ["DO", "AO"], 5),
  "flame-sensor": module3to5("VCC", ["DO", "AO"], 5),
  "speed-sensor": module3to5("VCC", ["DO", "AO"], 10),
  "vibration-module": module3to5("VCC", ["DO"], 5),
  "button-module": module3to5("VCC", ["SIG"], 1),
  "touch-module": module3to5("VCC", ["SIG"], 3),
  "ir-obstacle": module3to5("VCC", ["OUT"], 10),
  "ir-receiver": module3to5("VCC", ["SIG"], 2),
  "water-level": module3to5("VCC", ["S"], 20),
  "rotary-encoder": module3to5("+", ["CLK", "DT"], 1),
};

/** Dev boards and the terminal adapters they sit on: USB-powered, with 3.3 V and 5 V pins and GPIOs. */
const HOSTS: Record<string, { mA: number; peak: number }> = {
  "esp32-devkit-v1": { mA: 80, peak: 250 },
  "esp32-terminal-30": { mA: 80, peak: 250 },
  "esp32-s3-devkitc-1": { mA: 90, peak: 250 },
  "esp32-s3-breakout": { mA: 90, peak: 250 },
  "freenove-esp32s3-display-28": { mA: 150, peak: 350 },
};
const USB_LIMIT = 500;
/** What the dev board's 3.3 V regulator can spare for other parts beside the ESP32's own Wi-Fi bursts. */
const LDO_SPARE = 250;
const MODULE_LIMIT = 700;

/** Bare LEDs: each of `lit` needs a resistor in line, unless the common side has one. */
const LEDS: Record<string, { lit: string[]; common: string[]; what: string }> = {
  "led-5mm": { lit: ["Anode"], common: ["Cathode"], what: "LED" },
  "seg7-1": { lit: ["a", "b", "c", "d", "e", "f", "g", "DP"], common: ["COM1", "COM2"], what: "segment" },
  "seg7-4": { lit: ["a", "b", "c", "d", "e", "f", "g", "DP"], common: ["D1", "D2", "D3", "D4"], what: "segment" },
};
const LED_MA = 10;

const MOTORS: Record<string, { mA: number; peak: number }> = {
  "dc-motor-3-6v": { mA: 200, peak: 800 },
  "tt-motor": { mA: 200, peak: 800 },
  "water-pump": { mA: 150, peak: 400 },
};
/** Motor drivers with flyback diodes built in, and the pin that carries the motor's supply. */
const DRIVERS: Record<string, string> = { "ic-l293d": "VCC2", l9110: "VCC", uln2003: "VCC" };
/** Parts whose start-up surge a capacitor across their supply should soften. */
const SURGES = new Set(["servo-sg90", "ws2812-strip", "uln2003", ...Object.keys(MOTORS)]);

type Source = { id: string; volts: number; group: string; name: string };
type Net = { sources: Source[]; grounds: Set<string>; gpios: string[]; pins: string[]; resistor: boolean; driven: boolean };

const isResistor = (p: PartSpec) => p.id.startsWith("res-") || /\bresistor\b/i.test(p.name);
const isCapacitor = (p: PartSpec) => p.id === "cap-10u" || /\bcapacitor\b.*µF|µF.*\bcapacitor\b/i.test(p.name);

/** What a dev board's pin is: a supply, ground, a GPIO, or neither (EN, RST). */
function hostPin(pin: string): "3.3" | "5" | "gnd" | "gpio" | null {
  if (/^3V3/i.test(pin)) return "3.3";
  if (/^(VIN|5V)$/i.test(pin)) return "5";
  if (/^GND/i.test(pin)) return "gnd";
  if (/^(EN|RST)$/i.test(pin)) return null;
  return "gpio";
}
const railVolts = (s: RailSupply | undefined) => (s === "3.3V" ? 3.3 : s === "5V" ? 5 : null);
const fmtV = (v: number) => `${v} V`;
const list = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const few = (xs: string[]) => (xs.length > 4 ? `${xs.slice(0, 4).join(", ")}…` : xs.join(", "));

export function checkPower(layout: BoardLayout, cols: number, parts: PartSpec[], boards = 1): PowerReport {
  const byId = new Map(parts.map((p) => [p.id, p]));
  const errors: string[] = [];
  const warnings: string[] = [];
  const items = new Map<string, PowerItem>();
  const need = (partId: string, level: PowerLevel, qty: number, why: string) => {
    if (qty <= 0) return;
    const prev = items.get(partId);
    const name = byId.get(partId)?.name ?? BUILT_IN_PARTS.find((p) => p.id === partId)?.name ?? partId;
    items.set(partId, prev
      ? { ...prev, level: prev.level === "critical" || level === "critical" ? "critical" : "optional", qty: prev.qty + qty, why: `${prev.why} ${why}` }
      : { level, partId, name, qty, why });
  };
  const placed = new Map<string, number>();
  for (const pl of layout.placements) placed.set(pl.partId, (placed.get(pl.partId) ?? 0) + 1);
  /** Copies of a part the project has but the layout doesn't use yet. */
  const spare = (id: string) => Math.max(0, (byId.get(id)?.qty ?? 0) - (placed.get(id) ?? 0));

  // Nets: every pin and hole joined by strips, rails and wires.
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    const p = parent.get(k);
    if (p === undefined || p === k) {
      parent.set(k, k);
      return k;
    }
    const root = find(p);
    parent.set(k, root);
    return root;
  };
  const join = (a: string, b: string) => parent.set(find(a), find(b));
  const node = (end: string): string | null => {
    const pinEnd = parsePinEnd(end);
    if (pinEnd) return `p:${pinEnd.ref}.${pinEnd.pin}`;
    const ref = parseHole(end, cols, boards);
    if (!ref || !("c" in ref)) return null;
    if (isRail(ref)) return `r:${ref.b ?? 1}:${ref.rail}`;
    return `h:${ref.b ?? 1}:${ref.c}:${"abcde".includes(ref.r) ? "a" : "f"}`;
  };
  const pinNode = (ref: string, pin: string) => `p:${ref}.${pin}`;

  for (const pl of layout.placements) {
    for (const { pin, hole } of pl.pins) {
      const n = node(hole);
      if (n) join(pinNode(pl.ref, pin), n);
    }
  }
  for (const w of layout.wires) {
    const a = node(w.from), b = node(w.to);
    if (a && b) join(a, b);
  }
  // Pins joined inside a part.
  for (const pl of layout.placements) {
    const part = byId.get(pl.partId);
    if (!part) continue;
    const groups: string[][] = [];
    if (HOSTS[part.id]) {
      for (const kind of ["3.3", "5", "gnd"] as const) groups.push(part.pins.filter((p) => hostPin(p) === kind));
    } else if (part.powerModule) {
      groups.push([...part.pins.filter((p) => /[−-]$/.test(p)), "GND"]);
    } else if (part.id === "seg7-1") {
      groups.push(["COM1", "COM2"]);
    } else if (part.id === "ic-l293d") {
      groups.push(["GND1", "GND2", "GND3", "GND4"]);
    }
    for (const g of groups) for (const p of g.slice(1)) join(pinNode(pl.ref, g[0]), pinNode(pl.ref, p));
  }

  // What each net holds.
  const nets = new Map<string, Net>();
  const net = (ref: string, pin: string): Net => {
    const root = find(pinNode(ref, pin));
    let n = nets.get(root);
    if (!n) nets.set(root, (n = { sources: [], grounds: new Set(), gpios: [], pins: [], resistor: false, driven: false }));
    return n;
  };
  const hosts: { ref: string; mA: number; peak: number }[] = [];
  const modules: string[] = [];
  for (const pl of layout.placements) {
    const part = byId.get(pl.partId);
    if (!part) continue;
    const pins = part.powerModule ? [...part.pins, ...new Set(part.powerModule.header)] : part.pins;
    for (const pin of pins) {
      const n = net(pl.ref, pin);
      n.pins.push(`${pl.ref}.${pin}`);
      if (HOSTS[part.id]) {
        const kind = hostPin(pin);
        if (kind === "gnd") n.grounds.add(pl.ref);
        else if (kind === "gpio") n.gpios.push(`${pl.ref}.${pin}`);
        else if (kind) n.sources.push({ id: `${pl.ref}:${kind}`, volts: Number(kind), group: pl.ref, name: `${pl.ref}'s ${kind === "3.3" ? "3V3" : pin}` });
      } else if (part.powerModule) {
        const side = /^top/i.test(pin) ? "top" : /^bottom/i.test(pin) ? "bottom" : null;
        if (pin === "GND" || /[−-]$/.test(pin)) n.grounds.add(pl.ref);
        else if (side) {
          const v = railVolts(pl.jumpers?.[side]);
          if (v) n.sources.push({ id: `${pl.ref}:${v}`, volts: v, group: pl.ref, name: `${pl.ref}'s ${side} rails (${fmtV(v)})` });
        } else if (pin === "5V" || pin === "3V3") {
          const v = pin === "5V" ? 5 : 3.3;
          n.sources.push({ id: `${pl.ref}:${v}`, volts: v, group: pl.ref, name: `${pl.ref}.${pin}` });
        }
      } else if (isResistor(part)) n.resistor = true;
      else if (part.id === "ic-74hc595" && /^Q[A-H]$/.test(pin)) n.driven = true;
    }
    if (HOSTS[part.id]) hosts.push({ ref: pl.ref, ...HOSTS[part.id] });
    if (part.powerModule) modules.push(pl.ref);
  }
  const at = (ref: string, pin: string) => net(ref, pin);

  // 1. Shorts and supplies fighting.
  for (const n of new Set(nets.values())) {
    const where = few(n.pins) || "a wire";
    const volts = [...new Set(n.sources.map((s) => s.volts))];
    if (n.sources.length && n.grounds.size) {
      errors.push(`Short circuit: ${n.sources[0].name} is joined straight to ground (${where}). Powered up, that trips the USB port or burns the regulator; give power and ground separate strips.`);
    } else if (volts.length > 1) {
      const [a, b] = [n.sources.find((s) => s.volts === volts[0])!, n.sources.find((s) => s.volts === volts[1])!];
      errors.push(`${a.name} (${fmtV(a.volts)}) and ${b.name} (${fmtV(b.volts)}) are joined (${where}): two supplies fighting. Keep each on its own rail.`);
    } else if (new Set(n.sources.filter((s) => s.volts === 3.3).map((s) => s.id)).size > 1) {
      const names = [...new Set(n.sources.map((s) => s.name))];
      errors.push(`Two 3.3 V supplies drive the same net (${list(names)}). Switch that side of the power module off, or feed the rail from just one.`);
    }
    for (const g of n.gpios) {
      if (n.grounds.size) errors.push(`${g} is wired straight to ground (${where}): set as an output and driven high, that's a short that can kill the pin. Put the button, LED or resistor between them.`);
      else if (n.sources.length) errors.push(`${g} is wired straight to ${n.sources[0].name} (${where})${n.sources[0].volts > 3.3 ? ": 5 V destroys an ESP32 pin" : ": driven low, that's a short that can kill the pin"}. Put the part between them.`);
    }
    if (n.gpios.length > 1) errors.push(`${list(n.gpios)} are joined (${where}): two pins driving one net can fight and burn out. Give each its own strip.`);
  }

  // 2. A power module's ground must meet the dev board's.
  for (const m of modules) {
    const used = [...nets.values()].some((n) => n.sources.some((s) => s.group === m) && n.pins.some((p) => !p.startsWith(`${m}.`)));
    const shared = [...nets.values()].some((n) => n.grounds.has(m) && hosts.some((h) => n.grounds.has(h.ref)));
    if (used && hosts.length && !shared) errors.push(`${m}'s ground isn't joined to ${hosts[0].ref}'s GND, so signals between them have no common reference. Run a black wire from a − rail ${m} feeds to ${hosts[0].ref}'s GND.`);
  }

  // 3. Each part's supply: polarity, voltage, outputs that would carry 5 V to a pin.
  type Load = { ref: string; group: string; rail: number; mA: number; peak: number; max: number; heavy: boolean };
  const loads: Load[] = [];
  const dividers: string[] = [];
  const supplyNets = new Map<string, { ref: string; net: Net; pin: string }>(); // surge parts → their supply
  const supplyOf = (n: Net) => n.sources.find((s) => modules.includes(s.group)) ?? n.sources[0];
  for (const pl of layout.placements) {
    const part = byId.get(pl.partId);
    const spec = part && SPECS[part.id];
    if (!part || !spec) continue;
    const vccNets = spec.vcc.map((pin) => ({ pin, n: at(pl.ref, pin) }));
    let reversed = false;
    for (const { pin, n } of vccNets) {
      if (n.grounds.size && !n.sources.length) {
        errors.push(`${pl.ref}'s ${pin} is on ground (${few(n.pins)}): it's reversed or miswired, and VCC and GND swapped is a dead short. Check its pin order.`);
        reversed = true;
      }
    }
    for (const pin of spec.gnd) {
      const n = at(pl.ref, pin);
      if (n.sources.length && !n.grounds.size) {
        errors.push(`${pl.ref}'s ${pin} is on ${n.sources[0].name} (${few(n.pins)}): it's reversed or miswired, and VCC and GND swapped is a dead short. Check its pin order.`);
        reversed = true;
      }
    }
    if (reversed) continue;
    const fed = vccNets.flatMap(({ pin, n }) => (n.sources.length ? [{ pin, n, src: supplyOf(n) }] : []));
    const fromPin = vccNets.find(({ n }) => n.gpios.length);
    if (!fed.length) {
      if (fromPin) {
        if ((spec.peak ?? spec.mA) > 12) warnings.push(`${pl.ref} is powered from ${fromPin.n.gpios[0]}, which gives only about 20 mA; it needs more. Power it from a supply pin.`);
      } else warnings.push(`${pl.ref}'s ${spec.vcc.join("/")} isn't connected to a supply.`);
      continue;
    }
    const { pin, n, src } = fed[0];
    const v = src.volts;
    if (v > spec.max) {
      errors.push(`${pl.ref} (${part.name}) takes ${spec.min}–${spec.max} V, but its ${pin} gets ${fmtV(v)}, which can destroy it. Power it from 3.3 V instead.`);
      continue;
    }
    if (v < spec.min) warnings.push(`${pl.ref} (${part.name}) needs ${spec.min}–${spec.max} V but its ${pin} gets ${fmtV(v)}, so it may not work reliably: power it from 5 V (VIN, the 5V pin or a power module) if you can.`);
    const peak = spec.peak ?? spec.mA;
    loads.push({ ref: pl.ref, group: src.group, rail: v, mA: spec.mA, peak, max: spec.max, heavy: peak >= 100 });
    if (SURGES.has(part.id)) supplyNets.set(pl.ref, { ref: pl.ref, net: n, pin });
    if (v > 3.6) {
      for (const out of spec.outs ?? []) {
        const gpio = at(pl.ref, out).gpios[0];
        if (!gpio) continue;
        if (spec.min <= 3.3) errors.push(`${pl.ref}.${out} swings to 5 V because ${pl.ref} runs on 5 V, and it's wired straight to ${gpio}: 5 V destroys an ESP32 pin. ${pl.ref} works on 3.3 V, so power it from 3.3 V instead.`);
        else dividers.push(`${pl.ref}.${out} → ${gpio}`);
      }
      const pulled = (spec.pullups ?? []).filter((p) => at(pl.ref, p).gpios.length);
      if (pulled.length) warnings.push(`${pl.ref} on 5 V pulls ${list(pulled)} up to 5 V, which ESP32 pins aren't rated for: power it from 3.3 V if it works there, or add a logic-level shifter.`);
    }
  }

  // A potentiometer across 5 V puts up to 5 V on its wiper.
  for (const pl of layout.placements) {
    if (pl.partId !== "pot-10k") continue;
    const hot = ["Leg1", "Leg3"].flatMap((p) => at(pl.ref, p).sources).find((s) => s.volts > 3.6);
    const gpio = at(pl.ref, "Wiper").gpios[0];
    if (hot && gpio) errors.push(`${pl.ref}'s wiper swings up to 5 V (a leg is on ${hot.name}) and goes straight to ${gpio}, past what an ESP32 pin takes. Put its outer legs on 3.3 V and GND instead.`);
  }

  // 4. 5 V outputs need a divider before an ESP32 pin.
  if (dividers.length) {
    const what = `${list(dividers)} ${dividers.length > 1 ? "put" : "puts"} 5 V straight onto an ESP32 pin, which destroys it.`;
    const how = (r: string, r2: string) => `Divide ${dividers.length > 1 ? "each one" : "it"}: ${r} from the output to the pin and ${r2} (two ${r} in series) from the pin to GND, which brings 5 V down to 3.3 V.`;
    const value = spare("res-1k") >= 3 ? "1 kΩ" : spare("res-10k") >= 3 ? "10 kΩ" : null;
    if (value) errors.push(`${what} ${value === "1 kΩ" ? how("1 kΩ", "2 kΩ") : how("10 kΩ", "20 kΩ")} The project has spare ${value} resistors for it.`);
    else need("res-1k", "critical", 3 * dividers.length - spare("res-1k"), `${what} ${how("1 kΩ", "2 kΩ")}`);
  }

  // 5. LEDs with no resistor in line.
  const bare: string[] = [];
  let fromPin = false;
  let ledWhat = "LED";
  let ledChannels = 0;
  for (const pl of layout.placements) {
    const led = LEDS[pl.partId];
    if (!led) continue;
    const commons = led.common.map((p) => at(pl.ref, p));
    const sinks = commons.some((n) => n.grounds.size || n.gpios.length || n.driven);
    if (!sinks) continue;
    const protectedCommon = commons.some((n) => n.resistor);
    for (const pin of led.lit) {
      const n = at(pl.ref, pin);
      const direct = n.gpios.length || n.sources.length || n.driven;
      if (direct || n.resistor) ledChannels++;
      if (direct && !protectedCommon && !n.resistor) {
        bare.push(`${pl.ref}.${pin}`);
        if (n.gpios.length || n.driven) fromPin = true;
        if (led.what === "segment") ledWhat = "segment";
      }
    }
  }
  if (bare.length) {
    const what = `${few(bare)} ${bare.length > 1 ? "are" : "is"} wired with no resistor in line: the LED draws too much current and burns out${fromPin ? ", and can take the pin driving it with it" : ""}.`;
    const have = spare("res-220") + spare("res-1k");
    if (have) {
      const names = [spare("res-220") && `${spare("res-220")} × 220 Ω`, spare("res-1k") && `${spare("res-1k")} × 1 kΩ`].filter(Boolean).join(" and ");
      errors.push(`${what} Put one resistor in series with each ${ledWhat}, between the pin and the ${ledWhat}; the project has ${names} spare.${have < bare.length ? ` That covers ${have} of ${bare.length}; the power check will list the rest to add.` : ""}`);
    } else {
      need("res-220", "critical", bare.length, `${what} One 220 Ω resistor per ${ledWhat}, between the pin and the ${ledWhat}, keeps the current safe.`);
    }
  }

  // 6. Motors: never on a pin, and a flyback diode across them unless a driver has its own.
  for (const pl of layout.placements) {
    const motor = MOTORS[pl.partId];
    if (!motor) continue;
    const plus = at(pl.ref, "M+"), minus = at(pl.ref, "M−");
    const gpio = plus.gpios[0] ?? minus.gpios[0];
    const viaDriver = layout.placements.find((d) => DRIVERS[d.partId] && byId.get(d.partId)!.pins.some((p) => [plus, minus].includes(at(d.ref, p))));
    if (gpio) {
      const driver = ["l9110", "ic-l293d"].find((id) => spare(id));
      const transistor = spare("npn-pn2222a") && spare("diode-1n4007") && (spare("res-1k") || spare("res-220"));
      const what = `${pl.ref} is wired straight to ${gpio}: a motor draws ${motor.mA} mA or more, far beyond a pin's 20 mA, and its kick-back spikes destroy the pin.`;
      if (driver || transistor) {
        errors.push(`${what} Drive it through ${driver ? `the project's ${byId.get(driver)!.name}` : "the PN2222A as a low-side switch (base through 1 kΩ from the pin, emitter to GND, M− to the collector, M+ to 5 V) with the 1N4007 across the motor, band to M+"}.`);
      } else {
        const how = "Switch it with an NPN transistor (base through 1 kΩ from the pin, emitter to GND, M− to the collector, M+ to 5 V) and a 1N4007 diode across the motor, band to M+.";
        need("npn-pn2222a", "critical", 1 - spare("npn-pn2222a"), `${what} ${how}`);
        need("diode-1n4007", "critical", 1 - spare("diode-1n4007"), `Flyback diode across ${pl.ref}, band to M+.`);
        need("res-1k", "critical", 1 - spare("res-1k"), `Base resistor for ${pl.ref}'s transistor.`);
      }
    } else if (!viaDriver) {
      const switched = layout.placements.some((t) => t.partId === "npn-pn2222a" && [plus, minus].includes(at(t.ref, "C")));
      const diode = layout.placements.some((d) => d.partId === "diode-1n4007" && new Set([at(d.ref, "Anode"), at(d.ref, "Cathode")]).size === 2 && [at(d.ref, "Anode"), at(d.ref, "Cathode")].every((x) => x === plus || x === minus));
      if (switched && !diode) {
        const what = `${pl.ref} is switched by a transistor with no flyback diode: when it turns off, the motor's voltage spike can kill the transistor and the ESP32 pin behind it.`;
        if (spare("diode-1n4007")) errors.push(`${what} Put the project's 1N4007 across the motor: band (cathode) to M+, the other end to M−.`);
        else need("diode-1n4007", "critical", 1, `${what} A 1N4007 across the motor, band to M+, soaks it up.`);
      }
    }
    // Its current comes from whichever supply feeds it, directly or through its driver.
    const feed = [plus, minus].find((n) => n.sources.length) ?? (viaDriver ? at(viaDriver.ref, DRIVERS[viaDriver.partId]) : null);
    const src = feed && supplyOf(feed);
    if (src && feed) {
      loads.push({ ref: pl.ref, group: src.group, rail: src.volts, mA: motor.mA, peak: motor.peak, max: 6, heavy: true });
      supplyNets.set(pl.ref, { ref: pl.ref, net: feed, pin: feed === plus ? "M+" : "its supply" });
    }
  }

  // 7. Electrolytic capacitors in backwards can burst.
  for (const pl of layout.placements) {
    if (pl.partId !== "cap-10u") continue;
    const plus = at(pl.ref, "+"), minus = at(pl.ref, "−");
    if (plus.grounds.size && minus.sources.length) {
      errors.push(`${pl.ref} is in backwards (+ on ground). An electrolytic capacitor in backwards can bulge or burst: + goes to the supply, − (the striped side) to GND.`);
    }
  }

  // 8. Surge parts: a capacitor across their supply (optional).
  const caps = layout.placements.filter((pl) => byId.get(pl.partId) && isCapacitor(byId.get(pl.partId)!));
  const capAcross = (n: Net) => caps.some((c) => byId.get(c.partId)!.pins.some((p) => at(c.ref, p) === n) && byId.get(c.partId)!.pins.some((p) => at(c.ref, p).grounds.size));
  const bareSupplies = new Map<Net, string[]>();
  for (const { ref, net: n } of supplyNets.values()) if (!capAcross(n)) bareSupplies.set(n, [...(bareSupplies.get(n) ?? []), ref]);
  if (bareSupplies.size) {
    const refs = [...bareSupplies.values()].flat();
    const what = `Across ${list(refs)}'s supply and GND, close to ${refs.length > 1 ? "them" : "it"}: it absorbs the surge when ${refs.length > 1 ? "they start" : "it starts"}, so the supply doesn't dip${hosts.length ? " and reset the ESP32" : ""}.`;
    if (spare("cap-10u")) warnings.push(`Put the project's 10 µF capacitor across ${list(refs)}'s supply (+ to the supply strip, − to GND), close to ${refs.length > 1 ? "them" : "it"}, to soften start-up dips.`);
    else need("cap-10u", "optional", bareSupplies.size, `${what} 100–470 µF is even better if you have one.`);
  }

  // 9. Current budgets: USB through each dev board, its 3.3 V regulator, and each power module.
  const supplies: PowerSupply[] = [];
  const mb102 = byId.has("mb102");
  for (const h of hosts) {
    const mine = loads.filter((l) => l.group === h.ref);
    const ldo = mine.filter((l) => l.rail < 4);
    const ldoPeak = ldo.reduce((s, l) => s + l.peak, 0);
    if (ldoPeak > LDO_SPARE) {
      for (const l of ldo.filter((x) => x.heavy).sort((a, b) => b.peak - a.peak)) {
        const what = `${l.ref} can draw ${l.peak} mA, more than ${h.ref}'s 3.3 V regulator can spare beside the ESP32's own Wi-Fi bursts; it would brown out and reset the board, or overheat the regulator.`;
        if (l.max >= 5) errors.push(`${what} Power ${l.ref} from 5 V instead (${h.ref}'s VIN or 5V pin, or a power module).`);
        else if (mb102) errors.push(`${what} Power ${l.ref} from the power module's 3.3 V instead, sharing GND.`);
        else need("mb102", "critical", 1, `${what} A breadboard power module gives it its own 3.3 V.`);
      }
    }
    const leds = hosts[0] === h ? ledChannels * LED_MA : 0;
    const mA = h.mA + leds + mine.reduce((s, l) => s + l.mA, 0);
    const peak = h.peak + leds + mine.reduce((s, l) => s + l.peak, 0);
    supplies.push({ name: `USB through ${h.ref}`, mA, peak, limit: USB_LIMIT });
    const heavy = mine.filter((l) => l.heavy).map((l) => l.ref);
    const who = heavy.length ? list(heavy) : "the parts";
    if (mA > USB_LIMIT) {
      const what = `The parts on USB draw about ${mA} mA, more than the 500 mA a USB port gives: the port shuts off (or the board's fuse trips).`;
      if (mb102) errors.push(`${what} Power ${who} from the power module instead, sharing GND.`);
      else need("mb102", "critical", 1, `${what} A breadboard power module, fed by a 6.5–12 V adapter or a 9 V battery, powers ${who} on its own.`);
    } else if (peak > USB_LIMIT) {
      const what = `Running, the parts on USB draw about ${mA} mA, but ${who} can push it to about ${peak} mA as ${heavy.length > 1 ? "they start or stall" : "it starts or stalls"}, past the 500 mA a USB port gives, and the port can cut out.`;
      if (mb102) warnings.push(`${what} Consider powering ${who} from the power module.`);
      else need("mb102", "optional", 1, `${what} A breadboard power module gives ${heavy.length > 1 ? "them" : "it"} a supply of ${heavy.length > 1 ? "their" : "its"} own.`);
    }
  }
  for (const m of modules) {
    const mine = loads.filter((l) => l.group === m);
    // With no dev board, the LEDs run from the (first) power module instead.
    const leds = !hosts.length && modules[0] === m ? ledChannels * LED_MA : 0;
    if (!mine.length && !leds) continue;
    const mA = leds + mine.reduce((s, l) => s + l.mA, 0), peak = leds + mine.reduce((s, l) => s + l.peak, 0);
    supplies.push({ name: `${m} power module`, mA, peak, limit: MODULE_LIMIT });
    if (mA > MODULE_LIMIT) warnings.push(`${m} would supply about ${mA} mA, more than its ~700 mA: split the load or use a bigger supply.`);
    else if (peak > MODULE_LIMIT) warnings.push(`${m} can be asked for about ${peak} mA at peaks, past its ~700 mA; its regulator may cut out when everything starts at once.`);
  }

  const sorted = [...items.values()].sort((a, b) => (a.level === b.level ? 0 : a.level === "critical" ? -1 : 1));
  return { errors: [...new Set(errors)], items: sorted, warnings: [...new Set(warnings)], supplies };
}

/** Folds the designer's own suggestions into the check's list; the check's own entry wins for the same part. */
export function mergeItems(found: PowerItem[], suggested: PowerItem[], known: (partId: string) => string | undefined): PowerItem[] {
  const out = [...found];
  for (const s of suggested) {
    const name = s.partId ? known(s.partId) : undefined;
    const item = { ...s, partId: name ? s.partId : undefined, name: name ?? s.name, qty: Math.max(1, Math.round(s.qty)) };
    if (item.partId && out.some((x) => x.partId === item.partId)) continue;
    out.push(item);
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "critical" ? -1 : 1));
}

/** The check as text for the designer's instructions. */
export function powerText(r: PowerReport): string[] {
  const lines = [
    ...r.supplies.map((s) => `- ${s.name}: about ${s.mA} mA, peaks near ${s.peak} mA, of ${s.limit} mA.`),
    ...r.errors.map((e) => `- Problem: ${e}`),
    ...r.items.map((i) => `- ${i.level === "critical" ? "Critical" : "Optional"} part to add: ${i.name} × ${i.qty}. ${i.why}`),
    ...r.warnings.map((w) => `- Note: ${w}`),
  ];
  return lines.length ? lines : ["- No power problems found."];
}
