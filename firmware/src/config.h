// Everything you might want to change.
#pragma once

#define FIRMWARE_VERSION "0.7.0"

// Pins (GPIO numbers) on a Seeed XIAO ESP32-C3. Data: D7, which is GPIO 20.
// The button goes between its pin and ground and needs no resistor: D10, which is GPIO 10. The board's own BOOT
// button (GPIO 9) does the same. Avoid D0, D8 and D9 for a button: held down at power-up, they stop the board starting.
#define DATA_PIN 20
#define BUTTON_PIN 10
#define BOOT_BUTTON_PIN 9

// The LEDs. If red shows as green, change RGB to GRB.
#define LED_CHIP WS2812B
#define LED_ORDER RGB

// LEDs on the string before the first flower (on the cable, or another piece). They stay dark.
#define LEDS_BEFORE_WALL 9

// The power supply. FastLED dims the LEDs to stay under this. Set it below what your supply gives.
#define SUPPLY_VOLTS 5
#define SUPPLY_MILLIAMPS 850

// The two colours, as in the editor's Lights settings (Colour and Second colour).
#define COLOUR_A 0xFFA04D
#define COLOUR_B 0x6A5CFF

// How fast the patterns run, in per cent of the editor's speed. Home Assistant can change it.
#define SPEED_MIN 25
#define SPEED_MAX 400

// Demo mode, for filming: each pattern in turn for DEMO_SHOW_MS, then a fade to black over DEMO_FADE_MS. The next
// pattern rises from black over DEMO_RISE_MS, inside its DEMO_SHOW_MS.
#define DEMO_SHOW_MS 10000
#define DEMO_FADE_MS 2000
#define DEMO_RISE_MS 500

// Brightness steps for a long press, out of 255, and the one a new board starts on (0 is the first).
// Home Assistant can set any brightness; a long press then goes to the next step up.
#define BRIGHTNESS_STEPS { 40, 90, 160, 255 }
#define FIRST_BRIGHTNESS 2

// The pattern a new board starts on: 0 One colour, 1 Centre to rim, 2 Ripple, 3 Rainbow, 4 Twinkle, 5 Rainbow wash,
// 6 Rainbow rings, 7 Rainbow burst, 8 Two-colour burst, 9 Spin, 10 Heartbeat, 11 Breathe, 12 Sparkle, 13 Fire,
// 14 Fireflies.
#define FIRST_PATTERN 1

#define LONG_PRESS_MS 600
#define SAVE_AFTER_MS 5000
