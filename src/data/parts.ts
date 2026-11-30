import { lastColumn } from "./board";
import type { BoardSize } from "./types";

export function partsList(size: BoardSize): [qty: string, part: string, note: string][] {
  return [
    ["1", "ESP32 DevKit V1, 30-pin (ESP32-WROOM-32)", "Pin labels follow the common DOIT 30-pin layout."],
    ["1", `${size.name} breadboard, ${size.holes} holes`,
      size.rails ? `This guide places everything in columns 1–${lastColumn(size.layout)}.` : "Too small for this build — see the Wiring tab."],
    ["~22", "Jumper wires, male–male", "Mixed colors. Keep red for 3.3 V and black for GND."],
    ["1", "Potentiometer, 10 kΩ", "3 legs in a line."],
    ["1", "LED, 5 mm", "Any color."],
    ["1", "Resistor, 220 Ω", "For the LED. 330 Ω also fine."],
    ["1", "Tactile push button, 6 mm", "4-leg type, straddles the center gap."],
    ["1", "SSD1306 OLED, 0.96″, 128×64, I²C", "4-pin version (GND, VCC, SCL, SDA)."],
    ["1", "DHT22 / AM2302 sensor", "Bare 4-pin sensor. The 3-pin breakout already has its pull-up."],
    ["1", "Resistor, 10 kΩ", "Pull-up for the DHT22 data line."],
    ["1", "USB cable", "Must carry data, not charge-only."],
  ];
}

export const AVOIDED_PINS: [pins: string, reason: string][] = [
  ["GPIO 0, 2, 12, 15", "are boot “strapping” pins. Parts pulling them high or low can stop the board from booting or uploading."],
  ["GPIO 6–11", "are wired to the internal flash chip. Never use them."],
  ["GPIO 1 and 3 (TX0/RX0)", "carry USB serial. Using them breaks uploads and the serial monitor."],
  ["The whole row-j header (VIN, D13–D35, VN, VP, EN)", "has no free hole beside it, because the module covers rows b–j. Every jumper starts from the 3V3-side header in row b instead."],
  ["ADC1 pins (GPIO 32–39)", "keep working with Wi-Fi on, but they’re all on the row-j header. The knob uses GPIO 4, an ADC2 pin, which works because the test sketch leaves Wi-Fi off."],
  ["VIN", "carries 5 V from USB. Nothing in this build connects to it."],
];
