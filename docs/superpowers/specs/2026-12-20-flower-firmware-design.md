# Flower wall firmware: design

Status: approved Dec 20, 2026. "Decided" marks what the owner said; everything else is a proposal.

## Why

The finished wall has one LED behind each flower and nothing to drive it. The firmware makes the hanging wall light up like the editor's light preview.

## Goals

- Runs on its own from power-up (decided: a wall-hanging piece).
- One button changes the pattern (decided). No phone, WiFi or app (decided), until the owner asked on Dec 21, 2026 for Home Assistant to see and change the pattern and brightness (decided): WiFi and MQTT, built only when `src/secrets.h` exists.
- Uses FastLED (decided).
- The editor exports the position of every LED (decided).

## Not in this version

Phone or app control (Home Assistant was added in firmware 0.3.0), sound, WLED or Lotus maps, the electronics enclosure, choosing colours with the button.

## Approaches

1. **The editor exports a map (chosen).** Works for every outline. The map has to be exported and uploaded again when the layout changes.
2. The layout built into the firmware. No file to copy, but only full hexagons work.
3. WLED. No code to write, but it is built around WiFi and an app.

## Editor

- `site/src/ledRoute.js` puts the bases in cable order. It works out two routes and keeps the one whose longest hop is shortest, then the one with fewer long hops, then the first:
  - back and forth along the rows, from the top;
  - ring by ring from the outside in, each ring entered next to where the last one ended.
- Checked on 40 layouts: on full panels, and on hexagon and round panels with an empty middle, every hop is to a touching base. Only a rectangle with an empty middle needs a longer hop (100 mm across the gap).
- The zip gains `firmware/flower_map.h`: the number of LEDs and, for each in cable order, its base number and x and y in mm, with the design's link and version in a comment.
- `assembly_order.txt` gains a wiring section: the base numbers in cable order, any hop longer than one base, and a pointer to the picture of the route from behind.
- `assembly_map.svg` does not change.
- Added while building: the zip also gains `firmware/wiring.svg`, the route drawn from behind. The petal map shows type letters, not base numbers, when petals repeat, so a list of numbers alone could not be followed.

## Firmware

A PlatformIO project in `firmware/`.

- `src/flower_map.h`: the exported file. A map of the default 7-base panel is included, so the project builds as it is.
- `src/config.h`: data pin, button pin, LED chip, colour order, the two colours, brightness steps, current limit.
- `src/patterns.h`: the five patterns, ported from `ledColours` in `site/src/glow.js`: One colour, Centre to rim, Ripple, Rainbow, Twinkle. Plain functions with no hardware in them.
- `src/main.cpp`: the button, saving, and drawing at 30 frames a second or more.

Behaviour:

- Short press: next pattern, back to the first after the last.
- Long press (0.6 s): next brightness step.
- Pattern and brightness are saved 5 s after the last press, and restored at power-up.
- FastLED limits the total current: 5 V, 2 A by default.
- The button connects its pin to ground and uses the internal pull-up.

Hardware (found on the real wall, Dec 21, 2026): a Seeed XIAO ESP32-C3, data on D7 (GPIO 20), WS2812B pixels in RGB order, 50 on the string with the 19 flowers last (LEDs 31 to 49), wired ring by ring from the outside in. The C3's GPIO 18 and 19 are its USB port. FastLED 3.10.10 does not link for the C3, so the firmware uses 3.9.20. The button is on D10 (GPIO 10, not a boot pin); the BOOT button (GPIO 9) does the same, and USB serial can change patterns too. Fitted and tried on the wall Dec 21, 2026. The C3 gives a 3.3 V signal, so the first pixel may need a level shifter. The README covers wiring, copying the map, uploading, and checking the colour order.

## Checks

- Route: every base once, and no hop past a touching base on full panels.
- Map: positions match the layout, and the file is in the zip.
- Patterns: `patterns.h`, built on the PC, matches `glow.js` within 2 of 255 over a set of times and layouts, if a C++ compiler is available; otherwise this is reported as not checked.
- The firmware compiles for the ESP32.
- On the real wall (Dec 21, 2026): each LED lit alone and found with a webcam; all five patterns seen running. Colours were not judged closely: the webcam was overexposed.

## Versions

The editor goes to 1.0.21. The firmware has its own version, from 0.1.0.
