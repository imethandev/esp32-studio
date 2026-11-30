import { H, R } from "./board";
import type { CompKey, Filter, Item, Layout, Wire, WireColor } from "./types";

export const COMPS: Record<CompKey, { name: string; color: WireColor; desc: string; notes: string[] }> = {
  power: {
    name: "Power rails", color: "--w-pwr",
    desc: "USB powers the ESP32. Its 3V3 and GND pins feed the bottom rails, and two long bridge wires carry both across to the top rails.",
    notes: ["Never use VIN for these parts — it’s 5 V and ESP32 pins aren’t 5 V tolerant.", "If the red/blue lines break halfway along your board, the rails are split. Bridge each break with a short jumper."],
  },
  pot: {
    name: "Potentiometer, 10 kΩ", color: "--w-pot",
    desc: "Analog input. Turning the knob gives a reading from 0 to 4095 on GPIO 4.",
    notes: [
      "GPIO 4 is an ADC2 pin, which can’t read while Wi-Fi is on. The test sketch leaves Wi-Fi off. The Wi-Fi-safe ADC1 pins (GPIO 32–39) are all on the header with no free holes.",
      "If the reading runs backwards, swap the two outer-leg wires.",
    ],
  },
  led: {
    name: "LED + 220 Ω resistor", color: "--w-led",
    desc: "Digital output. GPIO 19 drives the LED through the resistor.",
    notes: ["The long leg (anode) goes in the resistor’s column.", "Never wire an LED straight to a pin without the resistor."],
  },
  btn: {
    name: "Push button", color: "--w-btn",
    desc: "Digital input on GPIO 23 with the internal pull-up: HIGH normally, LOW while pressed.",
    notes: [
      "Straddle the center gap. Its legs join the top and bottom halves of each column, so both wires can use the bottom half. Pressing it joins its left and right columns.",
      "If it acts as if always pressed, rotate it 90°.",
    ],
  },
  oled: {
    name: "SSD1306 OLED, I²C", color: "--w-sda",
    desc: "128×64 screen on the I²C bus: SDA on GPIO 21, SCL on GPIO 22.",
    notes: ["Pin order varies between makers. Seat it so the printed GND, VCC, SCL, SDA labels match the columns in the table.", "Address is usually 0x3C, sometimes 0x3D."],
  },
  dht: {
    name: "DHT22 temperature & humidity", color: "--w-dht",
    desc: "Single-wire digital sensor on GPIO 18, with a 10 kΩ pull-up to 3.3 V.",
    notes: ["Pins count 1–4 from the left with the grille facing you. Pin 3 is unused.", "Using a 3-pin breakout? Skip the 10 kΩ resistor."],
  },
};

export const SHORT: Record<Filter, string> = { all: "Everything", power: "Power", pot: "Potentiometer", led: "LED", btn: "Button", oled: "OLED", dht: "DHT22" };
export const ORDER: CompKey[] = ["power", "pot", "led", "btn", "oled", "dht"];

// ESP32 laid lengthwise, USB at column 1, header pins in rows b and j. The module covers
// rows b–j, so only the 3V3-side header (row b) has free holes beside it, in row a.
export const ESP_TOP = ["VIN", "GND", "D13", "D12", "D14", "D27", "D26", "D25", "D33", "D32", "D35", "D34", "VN", "VP", "EN"];
export const ESP_BOT = ["3V3", "GND", "D15", "D2", "D4", "RX2", "TX2", "D5", "D18", "D19", "D21", "RX0", "TX0", "D22", "D23"];

