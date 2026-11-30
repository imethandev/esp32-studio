export const STEPS: [title: string, body: string][] = [
  ["Seat the ESP32", "USB end at column 1, hanging off the edge. The 3V3 header goes in row b and the other header in row j, columns 1–15, so the module covers rows b–j. Row a stays free: one hole beside each 3V3-side pin."],
  ["Test the bare board", "Plug in USB, upload the Blink example and confirm the onboard LED flashes. Unplug when done."],
  ["Wire power (W1–W4)", "3V3 and GND to the bottom rails, then the two long bridges: bottom − to top − and bottom + to top +."],
  ["Potentiometer", "Place it (P1), then its three wires."],
  ["LED and resistor", "Place the 220 Ω resistor and the LED with the long leg in the resistor’s column, then the two wires."],
  ["Push button", "Straddle the center gap, then wire its left column to D23 and its right column to the bottom − rail."],
  ["OLED", "Seat it so its printed pin labels match the table, then its four wires."],
  ["DHT22", "Seat the sensor, add the 10 kΩ pull-up from the DATA column to the + rail, then its three wires."],
  ["Check every row", "Tap through the table one row at a time and compare each blinking wire with your board. Nothing should touch VIN."],
  ["Upload and test", "Flash the test sketch. The OLED shows temperature, humidity and a knob bar; the button toggles the LED."],
];

export const TROUBLESHOOTING: [problem: string, fix: string][] = [
  ["Upload stalls at “Connecting…”", "Hold the BOOT button on the ESP32 until the upload starts. If no port appears, try another cable and install the CP210x or CH340 USB driver."],
  ["OLED stays blank", "Swap SDA and SCL, confirm VCC is on the + rail, and try address 0x3D in the code."],
  ["DHT22 reads “nan”", "Check the 10 kΩ pull-up sits in the DATA column, and don’t read more often than every 2 seconds."],
  ["Some parts work, others are dead", "Your rails may be split in the middle — look for a break in the red and blue lines and bridge it."],
  ["LED never lights", "It’s in backwards. The long leg goes in the resistor’s column."],
];
