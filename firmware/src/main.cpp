// Lights a petal wall. Short press: next pattern, and after the last, Demo. Long press: next brightness step.
// Over USB serial, "p" and "b" do the same, and a number then Enter picks that pattern. "r" puts the colours and
// speed back to config.h's. "d" turns demo mode on or off.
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
bool demo = false; // cycling through every pattern, for filming; `pattern` is kept for when it ends
uint32_t rgbA = COLOUR_A, rgbB = COLOUR_B; // the two colours some patterns use, as 0xRRGGBB
uint16_t speed = 100;                       // per cent of the editor's speed, SPEED_MIN to SPEED_MAX

uint32_t patternMs = 0, lastFrame = 0;
uint8_t demoPattern = 0; // the one demo mode is showing
uint32_t demoMs = 0;     // time into it, its fade included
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
  demo = memory.getBool("demo", false);
  rgbA = memory.getUInt("colourA", COLOUR_A) & 0xFFFFFF;
  rgbB = memory.getUInt("colourB", COLOUR_B) & 0xFFFFFF;
  speed = constrain(memory.getUShort("speed", 100), SPEED_MIN, SPEED_MAX);
}

void saveSettings() { // flash wears: a value that has not changed is not written again
  if (memory.getUChar("pattern", 255) != pattern) memory.putUChar("pattern", pattern);
  if (!memory.isKey("level") || memory.getUChar("level") != level) memory.putUChar("level", level);
  if (!memory.isKey("on") || memory.getBool("on") != on) memory.putBool("on", on);
  if (memory.getBool("demo", false) != demo) memory.putBool("demo", demo);
  if (memory.getUInt("colourA", COLOUR_A) != rgbA) memory.putUInt("colourA", rgbA);
  if (memory.getUInt("colourB", COLOUR_B) != rgbB) memory.putUInt("colourB", rgbB);
  if (memory.getUShort("speed", 100) != speed) memory.putUShort("speed", speed);
}

void changed(uint32_t now) {
  unsaved = true;
  changedAt = now;
  FastLED.setBrightness(on ? level : 0);
  colourA = screenColour(rgbA);
  colourB = screenColour(rgbB);
  Serial.printf("%spattern %d (%s), brightness %d, %s, colours #%06lX #%06lX, speed %d%%\n", demo ? "demo, " : "", pattern,
                PATTERN_NAMES[pattern],
                level, on ? "on" : "off", (unsigned long)rgbA, (unsigned long)rgbB, speed);
  homeReport();
}

void setPattern(uint8_t p, uint32_t now) {
  if (p != pattern || demo) patternMs = 0;
  pattern = p;
  demo = false;
  changed(now);
}

void setDemo(bool d, uint32_t now) {
  if (d && !demo) { demoPattern = 0; demoMs = 0; patternMs = 0; }
  if (!d && demo) patternMs = 0;
  demo = d;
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

/** `which`: 0 the first colour, 1 the second. */
void setColour(uint8_t which, uint32_t rgb, uint32_t now) {
  (which ? rgbB : rgbA) = rgb & 0xFFFFFF;
  changed(now);
}

void setSpeed(int percent, uint32_t now) {
  speed = constrain(percent, SPEED_MIN, SPEED_MAX);
  changed(now);
}

/** The button and serial turn the wall on as well, so a press is never lost on a dark wall. */
void nextPattern(uint32_t now) {
  if (!on) setOn(true, now);
  else if (demo) setPattern(0, now);
  else if (pattern + 1 == PATTERN_COUNT) setDemo(true, now);
  else setPattern(pattern + 1, now);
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
    else if (c == 'd') setDemo(!demo, now);
    else if (c == 'r') { rgbA = COLOUR_A; rgbB = COLOUR_B; setSpeed(100, now); } // colours and speed from config.h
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
    const Light c = patternColour(demo ? demoPattern : pattern, outs[i], turns[i], FLOWERS[i].base, patternMs, colourA, colourB,
                                  FLOWER_COUNT);
    flowers[i] = CRGB(toByte(c.r), toByte(c.g), toByte(c.b));
  }
  FastLED.show();
}

/** Demo mode's clock, in real time whatever the speed: show, fade to black, next pattern. */
void runDemo(uint32_t since) {
  demoMs += since;
  if (demoMs >= DEMO_SHOW_MS + DEMO_FADE_MS) {
    demoMs = 0;
    patternMs = 0;
    demoPattern = (demoPattern + 1) % PATTERN_COUNT;
    Serial.printf("demo: %s\n", PATTERN_NAMES[demoPattern]);
  }
  float fade = 1;
  if (demoMs < DEMO_RISE_MS) fade = (float)demoMs / DEMO_RISE_MS;
  else if (demoMs > DEMO_SHOW_MS) fade = 1 - (float)(demoMs - DEMO_SHOW_MS) / DEMO_FADE_MS;
  fade = fade * fade * (3 - 2 * fade); // eased, so it settles into black rather than stopping
  FastLED.setBrightness(on ? (uint8_t)(level * fade + 0.5f) : 0);
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(BOOT_BUTTON_PIN, INPUT_PULLUP);
  loadSettings();
  colourA = screenColour(rgbA);
  colourB = screenColour(rgbB);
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
  static uint32_t leftOver = 0; // keeps slow speeds from losing time to rounding
  const uint32_t scaled = since * speed + leftOver;
  leftOver = scaled % 100;
  patternMs = (patternMs + scaled / 100) % periodOf(demo ? demoPattern : pattern, FLOWER_COUNT);
  if (demo) runDemo(since);
  draw();
}
