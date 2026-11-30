import { SIZES } from "./board";

/** The size of one breadboard part. Two half boards in a project make the "halves" project board. */
export type BreadboardSize = "half" | "full";

/** An upright module's size in mm; see LibraryPart.upright. */
export type Upright = { width: number; depth: number };
import { ESP_BOT, ESP_TOP } from "./circuit";
import { PART_PHOTOS } from "./partPhotos";
import type { AdapterShape } from "./types";

export const CATEGORIES = ["Breadboard", "Microcontroller", "Sensor", "Display", "Input", "Output", "Passive", "Semiconductor", "Power", "Accessory", "Other"] as const;
export type PartCategory = (typeof CATEGORIES)[number];

/** A real photo of the part, credited to its author (Wikimedia Commons for built-in parts). */
export type PartPhoto = { src: string; author: string; license: string; licenseUrl?: string; source: string; edited?: string };

export type LibraryPart = {
  id: string;
  name: string;
  category: PartCategory;
  /** Pin names in physical order. Names are unique within a part. */
  pins: string[];
  /** How it sits on a breadboard. The layout designer (Gemini) reads this. */
  footprint: string;
  notes: string;
  /** Columns past its far end (away from pin 1) that the part also covers, like the ESP32's antenna. */
  overhang?: number;
  /** A round can over its two legs, this many mm across: drawn from above (a buzzer, an electrolytic capacitor). */
  round?: number;
  /**
   * Stands upright on a one-row header: a board `width` mm wide centered on its pins, with `depth` mm
   * sticking out of its front, which must face away from the center gap. It covers the holes under it.
   * `pins` run left to right seen from the front, so their order on the board fixes which way it faces.
   */
  upright?: Upright;
  /**
   * Connects only through sockets: a female plug on a lead (a servo's cable, a keypad's ribbon), or a
   * terminal adapter's terminals and sockets. It can't go into the breadboard: it always sits off the
   * board, and male-to-male jumpers go into its sockets.
   */
  femalePlug?: true;
  /**
   * A breadboard power module (the MB102): it plugs onto one end of the board with a pin in each of
   * the four rails in one column, a jumper on each side sets that side's rails to 3.3 V, 5 V or off,
   * and `header` names the male pins on top that take female-to-male jumpers, in two columns (the
   * first half of the list down one, the rest down the other).
   */
  powerModule?: { header: string[] };
  /**
   * A body bigger than its pins, which sit under it in two rows `rows` tenths of an inch apart (a
   * 4-digit display): `length` mm along the rows, centered on the pins, reaching `edge` mm past the
   * outer rows. The first half of `pins` runs along one row, the rest back along the other. It
   * covers the holes under it. `digits` draws it as a 7-segment display with that many digits.
   */
  body?: { length: number; edge: number; rows: number; digits?: number };
  /**
   * A terminal adapter an ESP32 dev board plugs into: its board's size and which dev board. The first
   * half of `pins` runs along one long edge from the USB end, the rest along the other. With no
   * breadboard, a project is built on it.
   */
  adapter?: AdapterShape;
  /** Each pin comes out this many times (a terminal adapter's "1 into 2"), so it takes that many wires. For parts that sit off the board. */
  pinCopies?: number;
  /**
   * For a module with two headers: the side the first half of `pins` sits on, seen from above with the
   * end of `pins[0]` toward column 1, rows a–e ("left") or f–j ("right"). The layout check uses it to
   * refuse a mirrored placement, which the real board can't do.
   */
  headerSide?: "left" | "right";
  /** Set on breadboards: the board a project is built on when this part is in it. */
  board?: BreadboardSize;
  photo?: PartPhoto;
  /** Added by the user rather than built in. */
  custom?: boolean;
};

// The row-j header's GND is renamed so every pin name is unique.
const ESP_HEADER_2 = ESP_TOP.map((p) => (p === "GND" ? "GND2" : p));

// ESP32-S3-DevKitC-1 headers from the USB end (Espressif numbers them from the antenna end, so these
// run J1 pin 22 → 1 and J3 pin 22 → 1). Repeated 3V3 and GND pins are numbered to keep names unique.
const S3_J1 = ["GND", "5V", "GPIO14", "GPIO13", "GPIO12", "GPIO11", "GPIO10", "GPIO9", "GPIO46", "GPIO3", "GPIO8", "GPIO18", "GPIO17", "GPIO16", "GPIO15", "GPIO7", "GPIO6", "GPIO5", "GPIO4", "RST", "3V3", "3V3 (2)"];
const S3_J3 = ["GND (2)", "GND (3)", "GPIO19", "GPIO20", "GPIO21", "GPIO47", "GPIO48", "GPIO45", "GPIO0", "GPIO35", "GPIO36", "GPIO37", "GPIO38", "GPIO39", "GPIO40", "GPIO41", "GPIO42", "GPIO2", "GPIO1", "RX", "TX", "GND (4)"];

const breadboard = (board: BreadboardSize, notes: string): LibraryPart => ({
  id: `breadboard-${board}`,
  name: `${SIZES[board].name} breadboard (${SIZES[board].holes} points)`,
  category: "Breadboard",
  board,
  pins: [],
  footprint: `${SIZES[board].cols} columns of main holes (rows a–e and f–j, split by the center gap) plus four power rails along its length.`,
  notes,
});

