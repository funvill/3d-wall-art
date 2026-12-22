// Lights a petal wall. Short press: next pattern. Long press: next brightness step.
// Over USB serial, "p" and "b" do the same, and a number then Enter picks that pattern.
// With src/secrets.h, Home Assistant can see and change it too (home_assistant.h).
#include <Arduino.h>
#include <FastLED.h>
#include <Preferences.h>
#include "config.h"
#include "flower_map.h"
#include "patterns.h"

const uint8_t BRIGHTNESSES[] = BRIGHTNESS_STEPS;
const uint8_t BRIGHTNESS_COUNT = sizeof(BRIGHTNESSES);

Preferences memory; // kept in flash when the power goes
CRGB leds[LEDS_BEFORE_WALL + FLOWER_COUNT];
CRGB *const flowers = leds + LEDS_BEFORE_WALL;
float outs[FLOWER_COUNT], turns[FLOWER_COUNT];
Light colourA, colourB;

// What the wall is doing: what Home Assistant sees, and what is saved.
uint8_t pattern = FIRST_PATTERN, level = BRIGHTNESSES[FIRST_BRIGHTNESS];
bool on = true;

uint32_t patternMs = 0, lastFrame = 0;
bool unsaved = false;
uint32_t changedAt = 0;

void homeReport();

void loadSettings() {
  memory.begin("flowers");
  const uint8_t p = memory.getUChar("pattern", FIRST_PATTERN);
  if (p < PATTERN_COUNT) pattern = p;
  if (memory.isKey("level")) level = max<uint8_t>(1, memory.getUChar("level"));
  else if (memory.isKey("brightness")) { // firmware before 0.3.0 kept the step, not the level
    const uint8_t step = memory.getUChar("brightness");
    if (step < BRIGHTNESS_COUNT) level = BRIGHTNESSES[step];
  }
  on = memory.getBool("on", true);
}

void saveSettings() { // flash wears: a value that has not changed is not written again
  if (memory.getUChar("pattern", 255) != pattern) memory.putUChar("pattern", pattern);
  if (!memory.isKey("level") || memory.getUChar("level") != level) memory.putUChar("level", level);
  if (!memory.isKey("on") || memory.getBool("on") != on) memory.putBool("on", on);
}

void changed(uint32_t now) {
  unsaved = true;
  changedAt = now;
  FastLED.setBrightness(on ? level : 0);
  Serial.printf("pattern %d (%s), brightness %d, %s\n", pattern, PATTERN_NAMES[pattern], level, on ? "on" : "off");
  homeReport();
}

void setPattern(uint8_t p, uint32_t now) {
  if (p != pattern) patternMs = 0;
  pattern = p;
  changed(now);
}

void setLevel(uint8_t l, uint32_t now) {
  level = l;
  changed(now);
}

void setOn(bool o, uint32_t now) {
  on = o;
  changed(now);
}

/** The button and serial turn the wall on as well, so a press is never lost on a dark wall. */
void nextPattern(uint32_t now) {
  if (on) setPattern((pattern + 1) % PATTERN_COUNT, now);
  else setOn(true, now);
}

void nextBrightness(uint32_t now) {
  uint8_t next = BRIGHTNESSES[0];
  for (uint8_t step : BRIGHTNESSES) if (step > level) { next = step; break; }
  on = true;
  setLevel(next, now);
}

#include "home_assistant.h"

void readSerial(uint32_t now) {
  static int number = -1;
  while (Serial.available()) {
    const char c = Serial.read();
    if (c == 'p') nextPattern(now);
    else if (c == 'b') nextBrightness(now);
    else if (c == 'w') homeScan();
    else if (c >= '0' && c <= '9') number = (number < 0 ? 0 : number * 10) + (c - '0');
    else if (c == '\n' || c == '\r') {
      if (number >= 0 && number < PATTERN_COUNT) setPattern(number, now);
      number = -1;
    }
  }
}

void readButton(uint32_t now) {
  static bool steady = false, last = false, handled = false;
  static uint32_t movedAt = 0, downAt = 0;
  const bool down = digitalRead(BUTTON_PIN) == LOW || digitalRead(BOOT_BUTTON_PIN) == LOW;
  if (down != last) { last = down; movedAt = now; }
  if (now - movedAt >= 25 && down != steady) { // held still long enough to be more than a bounce
    steady = down;
    if (down) { downAt = now; handled = false; }
    else if (!handled) nextPattern(now);
  }
  if (steady && !handled && now - downAt >= LONG_PRESS_MS) { handled = true; nextBrightness(now); }
}

void findPlaces() {
  float far = 1;
  for (int i = 0; i < FLOWER_COUNT; i++) {
    const float x = FLOWERS[i].x, y = FLOWERS[i].y;
    outs[i] = sqrtf(x * x + y * y);
    turns[i] = atan2f(y, x) / TURN;
    if (outs[i] > far) far = outs[i];
  }
  for (int i = 0; i < FLOWER_COUNT; i++) outs[i] /= far;
}

uint8_t toByte(float v) { return v <= 0 ? 0 : v >= 1 ? 255 : (uint8_t)(v * 255 + 0.5f); }

void draw() {
  for (int i = 0; i < FLOWER_COUNT; i++) {
    const Light c = patternColour(pattern, outs[i], turns[i], FLOWERS[i].base, patternMs, colourA, colourB);
    flowers[i] = CRGB(toByte(c.r), toByte(c.g), toByte(c.b));
  }
  FastLED.show();
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(BOOT_BUTTON_PIN, INPUT_PULLUP);
  loadSettings();
  colourA = screenColour(COLOUR_A);
  colourB = screenColour(COLOUR_B);
  findPlaces();
  FastLED.addLeds<LED_CHIP, DATA_PIN, LED_ORDER>(leds, LEDS_BEFORE_WALL + FLOWER_COUNT);
  FastLED.setMaxPowerInVoltsAndMilliamps(SUPPLY_VOLTS, SUPPLY_MILLIAMPS);
  FastLED.setBrightness(on ? level : 0);
  FastLED.setDither(0); // dithering flickers at this frame rate
  homeStart();
  lastFrame = millis();
}

void loop() {
  const uint32_t now = millis();
  readButton(now);
  readSerial(now);
  homeLoop(now);
  if (unsaved && now - changedAt >= SAVE_AFTER_MS) { unsaved = false; saveSettings(); }
  const uint32_t since = now - lastFrame;
  if (since < 16) return; // about 60 frames a second at most
  lastFrame = now;
  patternMs = (patternMs + since) % periodOf(pattern);
  draw();
}