export function buildItems({ P, L, B, O, D, BR, BM }: Layout): Item[] {
  return [
    { id: "p1", comp: "power", kind: "wire", color: "--w-pwr", a: H("a", 1), b: R("B+", 1), name: "3.3 V to bottom + rail", an: "ESP32 3V3" },
    { id: "p2", comp: "power", kind: "wire", color: "--w-gnd", a: H("a", 2), b: R("B-", 2), name: "GND to bottom − rail", an: "ESP32 GND" },
    { id: "p3", comp: "power", kind: "wire", color: "--w-gnd", a: R("B-", BM), b: R("T-", BM), name: "− rail bridge", straight: true, an: "", bn: "Long jumper across the board" },
    { id: "p4", comp: "power", kind: "wire", color: "--w-pwr", a: R("B+", BR), b: R("T+", BR), name: "+ rail bridge", straight: true, an: "", bn: "Long jumper across the board" },

    { id: "pot", comp: "pot", kind: "part", draw: "pot", holes: [H("g", P), H("g", P + 1), H("g", P + 2)], legs: ["outer leg", "wiper", "outer leg"], name: "Potentiometer" },
    { id: "pot1", comp: "pot", kind: "wire", color: "--w-pwr", a: H("j", P), b: R("T+", P), name: "Pot to 3.3 V", an: "Outer leg column" },
    { id: "pot2", comp: "pot", kind: "wire", color: "--w-pot", a: H("a", 5), b: H("f", P + 1), name: "D4 to pot wiper", an: "ESP32 D4", bn: "Wiper column, across the gap" },
    { id: "pot3", comp: "pot", kind: "wire", color: "--w-gnd", a: H("j", P + 2), b: R("T-", P + 2), name: "Pot to GND", an: "Outer leg column" },

    { id: "r220", comp: "led", kind: "part", draw: "resH", holes: [H("h", L), H("h", L + 3)], legs: ["", ""], name: "220 Ω resistor" },
    { id: "led", comp: "led", kind: "part", draw: "led", holes: [H("g", L + 3), H("g", L + 4)], legs: ["long leg", "short leg"], name: "LED" },
    { id: "led1", comp: "led", kind: "wire", color: "--w-led", a: H("a", 10), b: H("f", L), name: "D19 to resistor", an: "ESP32 D19", bn: "Resistor column, across the gap" },
    { id: "led2", comp: "led", kind: "wire", color: "--w-gnd", a: H("j", L + 4), b: R("T-", L + 4), name: "LED to GND", an: "LED short-leg column" },

    { id: "btn", comp: "btn", kind: "part", draw: "btn", holes: [H("f", B), H("f", B + 2), H("e", B), H("e", B + 2)], legs: ["", "", "", ""], name: "Push button", legText: "straddling the center gap" },
    { id: "btn1", comp: "btn", kind: "wire", color: "--w-btn", a: H("a", 15), b: H("c", B), name: "D23 to button", an: "ESP32 D23", bn: "Button left column" },
    { id: "btn2", comp: "btn", kind: "wire", color: "--w-gnd", a: H("a", B + 2), b: R("B-", B + 2), name: "Button to GND", an: "Button right column" },

    { id: "oled", comp: "oled", kind: "part", draw: "oled", holes: [H("e", O), H("e", O + 1), H("e", O + 2), H("e", O + 3)], legs: ["GND", "VCC", "SCL", "SDA"], name: "OLED" },
    { id: "oled1", comp: "oled", kind: "wire", color: "--w-gnd", a: H("a", O), b: R("B-", O), name: "OLED GND", an: "OLED GND column" },
    { id: "oled2", comp: "oled", kind: "wire", color: "--w-pwr", a: H("a", O + 1), b: R("B+", O + 1), name: "OLED VCC", an: "OLED VCC column" },
    { id: "oled3", comp: "oled", kind: "wire", color: "--w-scl", a: H("a", 14), b: H("b", O + 2), name: "D22 to OLED SCL", an: "ESP32 D22", bn: "SCL column" },
    { id: "oled4", comp: "oled", kind: "wire", color: "--w-sda", a: H("a", 11), b: H("c", O + 3), name: "D21 to OLED SDA", an: "ESP32 D21", bn: "SDA column" },

    { id: "dht", comp: "dht", kind: "part", draw: "dht", holes: [H("e", D), H("e", D + 1), H("e", D + 2), H("e", D + 3)], legs: ["VCC", "DATA", "NC", "GND"], name: "DHT22" },
    { id: "r10k", comp: "dht", kind: "part", draw: "resV", holes: [H("b", D + 1), R("B+", D + 1)], legs: ["DATA column", ""], name: "10 kΩ pull-up" },
    { id: "dht1", comp: "dht", kind: "wire", color: "--w-pwr", a: H("a", D), b: R("B+", D), name: "DHT VCC", an: "VCC column" },
    { id: "dht2", comp: "dht", kind: "wire", color: "--w-dht", a: H("a", 9), b: H("d", D + 1), name: "D18 to DHT DATA", an: "ESP32 D18", bn: "DATA column" },
    { id: "dht3", comp: "dht", kind: "wire", color: "--w-gnd", a: H("a", D + 3), b: R("B-", D + 3), name: "DHT GND", an: "GND column" },
  ];
}

/** Table labels ("P1", "W3"…): parts and wires are numbered separately, in ORDER, across the whole build. */
export function itemTags(items: Item[]): Map<string, string> {
  const tags = new Map<string, string>();
  let p = 0, w = 0;
  for (const comp of ORDER) {
    for (const it of items) {
      if (it.comp === comp) tags.set(it.id, it.kind === "part" ? `P${++p}` : `W${++w}`);
    }
  }
  return tags;
}

/** Wires that start at an ESP32 header pin. */
export const espWires = (items: Item[]) =>
  items.filter((it): it is Wire => it.kind === "wire" && it.an.startsWith("ESP32"));