const PARTS: LibraryPart[] = [
  breadboard("half", "Room for an ESP32 DevKit and a handful of parts. Add two to clip them together end to end for twice the room."),
  breadboard("full", "Twice the columns of a half board, for builds with many parts or modules."),
  {
    id: "esp32-devkit-v1",
    name: "ESP32 DevKit V1 (30-pin)",
    category: "Microcontroller",
    pins: [...ESP_BOT, ...ESP_HEADER_2],
    overhang: 3,
    headerSide: "left",
    footprint:
      `Wide module: two 15-pin headers 1.0 in (10 holes) apart. Seat it lengthwise across the center gap, pin 1 of each header at the USB end, USB at column 1 hanging off the board edge. The antenna overhangs the next 3 columns. ` +
      `It covers every row between its headers, so only one header can be wired, and you choose which by the seat. ` +
      `Usual seat: header 1 in row b, header 2 in row j. Row a stays free, one hole beside each header-1 pin (3V3, GND, GPIOs); header 2 has no free hole, so VIN can't be wired. ` +
      `Shifted seat, one row over: header 1 in row a, header 2 in row i. Row j stays free, one hole beside each header-2 pin (VIN = 5 V from USB, GND2, GPIOs; D34, D35, VN and VP are input-only); header 1 has no free hole, so there's no 3.3 V pin to wire. ` +
      `Use the shifted seat when parts need 5 V (an HC-SR04, a servo) and there's no power module, as long as nothing needs 3.3 V power. Keep whichever seat the current layout uses unless a change needs the other. ` +
      `Header 1, from the USB end: ${ESP_BOT.join(", ")}. Header 2, from the USB end: ${ESP_HEADER_2.join(", ")}.`,
    notes:
      "3.3 V logic, not 5 V tolerant. VIN is 5 V from USB. ADC1 pins (GPIO 32–39) read analog with Wi-Fi on; ADC2 pins (e.g. GPIO 4) only with Wi-Fi off. Avoid strapping pins 0, 2, 5, 12, 15, flash pins 6–11, and TX0/RX0. I²C defaults: SDA 21, SCL 22.",
  },
  // Pins from Espressif's ESP32-S3-DevKitC-1 v1.1 user guide; 2-pack clones (two USB-C ports) share the pinout.
  {
    id: "esp32-s3-devkitc-1",
    name: "ESP32-S3-DevKitC-1 N16R8 (44-pin)",
    category: "Microcontroller",
    pins: [...S3_J1, ...S3_J3],
    overhang: 3,
    // Seen from above with its USB end down, J1 is on the left, so with the USB end up (column 1) it's on the right.
    headerSide: "right",
    footprint:
      `Wide module: two 22-pin headers 1.0 in (10 holes) apart, J1 (3V3, RST, GPIO4–18, 3, 46, 8–14, 5V, GND) and J3 (GND, TX, RX, GPIO1, 2, 19–21, 35–48, GND). Seat it lengthwise across the center gap with J1 in row b and J3 in row j and the USB-C end at the LAST column, hanging off that end of the board: columns 9–30 on a half board (42–63 on a full one, 2:9–2:30 on two halves). The antenna overhangs the 3 columns before it (6–8 on a half board), which leaves columns 1–5 free. ` +
      `That's how the real board sits: seen from above with its USB end down, J1 is on the left. With the USB end at column 1 it would be mirrored, so J1 would have to go in row j and couldn't be wired. ` +
      `The module covers rows c–i of every column it spans (and rows b–j under the antenna), so only row a stays free: one hole beside each J1 pin. J3 pins have no free hole and can't be wired; to use them, sit the board off the breadboard and run female-to-male jumpers from its pins instead. ` +
      `J1 (row b), from the USB end: ${S3_J1.join(", ")}. J3 (row j), from the USB end: ${S3_J3.join(", ")}.`,
    notes:
      "Dual-core ESP32-S3 (240 MHz) on an ESP32-S3-WROOM-1 module with 16 MB flash and 8 MB octal PSRAM; Wi-Fi and Bluetooth 5 LE. 3.3 V logic, not 5 V tolerant; the 5V pin carries USB's 5 V. Two USB-C ports: COM (USB-to-UART, for uploading and Serial) and USB (the S3's own USB on GPIO19/20). " +
      "GPIO35, 36 and 37 are taken by the octal PSRAM: never use them. Avoid GPIO19/20 (USB) and TX/RX (GPIO43/44, Serial), and don't pull the strapping pins 0, 3, 45, 46 at boot. ADC1 pins (GPIO1–10) read analog with Wi-Fi on; ADC2 pins (GPIO11–20) only with Wi-Fi off. I²C can use any pins; Wire defaults to SDA 8, SCL 9. " +
      "RGB LED on GPIO48 on most of these boards (GPIO38 on Espressif's v1.1); BOOT is GPIO0. Versions with the WROOM-1U module have a connector for an external antenna instead of the PCB antenna. In the Arduino IDE choose ESP32S3 Dev Module, Flash Size 16MB, PSRAM: OPI PSRAM.",
  },
  // Layout from the seller's photo ("TERMINAL ADAPTER FOR YD-ESP32-S3 44P", 79 × 70 mm).
  {
    id: "esp32-s3-breakout",
    name: "ESP32-S3 terminal adapter, GPIO 1 into 2 (44-pin)",
    category: "Accessory",
    pins: [...S3_J1, ...S3_J3],
    femalePlug: true,
    pinCopies: 2,
    adapter: { length: 79, depth: 70, board: "esp32-s3-devkitc" },
    footprint:
      "Off the board only: a 79 × 70 mm carrier the ESP32-S3-DevKitC-1 (or YD-ESP32-S3, same pinout) plugs into and sits on top of. Each pin comes out twice: a screw terminal on the long edges (J1's 22 on one edge, J3's on the other) and a spare female socket beside the board's header. " +
      "Set it off the board and run a male-to-male jumper (or bare wire into a terminal) from each pin you use, like EXP1.GPIO4, to a hole; a second wire from the same pin uses its other connection. When the project also has the DevKitC-1, it sits on this adapter: leave the DevKitC-1 out of the layout and wire from here. Feed the breadboard's rails from EXP1.3V3 and EXP1.GND.",
    notes:
      "The dev board isn't included. Pin names match the ESP32-S3-DevKitC-1 and so do the GPIO rules: leave 35–37 alone on N16R8/N8R8 boards (octal PSRAM), avoid 19/20 (USB) and TX/RX, and don't pull the strapping pins 0, 3, 45, 46 at boot. Fits N8R2, N8R8 and N16R8 boards. " +
      "No power circuit of its own: it runs from the dev board's USB-C, and its 5V and 3V3 terminals are the dev board's pins. The terminals take stripped wire or a jumper's pin; tighten them gently. 3.3 V logic, not 5 V tolerant.",
  },
  // Same idea for the 30-pin DevKit V1: 2 × 15 screw terminals and double sockets, passive.
  {
    id: "esp32-terminal-30",
    name: "ESP32 terminal adapter, 30-pin (for the DevKit V1)",
    category: "Accessory",
    // As on the real board: with the USB end at the top, VIN … EN run down the right and 3V3 … D23 down the left.
    pins: [...ESP_HEADER_2, ...ESP_BOT],
    femalePlug: true,
    pinCopies: 2,
    adapter: { length: 64, depth: 70, board: "esp32-devkit-v1" },
    footprint:
      "Off the board only: a carrier about 64 × 70 mm the ESP32 DevKit V1 (30-pin) plugs into and sits on top of. Each pin comes out twice: a screw terminal on the long edges (VIN, GND2, D13 … EN along one edge; 3V3, GND, D15 … D23 along the other, as on the board) and a spare female socket beside the board's header. " +
      "Set it off the board and run a male-to-male jumper (or bare wire into a terminal) from each pin you use, like EXP1.D4, to a hole; a second wire from the same pin uses its other connection. When the project also has the DevKit V1, it sits on this adapter: leave the DevKit V1 out of the layout and wire from here. Feed the breadboard's rails from EXP1.3V3 and EXP1.GND.",
    notes:
      "The dev board isn't included. Pin names match the DevKit V1 and so do its GPIO rules: ADC1 pins (32–39) read analog with Wi-Fi on, 34–39 are inputs only, and avoid the strapping pins 0, 2, 5, 12, 15 and TX0/RX0. No power circuit of its own: it runs from the DevKit V1's USB, and its VIN and 3V3 terminals are the dev board's pins. " +
      "Some 30-pin boards have their headers 0.9 in apart instead of 1.0 in: check yours fits before you buy. The terminals take stripped wire or a jumper's pin; tighten them gently. 3.3 V logic, not 5 V tolerant.",
  },
  // Pins and onboard wiring from Freenove's schematic and sketches (github.com/Freenove/Freenove_ESP32_S3_Display).
  {
    id: "freenove-esp32s3-display-28",
    name: "Freenove ESP32-S3 Display 2.8″ touch (FNK0104B, CYD)",
    category: "Microcontroller",
    pins: ["5V", "GND", "TXD0", "RXD0", "IO2", "IO3", "IO14", "IO21", "3V3", "GND2", "SCL", "SDA"],
    footprint:
      "Off the board: a 2.8 in touch screen with its own ESP32-S3 on the back, about 86 × 50 mm. Three 4-pin connectors on its edge take jumper cables to the breadboard: UART (pins 1–4: 5V, GND, TXD0, RXD0), Expanded IO (IO2, IO3, IO14, IO21) and I²C (3V3, GND2, SCL, SDA). Sit it off the board and run a wire from each pin you use, like DISP1.IO2 to a hole. When it's the project's microcontroller, feed the breadboard's rails from its 3V3 and GND2 pins.",
    notes:
      "A complete ESP32-S3 computer (16 MB flash, 8 MB PSRAM) with the screen already wired: 240×320 IPS on an ILI9341 over SPI (MOSI 11, SCLK 12, MISO 13, CS 10, DC 46, backlight 45) and capacitive touch on an FT6336U (I²C 0x38, INT 17, RST 18). Also on board: ES8311 audio codec (I²C 0x18) with speaker amplifier (enable on GPIO 1) and microphone, microSD on GPIO 38–41, 47, 48, a WS2812 RGB LED on GPIO 42, a battery charger (battery sensed on GPIO 9 through a ×2 divider), and BOOT (GPIO 0) and RESET buttons. " +
      "Free for your own parts: IO2, IO3, IO14 and IO21 (IO2 and IO3 read analog with Wi-Fi on; IO14 only with Wi-Fi off; IO3 is a strapping pin, so don't pull it up or down at boot), the I²C bus on SDA 16 / SCL 15 (shared with the touch chip and codec: add sensors with other addresses), and UART0 (TXD0 43, RXD0 44). 3.3 V logic, not 5 V tolerant. " +
      "Program it over USB-C as an ESP32S3 Dev Module with 16 MB flash and OPI PSRAM. Libraries: TFT_eSPI with Freenove's FNK0104AB setup, FT6336U, and LVGL for touch interfaces.",
  },
  {
    id: "pot-10k",
    name: "Potentiometer, 10 kΩ",
    category: "Input",
    pins: ["Leg1", "Wiper", "Leg3"],
    footprint: "3 legs in a row, 0.1 in apart: three adjacent columns in the same row.",
    notes: "Outer legs to 3.3 V and GND, wiper to an ADC pin.",
  },
  {
    id: "led-5mm",
    name: "LED, 5 mm",
    category: "Output",
    pins: ["Anode", "Cathode"],
    footprint: "2 legs, 0.1 in apart: adjacent columns. The long leg is the anode.",
    notes: "Always in series with a 220–330 Ω resistor.",
  },
  { id: "res-220", name: "Resistor, 220 Ω", category: "Passive", pins: ["1", "2"], footprint: "Axial, 2 leads: spans 3–4 columns in one row, or bridges the center gap or a rail.", notes: "LED current limiting." },
  { id: "res-1k", name: "Resistor, 1 kΩ", category: "Passive", pins: ["1", "2"], footprint: "Axial, 2 leads: spans 3–4 columns in one row, or bridges the center gap or a rail.", notes: "Dividers, transistor bases." },
  { id: "res-10k", name: "Resistor, 10 kΩ", category: "Passive", pins: ["1", "2"], footprint: "Axial, 2 leads: spans 3–4 columns in one row, or bridges the center gap or a rail.", notes: "Pull-ups and dividers." },
  {
    id: "button-6mm",
    name: "Tactile push button, 6 mm",
    category: "Input",
    pins: ["A1", "A2", "B1", "B2"],
    footprint: "Straddles the center gap: A1 in e<col>, A2 in f<col>, B1 in e<col+2>, B2 in f<col+2>. A1–A2 are always connected, as are B1–B2; pressing joins A to B.",
    notes: "Use the ESP32's internal pull-up: one side to a GPIO, the other to GND.",
  },
  {
    id: "ssd1306",
    name: "SSD1306 OLED 0.96″, I²C",
    category: "Display",
    pins: ["GND", "VCC", "SCL", "SDA"],
    footprint: "4-pin header in one row, adjacent columns. Pin order varies by maker; match the printed labels.",
    notes: "3.3–5 V. I²C address 0x3C (sometimes 0x3D).",
  },
  {
    id: "dht22",
    name: "DHT22 / AM2302 (4-pin)",
    category: "Sensor",
    pins: ["VCC", "DATA", "NC", "GND"],
    footprint: "4 legs in one row, adjacent columns, grille facing you.",
    notes: "Needs a 10 kΩ pull-up from DATA to VCC. Read at most every 2 s.",
  },
  {
    id: "bme280",
    name: "BME280 breakout, I²C",
    category: "Sensor",
    pins: ["VIN", "GND", "SCL", "SDA"],
    footprint: "4-pin header in one row, adjacent columns.",
    notes: "Temperature, humidity, pressure. 3.3 V. I²C address 0x76 or 0x77.",
  },
  {
    id: "hc-sr04",
    name: "HC-SR04 ultrasonic sensor",
    category: "Sensor",
    pins: ["VCC", "TRIG", "ECHO", "GND"],
    upright: { width: 45, depth: 12 },
    footprint:
      "Stands upright on its 4-pin header (adjacent columns in one row). Its board is 45 mm wide, about 18 columns centered on the pins, and its two transducers stick out 12 mm (about 5 rows) on the side away from the center gap, so it covers every hole under them. Put it in row a or j so the transducers hang over the board's edge, with about 7 free columns either side of its pins, or sit it off the board with jumpers. Seen from the front (transducers toward you, pins down) the pins run VCC, TRIG, ECHO, GND left to right, so facing off the edge the column order depends on the side: in row a, VCC is in the lowest column (VCC a14, TRIG a15, ECHO a16, GND a17); in row j it's reversed, VCC in the highest (GND j14, ECHO j15, TRIG j16, VCC j17). The other order faces it over the board, and anyone who plugs it in facing out gets VCC and GND swapped, a dead short.",
    notes: "5 V part: power from VIN, and divide ECHO before it reaches an ESP32 pin: 1 kΩ from ECHO to the GPIO and 2 kΩ from there to GND (or, with only 1 kΩ resistors, two side by side from ECHO and one to GND). TRIG works from a 3.3 V GPIO.",
  },
  {
    id: "pir-hc-sr501",
    name: "PIR motion sensor (HC-SR501)",
    category: "Sensor",
    pins: ["VCC", "OUT", "GND"],
    footprint: "3-pin header; usually sits off-board, connected with jumpers into three adjacent columns.",
    notes: "Power from VIN (5 V); OUT is 3.3 V and safe for the ESP32.",
  },
  { id: "ldr", name: "Photoresistor (LDR)", category: "Sensor", pins: ["1", "2"], footprint: "2 legs, 0.1–0.2 in apart.", notes: "Pair with a 10 kΩ resistor as a divider into an ADC pin." },
  {
    id: "buzzer",
    name: "Active buzzer",
    category: "Output",
    pins: ["+", "−"],
    round: 12,
    footprint: "Round body 12 mm across, sitting on 2 legs 0.3 in apart: three columns in one row. The body covers the holes around and between its legs, so keep other parts 2 columns away.",
    notes: "Beeps when driven high. Small ones run from a GPIO.",
  },
  {
    id: "servo-sg90",
    name: "SG90 micro servo",
    category: "Output",
    pins: ["GND", "V+", "SIG"],
    femalePlug: true,
    footprint:
      "Off the board only: its 3-wire lead (brown GND, red V+, orange SIG) ends in a female 3-pin plug, so it can't go into the breadboard. Set it off the board and run a male-to-male jumper from each socket to a hole, like SERVO1.SIG to a strip a GPIO reaches.",
    notes: "Power V+ from 5 V (VIN or the MB102), never the ESP32's 3V3, and share GND with the ESP32; the 3.3 V signal is fine. It can draw several hundred mA when it moves or stalls.",
  },
  {
    id: "dc-motor-3-6v",
    name: "DC hobby motor, 3–6 V (fan)",
    category: "Output",
    pins: ["M+", "M−"],
    footprint: "Off-board motor with two wire leads; plug its leads (or jumpers soldered to them) into two separate columns.",
    notes:
      "Draws about 100–250 mA (more at stall), far beyond a GPIO pin. Drive it with the PN2222A transistor as a low-side switch (base through a 1 kΩ resistor from a GPIO, emitter to GND, M− to the collector), put a 1N4007 flyback diode across the leads (band to M+), and feed M+ from 5 V: the MB102 power module, or VIN if it's reachable. Share GND. Swapping the leads reverses direction.",
  },
  {
    id: "relay-module",
    name: "1-channel relay module",
    category: "Output",
    pins: ["VCC", "GND", "IN"],
    footprint: "Off-board module; its 3-pin header connects with jumpers into three adjacent columns.",
    notes: "Most need 5 V on VCC; check that IN triggers at 3.3 V.",
  },
  {
    id: "npn-pn2222a",
    name: "NPN transistor, PN2222A (TO-92)",
    category: "Semiconductor",
    pins: ["E", "B", "C"],
    footprint: "TO-92: 3 legs in a row, adjacent columns. Flat face toward you, legs left to right: E, B, C (PN2222A order; some 2N2222 versions are C, B, E, so check the marking).",
    notes:
      "Low-side switch for loads up to about 500 mA (motors, relays, LED strips): emitter to GND, load between its supply and the collector, base through a 1 kΩ resistor from a GPIO. The load's supply and the ESP32 must share GND.",
  },
  {
    id: "diode-1n4007",
    name: "Rectifier diode, 1N4007",
    category: "Semiconductor",
    pins: ["Anode", "Cathode"],
    footprint: "Axial, 2 leads: spans 3–4 columns in one row, or bridges two strips. The band marks the cathode.",
    notes: "Flyback diode across a motor or relay coil: cathode (band) to the + supply side, anode to the transistor's collector. Rated 1 A, 1000 V.",
  },
  {
    id: "mb102",
    name: "MB102 breadboard power module (Power MB V2)",
    category: "Power",
    pins: ["Top +", "Top −", "Bottom +", "Bottom −"],
    powerModule: { header: ["GND", "GND", "GND", "GND", "3V3", "3V3", "5V", "5V"] },
    footprint:
      "Plugs onto one end of the board across all four rails: its pins drop into T+, T-, B-, B+ in one column (column 1, or the last column), its board covers the main holes in that column and the 3 next to it, and its USB socket and DC jack hang off the end. Put it at the opposite end from a microcontroller whose USB hangs off the board. A 2×4 header on top takes female-to-male jumpers as extra supply points: wire from its pins, like PWR1.5V, PWR1.3V3 or PWR1.GND, to a hole.",
    notes:
      "Two inputs: a 6.5–12 V DC barrel jack or 5 V into its USB socket, switched by the push button, with a green power LED. A jumper on each side sets that side's pair of rails to 3.3 V, 5 V or off; about 700 mA in total. The header on top has 3.3 V ×2, 5 V ×2 and GND ×4, live whenever the module is on, whatever the jumpers say. If the ESP32's 3V3 pin already feeds one pair of rails, switch that side of the module off and use the other side for 5 V loads, so two supplies never drive the same rail. Join the − rails so everything shares GND.",
  },
  { id: "cap-100n", name: "Ceramic capacitor, 100 nF", category: "Passive", pins: ["1", "2"], footprint: "2 legs 0.1–0.2 in apart.", notes: "Decoupling near a module's power pins." },
  {
    id: "cap-10u",
    name: "Electrolytic capacitor, 10 µF",
    category: "Passive",
    pins: ["+", "−"],
    round: 5,
    footprint: "Can 5 mm across standing on 2 legs 0.1 in apart: adjacent columns in one row. Mind polarity: the stripe marks the − leg. It covers the holes right around its legs.",
    notes: "Bulk decoupling across the power rails.",
  },
  // From the ESP32 starter kit: modules, ICs and extras.
  {
    id: "rfid-rc522",
    name: "RFID reader, RC522 (13.56 MHz)",
    category: "Input",
    pins: ["SDA", "SCK", "MOSI", "MISO", "IRQ", "GND", "RST", "3.3V"],
    footprint: "8-pin header in one row, in the order listed. Usually sits off the board with female-to-male jumpers, or plugs into 8 adjacent columns.",
    notes:
      "3.3 V only: power it from the ESP32's 3V3, never 5 V. SPI: SCK to GPIO 18, MISO to 19, MOSI to 23, SDA (chip select) to a free GPIO such as 5, RST to a free GPIO; leave IRQ unconnected. Reads the kit's cards and key fobs. Library: MFRC522.",
  },
  {
    id: "rfid-tags",
    name: "RFID card and key fob (13.56 MHz)",
    category: "Accessory",
    pins: [],
    footprint: "Not placed on the board: hold it near the RC522 reader's antenna.",
    notes: "MIFARE Classic 1K tags. Each has its own ID that the RC522 reads, so sketches can tell them apart.",
  },
  {
    id: "mpu6050",
    name: "MPU-6050 accelerometer and gyro (GY-521)",
    category: "Sensor",
    pins: ["VCC", "GND", "SCL", "SDA", "XDA", "XCL", "AD0", "INT"],
    footprint: "8-pin header in one row, adjacent columns, in the order listed.",
    notes: "I²C at address 0x68 (0x69 with AD0 high): SDA to GPIO 21, SCL to 22. VCC 3.3–5 V (it has a regulator). Leave XDA and XCL unconnected. Library: Adafruit MPU6050.",
  },
  {
    id: "uln2003",
    name: "ULN2003 stepper driver board",
    category: "Output",
    pins: ["IN1", "IN2", "IN3", "IN4", "VCC", "GND"],
    footprint: "Off-board module: a 4-pin input header (IN1–IN4) and a 2-pin power header (+ and −, here VCC and GND) connect with female-to-male jumpers. The 28BYJ-48 motor plugs into its white socket.",
    notes: "IN1–IN4 to four GPIOs (3.3 V signals are enough). VCC from 5 V (the MB102 or VIN), never the ESP32's 3V3; share GND. Its four LEDs show which coil is on. Libraries: Stepper or AccelStepper.",
  },
  {
    id: "stepper-28byj48",
    name: "28BYJ-48 stepper motor, 5 V",
    category: "Output",
    pins: [],
    footprint: "Not placed on the board: its 5-wire lead plugs into the ULN2003 driver board's socket.",
    notes: "About 2048 steps per turn through its gearbox: slow but precise and strong. Always drive it through the ULN2003 board, never straight from ESP32 pins.",
  },
  {
    id: "water-level",
    name: "Water level sensor",
    category: "Sensor",
    pins: ["S", "VCC", "GND"],
    footprint: "3-pin header (S, +, −); sits off the board with female-to-male jumpers. Keep the electronics end dry.",
    notes: "Analog: S to an ADC1 pin (GPIO 32–39); the reading rises as more of the traces are wet. To slow corrosion, power VCC from a GPIO and switch it on only while reading.",
  },
  {
    id: "light-sensor-module",
    name: "Light sensor module (photoresistor, LM393)",
    category: "Sensor",
    pins: ["VCC", "GND", "DO", "AO"],
    footprint: "4-pin header in one row; plug into four adjacent columns or connect with female-to-male jumpers.",
    notes: "AO is the analog light level: wire it to an ADC1 pin (GPIO 32–39). DO switches high or low past the threshold set with the blue trimmer. Power it from 3.3 V so both outputs stay at ESP32 levels.",
  },
  {
    id: "dht11",
    name: "DHT11 temperature and humidity module (3-pin)",
    category: "Sensor",
    pins: ["DATA", "VCC", "GND"],
    footprint: "3-pin header in one row, adjacent columns. Pin order varies by board (often S, +, −), so match the printed labels.",
    notes: "The module has its pull-up resistor built in. 3.3–5 V. ±2 °C and ±5 % humidity; read it at most once a second. Library: DHT sensor library (Adafruit).",
  },
  {
    id: "ir-receiver",
    name: "IR receiver module (VS1838B)",
    category: "Input",
    pins: ["SIG", "VCC", "GND"],
    footprint: "3-pin header in one row, adjacent columns. Most boards are S, + (middle), −; check the labels.",
    notes: "Receives the kit's 38 kHz IR remote. Power from 3.3 V; SIG to any free GPIO. Library: IRremoteESP8266.",
  },
  {
    id: "ir-remote",
    name: "IR remote control",
    category: "Accessory",
    pins: [],
    footprint: "Not placed on the board: point it at the IR receiver.",
    notes: "Sends NEC codes; every button has its own code, which an IR receiver sketch can print.",
  },
  {
    id: "joystick",
    name: "Joystick module (KY-023)",
    category: "Input",
    pins: ["GND", "+5V", "VRx", "VRy", "SW"],
    footprint: "5-pin header in one row; usually sits off the board with female-to-male jumpers.",
    notes: "On an ESP32, power the +5V pin from 3.3 V so VRx and VRy stay in the ADC's range. VRx and VRy to ADC1 pins (GPIO 32–39); SW (pressing the stick) to a GPIO with the internal pull-up.",
  },
  {
    id: "keypad-4x4",
    name: "4×4 membrane keypad",
    category: "Input",
    pins: ["R1", "R2", "R3", "R4", "C1", "C2", "C3", "C4"],
    femalePlug: true,
    footprint: "Off the board only: its ribbon ends in an 8-pin female connector. Plug male-to-male jumpers into it and on into the board. Keys facing you, pins from the left: R1–R4, then C1–C4.",
    notes: "Takes 8 GPIOs: rows driven as outputs, columns read with pull-ups. Don't use the input-only GPIO 34–39 for the rows. The Keypad library does the scanning.",
  },
  {
    id: "ws2812-strip",
    name: "RGB LED strip, WS2812B (addressable)",
    category: "Output",
    pins: ["5V", "DIN", "GND"],
    footprint: "Off the board: its 3-wire lead at the input end (follow the arrows on the strip) connects with jumpers. Check the labels for which wire is which.",
    notes: "Every LED's color is set through one data pin. Power from 5 V (the MB102 or VIN) and share GND; each LED can draw up to 60 mA at full white, so keep the brightness low. Put a 220–470 Ω resistor in the DIN line. A 3.3 V data signal usually works. Libraries: Adafruit NeoPixel or FastLED.",
  },
  {
    id: "seg7-1",
    name: "7-segment display, 1 digit (common cathode)",
    category: "Display",
    pins: ["e", "d", "COM1", "c", "DP", "b", "a", "COM2", "f", "g"],
    body: { length: 12.7, edge: 1.9, rows: 6, digits: 1 },
    footprint:
      "Body about 12.7 × 19 mm with its 10 pins under it: two rows of 5, 0.1 in apart, the rows 0.6 in apart (6 holes, the center gap counting as 3), on the short edges. Seat it across the center gap with pins 1–5 (e, d, COM1, c, DP) left to right in row d and pins 6–10 (b, a, COM2, f, g) right to left in row h, so pin 10 is opposite pin 1 (rows c and g, or e and i, also work). " +
      "The body covers its pin rows and everything between them over its 5 columns, so wire its pins from rows a–c and i–j. Off the board, slide jumpers' female ends onto its pins.",
    notes: "Common cathode (5161AS-style; a 'BS' part number is common anode). COM to GND (the two COM pins are joined inside); each segment to a GPIO through its own 220 Ω resistor.",
  },
  {
    id: "seg7-4",
    name: "7-segment display, 4 digit (common cathode)",
    category: "Display",
    pins: ["e", "d", "DP", "c", "g", "D4", "b", "D3", "D2", "f", "a", "D1"],
    body: { length: 50.4, edge: 1.9, rows: 6, digits: 4 },
    footprint:
      "Body about 50 × 19 mm with its 12 pins under it: two rows of 6, 0.1 in apart, the rows 0.6 in apart (6 holes, the center gap counting as 3), centered on the long sides. Seat it across the center gap with pins 1–6 (e, d, DP, c, g, D4) left to right in row d and pins 7–12 (b, D3, D2, f, a, D1) right to left in row h, so pin 12 is opposite pin 1 (rows c and g, or e and i, also work). " +
      "The body covers its pin rows and everything between them from 7 columns before its pins to 7 after (20 columns in all), so wire its pins from rows a–c and i–j. Off the board, slide jumpers' female ends onto its pins.",
    notes: "Multiplexed: segments a–g and DP are shared by all four digits, and D1–D4 choose the digit (pull one low at a time). That's 12 GPIOs, or fewer with a 74HC595. Each segment pin needs a 220 Ω resistor. Library: SevSeg.",
  },
  {
    id: "ic-74hc595",
    name: "74HC595 shift register (DIP-16)",
    category: "Semiconductor",
    pins: ["QB", "QC", "QD", "QE", "QF", "QG", "QH", "GND", "QH'", "SRCLR", "SRCLK", "RCLK", "OE", "SER", "QA", "VCC"],
    footprint: "DIP-16 across the center gap: pins 1–8 in one row (e.g. e10–e17), pins 9–16 in the other row running back (f17–f10), so pin 16 is opposite pin 1. The notch marks the pin 1 end.",
    notes: "Turns 3 GPIOs (SER data, SRCLK clock, RCLK latch) into 8 outputs; chain another through QH'. VCC from the ESP32's 3.3 V. Tie OE to GND and SRCLR to VCC. Outputs can light LEDs through 220 Ω resistors.",
  },
  {
    id: "ic-l293d",
    name: "L293D motor driver (DIP-16)",
    category: "Semiconductor",
    pins: ["EN1", "IN1", "OUT1", "GND1", "GND2", "OUT2", "IN2", "VCC2", "EN2", "IN3", "OUT3", "GND3", "GND4", "OUT4", "IN4", "VCC1"],
    footprint: "DIP-16 across the center gap: pins 1–8 in one row (e.g. e10–e17), pins 9–16 in the other row running back (f17–f10), so pin 16 is opposite pin 1. The notch marks the pin 1 end.",
    notes: "Drives two DC motors in both directions (or one stepper), up to 600 mA per channel, with flyback diodes built in. VCC1 (pin 16) is the 5 V logic supply; VCC2 (pin 8) is the motor supply, 4.5–36 V. Join all four GND pins to ground. EN1 enables outputs 1–2 and EN2 outputs 3–4: tie high, or PWM them for speed. IN pins take 3.3 V signals.",
  },
  {
    id: "tilt-switch",
    name: "Tilt switch (SW-520D)",
    category: "Input",
    pins: ["1", "2"],
    footprint: "2 legs 0.1–0.2 in apart: two columns.",
    notes: "A ball inside closes the switch when it's upright and opens it when tilted. Wire it like a button: one leg to a GPIO with the internal pull-up, the other to GND.",
  },
  {
    id: "thermistor",
    name: "NTC thermistor, 10 kΩ",
    category: "Sensor",
    pins: ["1", "2"],
    footprint: "2 leads; any two columns.",
    notes: "Resistance falls as it warms: 10 kΩ at 25 °C (B ≈ 3950). Pair it with a 10 kΩ resistor as a divider from 3.3 V into an ADC1 pin (GPIO 32–39), then convert with the B-parameter formula.",
  },
  {
    id: "buzzer-passive",
    name: "Passive buzzer",
    category: "Output",
    pins: ["+", "−"],
    round: 12,
    footprint: "Round body 12 mm across, sitting on 2 legs 0.3 in apart: three columns in one row. The body covers the holes around and between its legs, so keep other parts 2 columns away.",
    notes: "Plays tones: drive it with a square wave at the note's frequency (tone() or ledcWriteTone()); a steady high is silent. Tell it from the active buzzer by the green circuit board showing underneath (the active one is sealed).",
  },
  {
    id: "button-12mm",
    name: "Tactile push button, 12 mm with cap",
    category: "Input",
    pins: ["A1", "A2", "B1", "B2"],
    footprint: "Straddles the center gap, its legs 0.5 in apart across it: A1 in d<col>, A2 in g<col>, B1 in d<col+2>, B2 in g<col+2>. A1–A2 are always connected, as are B1–B2; pressing joins A to B.",
    notes: "Use the ESP32's internal pull-up: one side to a GPIO, the other to GND.",
  },
  {
    id: "battery-6aa",
    name: "Battery box, 6 × AA, with barrel plug",
    category: "Power",
    pins: [],
    footprint: "Not placed on the board: its barrel plug goes into the MB102 power module's jack.",
    notes: "About 9 V with fresh alkaline cells; the MB102 turns it into 5 V and 3.3 V. Never connect it straight to the ESP32 or the rails.",
  },
  {
    id: "battery-9v-clip",
    name: "9 V battery clip, with barrel plug",
    category: "Power",
    pins: [],
    footprint: "Not placed on the board: its barrel plug goes into the MB102 power module's jack.",
    notes: "Runs the MB102 from a 9 V battery. Fine for sensors and LEDs; motors drain a 9 V battery quickly.",
  },
  {
    id: "usb-cable",
    name: "Micro USB cable",
    category: "Accessory",
    pins: [],
    footprint: "Not placed on the board: connects the ESP32 to your computer for power and uploads.",
    notes: "Use a data cable; some charge-only cables can't upload sketches.",
  },
  {
    id: "jumpers-mf",
    name: "Jumper wires, male to female",
    category: "Accessory",
    pins: [],
    footprint: "Not placed as a part: these are the wires from an off-board module's header pins to the breadboard.",
    notes: "Male end into the breadboard, female end onto the module's pin.",
  },
  {
    id: "jumpers-mm",
    name: "Jumper wires, male to male",
    category: "Accessory",
    pins: [],
    footprint: "Not placed as a part: these are the breadboard wires in every layout.",
    notes: "Color doesn't matter electrically, but red for power and black for ground keeps the wiring readable.",
  },
  {
    id: "fan-blade",
    name: "Fan blade",
    category: "Accessory",
    pins: [],
    footprint: "Not placed on the board: press it onto the DC hobby motor's shaft.",
    notes: "Turns the DC hobby motor into a small fan.",
  },
  // From the 94-piece sensor kit.
  {
    id: "lcd1602-i2c",
    name: "LCD 1602 with I²C backpack (16×2)",
    category: "Display",
    pins: ["GND", "VCC", "SDA", "SCL"],
    footprint: "4-pin header on the backpack; sits off the board with female-to-male jumpers.",
    notes:
      "Two lines of 16 characters. Made for 5 V, and 5 V on VCC pulls its I²C lines up to 5 V, which ESP32 pins aren't rated for: use a logic-level shifter, or try VCC on 3.3 V (dimmer, often fine). SDA to GPIO 21, SCL to 22; address 0x27 (sometimes 0x3F). Turn the trimmer on the back if no text shows. Library: LiquidCrystal I2C.",
  },
  {
    id: "hall-module",
    name: "Hall effect sensor module",
    category: "Sensor",
    pins: ["SIG", "VCC", "GND"],
    footprint: "3-pin header in one row (S, +, −); plug into three adjacent columns or use jumpers.",
    notes: "Digital: SIG goes low when a magnet comes close. Many use an A3144, which needs 4.5 V or more: power it from 5 V and divide SIG (1 kΩ + 2 kΩ) before it reaches an ESP32 pin.",
  },
  {
    id: "ds18b20-module",
    name: "DS18B20 temperature sensor module",
    category: "Sensor",
    pins: ["DATA", "VCC", "GND"],
    footprint: "3-pin header in one row (S, +, −); plug into three adjacent columns or use jumpers.",
    notes: "1-Wire: DATA to any GPIO (the module has its 4.7 kΩ pull-up). Power from 3.3 V. −55 to 125 °C, ±0.5 °C; several can share one pin. Libraries: OneWire and DallasTemperature.",
  },
  {
    id: "speed-sensor",
    name: "Speed sensor module (slot opto, LM393)",
    category: "Sensor",
    pins: ["VCC", "GND", "DO", "AO"],
    footprint: "4-pin header (some have 3, without AO); sits off the board by the motor's encoder disk, wired with jumpers.",
    notes: "DO pulses each time a slot in the encoder disk passes through the gap: count pulses with an interrupt to get the speed. Power from 3.3 V.",
  },
  {
    id: "traffic-light",
    name: "LED traffic light module",
    category: "Output",
    pins: ["R", "Y", "G", "GND"],
    footprint: "4-pin header in one row; plug into four adjacent columns or use jumpers.",
    notes: "Red, yellow and green LEDs with their resistors on board: R, Y and G to three GPIOs (high turns them on), GND to ground.",
  },
  {
    id: "rgb-led-module",
    name: "RGB LED module",
    category: "Output",
    pins: ["R", "G", "B", "GND"],
    footprint: "4-pin header in one row. The order varies (often B, G, R, −), so match the printed labels.",
    notes: "Common cathode: GND to ground, R, G and B to three GPIOs, dimmed with PWM (ledcWrite) to mix colors. If the board has no resistors, add 220 Ω in each color line.",
  },
  {
    id: "vl53l0x",
    name: "VL53L0X laser distance sensor",
    category: "Sensor",
    pins: ["VIN", "GND", "SCL", "SDA", "GPIO1", "XSHUT"],
    footprint: "6-pin header in one row, adjacent columns.",
    notes: "Time-of-flight distance up to about 2 m. I²C at 0x29: SDA to GPIO 21, SCL to 22. VIN 3.3–5 V (regulator on board). Leave GPIO1 and XSHUT unconnected unless you use several. Library: Adafruit VL53L0X.",
  },
  {
    id: "ds1302-rtc",
    name: "DS1302 real-time clock module",
    category: "Other",
    pins: ["VCC", "GND", "CLK", "DAT", "RST"],
    footprint: "5-pin header in one row, adjacent columns.",
    notes: "Keeps the time on its coin cell while the ESP32 is off. CLK, DAT and RST to any three GPIOs; VCC from 3.3 V. Library: Rtc by Makuna (RtcDS1302).",
  },
  {
    id: "max30102",
    name: "MAX30102 heart rate and SpO₂ sensor",
    category: "Sensor",
    pins: ["VIN", "GND", "SCL", "SDA", "INT"],
    footprint: "Header in one row (some boards add IRD and RD; leave those unconnected). Sits off the board so a fingertip can rest on it.",
    notes: "I²C at 0x57: SDA to GPIO 21, SCL to 22, VIN from 3.3 V. Rest a fingertip lightly on the sensor and keep still. Library: SparkFun MAX3010x.",
  },
  {
    id: "bmp280",
    name: "BMP280 pressure sensor (GY-BMP280)",
    category: "Sensor",
    pins: ["VCC", "GND", "SCL", "SDA", "CSB", "SDO"],
    footprint: "6-pin header in one row, adjacent columns.",
    notes: "Air pressure and temperature (no humidity, unlike the BME280). 3.3 V only. I²C: SDA to GPIO 21, SCL to 22; address 0x76, or 0x77 with SDO high. Leave CSB unconnected. Library: Adafruit BMP280.",
  },
  {
    id: "rain-sensor",
    name: "Raindrop sensor module (plate + LM393 board)",
    category: "Sensor",
    pins: ["VCC", "GND", "DO", "AO"],
    footprint: "The control board's 4-pin header connects with jumpers; the sensing plate joins the board with two wires and stays off the breadboard.",
    notes: "AO reads lower as the plate gets wetter: wire it to an ADC1 pin (GPIO 32–39). DO switches at the trimmer's threshold. Power from 3.3 V, ideally only while reading, to slow corrosion.",
  },
  {
    id: "pot-module",
    name: "Potentiometer module (rotation sensor)",
    category: "Input",
    pins: ["SIG", "VCC", "GND"],
    footprint: "3-pin header in one row; plug into three adjacent columns or use jumpers.",
    notes: "SIG is the knob's position as a voltage: wire it to an ADC1 pin (GPIO 32–39). Power from 3.3 V.",
  },
  {
    id: "vibration-module",
    name: "Vibration sensor module (SW-420)",
    category: "Sensor",
    pins: ["VCC", "GND", "DO"],
    footprint: "3-pin header in one row; plug into three adjacent columns or use jumpers.",
    notes: "DO changes when the board is shaken or tapped; the trimmer sets the sensitivity. Power from 3.3 V, and read DO with an interrupt to catch short taps.",
  },
  {
    id: "button-module",
    name: "Button module",
    category: "Input",
    pins: ["SIG", "VCC", "GND"],
    footprint: "3-pin header in one row (S, +, −); plug into three adjacent columns or use jumpers.",
    notes: "A push button with its resistor on board, so no pull-up is needed: SIG reads one level released and the other pressed (check which with a quick sketch). Power from 3.3 V.",
  },
  {
    id: "flame-sensor",
    name: "Flame sensor module (IR, LM393)",
    category: "Sensor",
    pins: ["VCC", "GND", "DO", "AO"],
    footprint: "4-pin header in one row (some have 3, without AO).",
    notes: "Senses the infrared from a flame up to about 1 m away. AO to an ADC1 pin (GPIO 32–39); DO switches at the trimmer's threshold. Power from 3.3 V. For learning only: it isn't a safety device.",
  },
  {
    id: "touch-module",
    name: "Touch sensor module (TTP223)",
    category: "Input",
    pins: ["SIG", "VCC", "GND"],
    footprint: "3-pin header in one row; plug into three adjacent columns or use jumpers.",
    notes: "SIG goes high while you touch the pad. Power from 3.3 V. (The ESP32 also has touch-sensing pins of its own, T0–T9.)",
  },
  {
    id: "esp-01",
    name: "ESP8266 Wi-Fi module (ESP-01)",
    category: "Microcontroller",
    pins: ["GND", "GPIO2", "GPIO0", "RX", "TX", "EN", "RST", "3V3"],
    footprint:
      "2×4 header: GND, GPIO2, GPIO0, RX in one row and TX, EN, RST, 3V3 in the other (check the silk). It can't plug straight into a breadboard without shorting its rows: seat it in the ESP-01 adapter across the center gap, or wire it off the board with female-to-male jumpers.",
    notes:
      "3.3 V only, drawing up to about 300 mA in bursts: power it from the MB102's 3.3 V rather than the ESP32's 3V3 pin. EN and RST must be held high. To use it from the ESP32, cross the serial lines (its TX to GPIO 16, its RX to GPIO 17) and send AT commands, or program it on its own.",
  },
  {
    id: "esp-01-adapter",
    name: "ESP-01 breadboard adapter",
    category: "Accessory",
    pins: [],
    footprint: "Not placed by itself: the ESP-01 plugs into it, and its 8 pins then sit across the center gap in two rows of four, one strip each. Place the ESP-01 in the layout as if seated there.",
    notes: "Spreads the ESP-01's 2×4 header so every pin gets its own breadboard strip.",
  },
  {
    id: "ir-obstacle",
    name: "IR obstacle sensor module",
    category: "Sensor",
    pins: ["VCC", "GND", "OUT"],
    footprint: "3-pin header in one row; plug into three adjacent columns or use jumpers.",
    notes: "OUT goes low when something is within a few centimeters in front of it (set the range with the trimmer). Power from 3.3 V. Bright sunlight can confuse it.",
  },
  {
    id: "bluetooth-module",
    name: "Bluetooth serial module (HC-05 / JDY-31)",
    category: "Other",
    pins: ["STATE", "RXD", "TXD", "GND", "VCC", "EN"],
    footprint: "6-pin header in one row; usually off the board with female-to-male jumpers.",
    notes: "Classic Bluetooth serial port. The ESP32 already has Bluetooth built in (BluetoothSerial), so it rarely needs this. If you use it: VCC from 5 V, its TXD to an ESP32 RX pin (e.g. GPIO 16) and its RXD from a TX pin (17); RXD takes 3.3 V logic. Default 9600 baud.",
  },
  {
    id: "soil-moisture",
    name: "Capacitive soil moisture sensor v1.2",
    category: "Sensor",
    pins: ["AOUT", "VCC", "GND"],
    footprint: "3-wire lead at the top; the probe goes in the soil, off the board, with jumpers to the breadboard.",
    notes: "AOUT drops as the soil gets wetter: wire it to an ADC1 pin (GPIO 32–39) and note your dry and wet readings to calibrate. Power from 3.3 V. Keep the electronics at the top out of the soil and water.",
  },
  {
    id: "mq2",
    name: "MQ-2 gas sensor module",
    category: "Sensor",
    pins: ["VCC", "GND", "DO", "AO"],
    footprint: "4-pin header in one row; usually off the board with jumpers.",
    notes: "Detects smoke, LPG and other flammable gases. Its heater needs 5 V at about 150 mA: power it from VIN or the MB102 and let it warm up for a minute or more. AO and DO swing up to 5 V, so divide them (e.g. 10 kΩ + 20 kΩ) before ESP32 pins; AO to an ADC1 pin. For learning only: it isn't a safety device.",
  },
  {
    id: "tt-motor",
    name: "TT gear motor, 3–6 V, with encoder disk",
    category: "Output",
    pins: ["M+", "M−"],
    footprint: "Off the board: its two leads go to a motor driver's outputs (like the L9110's) or into two columns.",
    notes: "The yellow robot-car motor: around 200 mA running and much more stalled, so drive it through the L9110 (or a transistor with a flyback diode), never a GPIO. The slotted disk on its shaft passes through the speed sensor to measure speed.",
  },
  {
    id: "l9110",
    name: "L9110S dual motor driver module",
    category: "Output",
    pins: ["B-IA", "B-IB", "GND", "VCC", "A-IA", "A-IB"],
    footprint: "Off-board module: its 6-pin header connects with female-to-male jumpers, and the motors screw into its two terminal blocks (Motor A, Motor B).",
    notes: "Drives two small DC motors both ways, about 800 mA each. VCC from the motors' supply (5 V from the MB102), sharing GND with the ESP32. For each motor, drive IA and IB from two GPIOs: one high and one low to spin, swap them to reverse, both low to stop; PWM one of them for speed.",
  },
  {
    id: "buzzer-passive-module",
    name: "Passive buzzer module",
    category: "Output",
    pins: ["I/O", "VCC", "GND"],
    footprint: "3-pin header in one row; plug into three adjacent columns or use jumpers.",
    notes: "A passive buzzer with a driver transistor on board: send a square wave to I/O at the note's frequency (tone() or ledcWriteTone()). Many are low-level trigger, so leave I/O high when it should be silent. Power from 3.3 V.",
  },
  {
    id: "rotary-encoder",
    name: "Rotary encoder module (KY-040)",
    category: "Input",
    pins: ["GND", "+", "SW", "DT", "CLK"],
    footprint: "5-pin header in one row; usually off the board with female-to-male jumpers.",
    notes: "Counts steps as you turn it either way, and SW closes when you press the knob. CLK and DT to two GPIOs (read them in an interrupt), SW to a GPIO with the internal pull-up, + to 3.3 V.",
  },
  {
    id: "pcf8591",
    name: "PCF8591 ADC/DAC module",
    category: "Other",
    pins: ["AOUT", "AIN0", "AIN1", "AIN2", "AIN3", "SCL", "SDA", "GND", "VCC"],
    footprint: "Two headers: AOUT and AIN0–AIN3 on one side, SCL, SDA, GND and VCC on the other. Sits off the board with jumpers.",
    notes: "Four 8-bit analog inputs and one analog output over I²C at 0x48: SDA to GPIO 21, SCL to 22, VCC from 3.3 V. Jumpers on the board connect its own light sensor, thermistor and potentiometer to the inputs; pull them to use AIN0–AIN3 yourself. The ESP32's built-in ADC is better for most jobs.",
  },
  {
    id: "water-pump",
    name: "Mini water pump, 3–5 V, with tube",
    category: "Output",
    pins: ["M+", "M−"],
    footprint: "Off the board: its two leads go to a motor driver's outputs or a transistor switch.",
    notes: "Submersible: it must sit in water to pump and should never run dry. Draws around 100–200 mA, so switch it with the L9110, or the PN2222A with a 1N4007 flyback diode, from 5 V (the MB102). Keep water away from the electronics.",
  },
  {
    id: "battery-9v",
    name: "9 V battery",
    category: "Power",
    pins: [],
    footprint: "Not placed on the board: snap on the 9 V battery clip and plug it into the MB102's jack.",
    notes: "Powers the MB102 away from USB. Fine for sensors and LEDs; motors and pumps drain it quickly.",
  },
];

/** The line under a part's name: pins for parts, holes for breadboards, just the category for accessories. */
export const partSummary = (p: LibraryPart) =>
  p.board
    ? `${p.category} · ${SIZES[p.board].holes} holes, ${SIZES[p.board].cols} columns`
    : p.pins.length
      ? `${p.category} · ${p.pins.length} pins`
      : p.category;

export const BUILT_IN_PARTS: LibraryPart[] = PARTS.map((p) => ({ ...p, photo: PART_PHOTOS[p.id] }));

/** Terminal adapters: with no breadboard, a project is built on one. */
const ADAPTER_IDS = new Set(PARTS.filter((p) => p.adapter).map((p) => p.id));
export const isAdapterPart = (partId: string) => ADAPTER_IDS.has(partId);
