import type { LibraryPart } from "@/data/library";

/** Links to a part in the chat's Markdown use this scheme; the chat opens the part's details instead. */
export const PART_URL = "part:";

const resistor = (value: string) => `${value}\\s?(?:Ω|Ω|ohms?)?\\s+resistors?`;

/**
 * Other ways answers refer to the built-in parts, as regex sources. A part's full name always counts.
 * Aliases starting with a capital match that case only ("LED", not the verb "led"); the rest ignore case.
 */
const ALIASES: Record<string, string[]> = {
  "breadboard-half": ["half(?:-size| size)? breadboards?", "400[- ]points? breadboards?"],
  "breadboard-full": ["full(?:-size| size)? breadboards?", "830[- ]points? breadboards?"],
  "esp32-devkit-v1": ["ESP32 DevKit(?: V1)?", "ESP32", "DevKit"],
  // Not a bare "ESP32-S3": the Freenove display has one too.
  "esp32-s3-devkitc-1": ["ESP32-S3[- ]DevKitC(?:-1U?)?(?: N16R8)?(?: (?:dev(?:elopment)? )?boards?)?", "ESP32-S3 N16R8", "ESP32-S3 dev(?:elopment)? boards?", "DevKitC-1U?"],
  // Not a bare "breakout board": sensors come on breakout boards too.
  // Not a bare "terminal adapter": there's one for each dev board.
  "esp32-s3-breakout": ["ESP32-S3 (?:screw[- ])?terminal (?:adapter|board)s?", "ESP32-S3 (?:GPIO )?(?:breakout|expansion) boards?"],
  "esp32-terminal-30": ["(?:ESP32 )?30[- ]?(?:pin|P) (?:ESP32 )?(?:screw[- ])?terminal (?:adapter|board)s?", "ESP32 (?:DevKit V1 )?(?:screw[- ])?terminal (?:adapter|board)s?"],
  "freenove-esp32s3-display-28": ["Freenove(?: ESP32-S3)?(?: 2\\.8″?)?(?: touch)? (?:display|screen)(?: board)?", "ESP32-S3 (?:touch )?(?:display|screen|CYD)(?: board)?", "FNK0104B?", "CYD", "Cheap Yellow Display"],
  "pot-10k": ["potentiometers?", "pots?", "knobs?"],
  "led-5mm": ["LEDs?"],
  // Also "220–330 Ω resistor", the usual advice for an LED.
  "res-220": [resistor("220(?:\\s?[–-]\\s?330)?")],
  "res-1k": [resistor("1\\s?k")],
  "res-10k": [resistor("10\\s?k")],
  "button-6mm": ["(?:tactile|push) buttons?", "push-?buttons?", "tactile switch(?:es)?", "buttons?"],
  ssd1306: ["SSD1306(?: OLED)?(?: display)?", "OLED(?: display| screen)?s?"],
  dht22: ["DHT22", "AM2302"],
  bme280: ["BME280"],
  "hc-sr04": ["HC-SR04", "ultrasonic(?: distance)? sensors?"],
  "pir-hc-sr501": ["HC-SR501", "PIR(?: motion)?(?: sensors?)?"],
  ldr: ["LDRs?", "photoresistors?", "light[- ]dependent resistors?"],
  buzzer: ["active buzzers?", "buzzers?"],
  "buzzer-passive": ["passive(?: piezo)? buzzers?", "piezo buzzers?"],
  "servo-sg90": ["SG90(?: servo)?", "(?:micro )?servos?(?: motors?)?"],
  "dc-motor-3-6v": ["DC(?: hobby)? motors?", "hobby motors?"],
  "relay-module": ["relay modules?", "relays?"],
  "npn-pn2222a": ["PN2222A?", "2N2222A?", "NPN(?: transistors?)?", "transistors?"],
  "diode-1n4007": ["1N400[1-7]", "flyback diodes?", "diodes?"],
  mb102: ["MB102(?: power module)?", "Power MB V2", "(?:breadboard )?power(?: supply)? modules?", "power supply boards?"],
  "cap-100n": ["100\\s?nF(?: ceramic)?(?: capacitors?)?", "0\\.1\\s?[µu]F(?: capacitors?)?", "ceramic capacitors?"],
  "rfid-rc522": ["(?:MF)?RC522(?: RFID)?(?: reader| module)?", "RFID (?:reader|module)s?"],
  "rfid-tags": ["RFID (?:cards?|tags?|key ?fobs?)", "key ?fobs?"],
  mpu6050: ["MPU-?6050", "GY-521"],
  uln2003: ["ULN2003A?(?: stepper)?(?: driver)?(?: board| module)?"],
  "stepper-28byj48": ["28BYJ-48(?: stepper)?(?: motor)?", "stepper motors?", "steppers?"],
  "water-level": ["water(?: level)? sensors?"],
  "light-sensor-module": ["light sensor modules?", "brightness sensors?", "light sensors?"],
  dht11: ["DHT11"],
  "ir-receiver": ["(?:IR|infrared) receivers?(?: modules?)?", "VS1838B?"],
  "ir-remote": ["(?:IR|infrared) remotes?(?: controls?)?", "remote controls?"],
  joystick: ["joysticks?(?: modules?)?", "KY-023"],
  "keypad-4x4": ["4 ?[x×] ?4(?: membrane)? keypads?", "membrane keypads?", "keypads?"],
  "ws2812-strip": ["WS2812B?(?: LED)?(?: strips?)?", "NeoPixels?(?: strips?)?", "(?:RGB |addressable )?LED strips?"],
  "seg7-1": ["(?:single|one|1)[- ]digit (?:7|seven)[- ]segment(?: LED)?(?: displays?)?", "5161A[SB]"],
  "seg7-4": ["(?:four|4)[- ]digit (?:7|seven)[- ]segment(?: LED)?(?: displays?)?", "[35][46][46]1A[SB]"],
  "ic-74hc595": ["74HC595", "shift registers?"],
  "ic-l293d": ["L293D", "H-bridges?"],
  "tilt-switch": ["tilt switch(?:es)?", "ball switch(?:es)?", "SW-520D"],
  thermistor: ["(?:NTC )?thermistors?"],
  "button-12mm": ["12 ?mm(?: tactile| push)? buttons?"],
  "battery-6aa": ["(?:6 ?[x×] ?)?AA battery (?:box|holder|pack)(?:es|s)?", "battery (?:box|holder|pack)(?:es|s)?"],
  "battery-9v-clip": ["9 ?V battery clips?", "battery clips?"],
  "usb-cable": ["(?:micro[- ]?)?USB cables?"],
  "jumpers-mf": ["(?:male[- ]to[- ]female|female[- ]to[- ]male|M-F|F-M)(?: DuPont| jumper)? (?:wires?|jumpers?)", "DuPont wires?"],
  "jumpers-mm": ["(?:male[- ]to[- ]male|M-M)(?: jumper)? (?:wires?|jumpers?)", "jumper wires?"],
  "fan-blade": ["fan blades?", "propellers?"],
  "lcd1602-i2c": ["(?:I2C |I²C )?LCD ?1602(?: displays?)?", "1602 LCDs?(?: displays?)?", "16 ?[x×] ?2 LCDs?", "character LCDs?", "LCDs?"],
  "hall-module": ["(?:H|h)all(?: effect)?(?: switch)? (?:sensors?|modules?)", "A3144", "KY-003"],
  "ds18b20-module": ["DS18B20(?: temperature)?(?: sensors?| modules?)?"],
  "speed-sensor": ["speed (?:sensor )?modules?", "speed sensors?", "photo-?interrupters?", "slot(?:ted)? opto(?:-?couplers?)?"],
  "traffic-light": ["(?:LED )?traffic lights?(?: modules?)?"],
  "rgb-led-module": ["RGB LED modules?", "RGB LEDs?"],
  vl53l0x: ["VL53L0X", "(?:laser|time-of-flight|ToF) (?:distance |ranging )?(?:sensors?|modules?)"],
  "ds1302-rtc": ["DS1302(?: RTC)?(?: modules?)?", "RTC modules?", "real[- ]time clock(?: modules?)?"],
  max30102: ["MAX3010[02]", "heart[- ]rate (?:sensors?|modules?)", "pulse (?:oximeters?|sensors?)"],
  bmp280: ["BMP280", "(?:atmospheric |barometric )?pressure (?:sensors?|modules?)"],
  "rain-sensor": ["rain(?:drops?)?(?: detection)? (?:sensors?|modules?)"],
  "pot-module": ["potentiometer modules?", "rotation sensors?"],
  "vibration-module": ["vibration (?:sensors?|modules?)", "SW-420"],
  "button-module": ["button modules?"],
  "flame-sensor": ["flame (?:sensors?|modules?)"],
  "touch-module": ["(?:capacitive )?touch (?:sensors?|modules?)", "TTP223"],
  "esp-01": ["ESP-?01", "ESP8266(?: Wi-?Fi)?(?: modules?)?"],
  "esp-01-adapter": ["ESP-?01 (?:breadboard )?adapters?", "ESP8266 adapter(?: modules?)?"],
  "ir-obstacle": ["(?:IR |infrared )?obstacle(?: avoidance)? (?:sensors?|modules?)"],
  "bluetooth-module": ["HC-0[56]", "JDY-31", "Bluetooth (?:serial )?modules?"],
  "soil-moisture": ["(?:capacitive )?soil(?: moisture)? (?:sensors?|modules?)"],
  mq2: ["MQ-?2(?: gas)?(?: sensors?| modules?)?", "gas sensors?"],
  "tt-motor": ["TT(?: gear)? motors?", "(?:yellow )?gear(?:ed)? motors?"],
  l9110: ["L9110S?(?: motor driver)?(?: modules?)?"],
  "buzzer-passive-module": ["(?:passive )?buzzer modules?"],
  "rotary-encoder": ["rotary encoders?(?: modules?)?", "KY-040"],
  pcf8591: ["PCF8591(?: ADC| AD converter)?(?: modules?)?"],
  "water-pump": ["(?:mini |submersible )?water pumps?", "pumps?"],
  // Not "9 V battery clip": that's the clip.
  "battery-9v": ["9 ?V batter(?:y|ies)(?! clips?)"],
  "cap-10u": ["10\\s?[µu]F(?: electrolytic)?(?: capacitors?)?", "electrolytic capacitors?"],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Entry = { id: string; src: string; exact: RegExp | null };

type PartMatcher = { regex: RegExp | null; entries: Entry[] };

/** One regex for every way of naming every part in the library, longest phrasing first. */
export function partMatcher(parts: LibraryPart[]): PartMatcher {
  const entries: Entry[] = parts
    .flatMap((p) => [...(p.name.length >= 3 ? [escape(p.name)] : []), ...(ALIASES[p.id] ?? [])].map((src) => ({ id: p.id, src })))
    .sort((a, b) => b.src.length - a.src.length)
    .map((e) => ({ ...e, exact: /^[A-Z]/.test(e.src) ? new RegExp(`^(?:${e.src})$`, "u") : null }));
  if (!entries.length) return { regex: null, entries };
  // Whole words only, so "ESP32-S3" or "spot" don't match "ESP32" or "pot".
  const regex = new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${entries.map((e) => `(${e.src})`).join("|")})(?![\\p{L}\\p{N}_-])`, "giu");
  return { regex, entries };
}

/** The part a match names, if its case is right. */
function idOf(m: RegExpMatchArray, entries: Entry[]): string | undefined {
  const group = m.findIndex((g, i) => i > 0 && g !== undefined);
  const entry = entries[group - 1];
  return entry && (!entry.exact || entry.exact.test(m[0])) ? entry.id : undefined;
}

// Just enough of the Markdown syntax tree (mdast) to rewrite text into links.
type MdNode = { type: string; value?: string; url?: string; children?: MdNode[] };

const SKIP = new Set(["link", "linkReference", "inlineCode", "code", "heading", "definition"]);

/**
 * Remark plugin that turns the first mention of each library part into a `part:<id>` link.
 * Code, headings and existing links are left alone.
 */
export function remarkPartLinks({ regex, entries }: PartMatcher) {
  return () => (tree: MdNode) => {
    if (!regex) return;
    const linked = new Set<string>();

    const split = (text: string): MdNode[] => {
      const out: MdNode[] = [];
      let last = 0;
      for (const m of text.matchAll(regex)) {
        const id = idOf(m, entries);
        if (!id || linked.has(id)) continue;
        linked.add(id);
        if (m.index > last) out.push({ type: "text", value: text.slice(last, m.index) });
        out.push({ type: "link", url: PART_URL + id, children: [{ type: "text", value: m[0] }] });
        last = m.index + m[0].length;
      }
      if (!out.length) return [{ type: "text", value: text }];
      if (last < text.length) out.push({ type: "text", value: text.slice(last) });
      return out;
    };

    const visit = (node: MdNode) => {
      if (!node.children) return;
      node.children = node.children.flatMap((child) => {
        if (child.type === "text" && child.value) return split(child.value);
        if (!SKIP.has(child.type)) visit(child);
        return [child];
      });
    };
    visit(tree);
  };
}
