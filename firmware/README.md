# Flower wall firmware

Lights a finished petal wall with [FastLED](https://fastled.io), on a Seeed XIAO ESP32-C3. It starts when the wall gets
power, and one button does everything:

- **Short press:** next pattern, then round again from the first: One colour, Centre to rim, Ripple, Rainbow, Twinkle,
  Rainbow wash, Rainbow rings, Rainbow burst, Two-colour burst, Spin, Heartbeat, Breathe, Sparkle, Fire.
- **Hold for 0.6 s:** next brightness.

Five seconds after the last press it saves both, and it starts with them next time. The patterns are the ones under
**Lights** in the [editor](https://blog.abluestar.com/3d-wall-art/), worked out the same way. Over USB (115200 baud),
`p` and `b` do the same as the button, and a number from 0 to 13 then Enter picks that pattern.

It runs on the first wall: 19 flowers, at the end of a string of 50 WS2812B LEDs.

## What you need

- A Seeed XIAO ESP32-C3. Another ESP32-C3 board needs its `board` in `platformio.ini` and its pins in `src/config.h`.
- The wall's LEDs: 5 V WS2812B pixels, 12 mm.
- A push button. The board's own BOOT button does the same, so it works before one is fitted.
- A 5 V supply. Allow up to 60 mA for each LED: 0.5 A for 7, 1.2 A for 19, 2.3 A for 37. FastLED keeps the total under
  `SUPPLY_MILLIAMPS` in `src/config.h` (850 mA, as the board's earlier WLED setup had).

## Wire it

Do this with the power off.

| From | To |
| --- | --- |
| Supply + | the string's + wire, and the board's 5V pin |
| Supply − | the string's − wire, and the board's GND |
| D7 (GPIO 20) | the data wire at the **input** end of the string (the arrow on each LED points away from the board) |
| Button | between D10 (GPIO 10) and GND, two pins below GND on the same edge |

Do not move the button to D0, D8 or D9: held down at power-up, they stop the board starting. Do not use GPIO 18 or 19: on the C3 they are the USB port. The LEDs draw too much to run from USB alone for long at full
brightness. The C3 sends a 3.3 V signal, a little under what 5 V LEDs ask for; if the first LED flickers or shows wrong
colours, put a 74AHCT125 level shifter, powered from 5 V, between D7 and the string.

If the string has LEDs before the first flower, set `LEDS_BEFORE_WALL` in `src/config.h` to how many; they stay dark.

## Load it

1. In the editor, open your design and choose **Download all (zip)**.
2. Fit the LEDs in the order shown in `firmware/wiring.svg` in the zip. It is drawn from behind.
3. Copy `firmware/flower_map.h` from the zip over `src/flower_map.h` here. The one here is the first wall: two rings,
   wired ring by ring from the outside in.
4. Look through `src/config.h`: set `SUPPLY_MILLIAMPS` a little under what your supply gives, and the two colours.
5. With [PlatformIO](https://platformio.org) installed, in this folder:

   ```
   pio run -t upload
   ```

If the layout changes, repeat steps 1, 3 and 5.

## Check it

Press the button until every LED shows one colour. It should be orange. If it is green, change `LED_ORDER` from `RGB`
to `GRB`. Then go on to Ripple: rings should move out from the middle. If they jump about, an LED is out of order.
