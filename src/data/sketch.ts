export const SKETCH_FILENAME = "esp32_breadboard_test.ino";

export const IDE_SETUP = [
  "Boards Manager: install “esp32” by Espressif Systems, then choose “ESP32 Dev Module”.",
  "Library Manager: install Adafruit SSD1306, Adafruit GFX, DHT sensor library (Adafruit) and Adafruit Unified Sensor.",
  "Serial monitor speed: 115200.",
];

export const SKETCH = String.raw`#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>

#define PIN_LED 19
#define PIN_BTN 23
#define PIN_POT 4   // ADC2: reads fine while Wi-Fi is off
#define PIN_DHT 18

Adafruit_SSD1306 oled(128, 64, &Wire, -1);
DHT dht(PIN_DHT, DHT22);

bool ledOn = false;
bool lastBtn = HIGH;
unsigned long lastRead = 0;
float tempC = NAN, hum = NAN;

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BTN, INPUT_PULLUP);
  analogReadResolution(12);           // 0-4095
  Wire.begin(21, 22);                 // SDA, SCL
  if (!oled.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("OLED not found: check SDA/SCL or try 0x3D");
  }
  dht.begin();
}

void loop() {
  bool btn = digitalRead(PIN_BTN);
  if (lastBtn == HIGH && btn == LOW) {
    ledOn = !ledOn;
    digitalWrite(PIN_LED, ledOn);
    delay(30);                        // simple debounce
  }
  lastBtn = btn;

  int pot = analogRead(PIN_POT);

  if (millis() - lastRead > 2000) {   // DHT22 needs >= 2 s between reads
    lastRead = millis();
    tempC = dht.readTemperature();
    hum = dht.readHumidity();
    Serial.printf("T=%.1fC  H=%.1f%%  pot=%d  led=%d\n", tempC, hum, pot, ledOn);
  }

  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(1);
  oled.setCursor(0, 0);
  oled.println("ESP32 breadboard test");
  oled.setCursor(0, 16);
  oled.printf("Temp: %.1f C\n", tempC);
  oled.printf("Hum:  %.1f %%\n", hum);
  oled.printf("LED:  %s\n", ledOn ? "ON" : "off");
  oled.printf("Knob: %d\n", pot);
  oled.drawRect(0, 56, 128, 8, SSD1306_WHITE);
  oled.fillRect(0, 56, map(pot, 0, 4095, 0, 128), 8, SSD1306_WHITE);
  oled.display();
  delay(50);
}
`;
