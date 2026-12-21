# Flower wall firmware

Lights a finished petal wall with [FastLED](https://fastled.io). It starts when the wall gets power, and one button
does everything:

- **Short press:** next pattern (One colour, Centre to rim, Ripple, Rainbow, Twinkle, then round again).
- **Hold for 0.6 s:** next brightness.

Five seconds after the last press it saves both, and it starts with them next time. The patterns are the ones under
**Lights** in the [editor](https://blog.abluestar.com/3d-wall-art/), worked out the same way.

It has not been tried on real LEDs yet.

## What you need

- An ESP32 dev board (the classic ESP32; an S3 or C3 needs another `board` in `platformio.ini` and other pins).
- The wall's LEDs: 5 V WS2811 pixels, 12 mm. For another chip, change `LED_CHIP` in `src/config.h`. A 12 V string needs a
  12 V supply, and must never be joined to the board's 5 V pin.
- A push button.
- A 5 V supply. Allow up to 60 mA for each LED: 0.5 A for 7, 1.2 A for 19, 2.3 A for 37.

## Wire it

Do this with the power off.

| From | To |
| --- | --- |
| Supply + | the string's + wire, and the board's 5V (or VIN) pin |
| Supply − | the string's − wire, and the board's GND |
| GPIO 18 | the data wire at the **input** end of the string (the arrow on each LED points away from the board) |
| Button | between GPIO 19 and GND |

Unplug the supply from the board before you connect USB, so the two do not feed each other. The LEDs draw too much to
run from the board or from USB. The ESP32 sends a 3.3 V signal, a little under what 5 V LEDs ask for; if the first LED
flickers or shows wrong colours, put a 74AHCT125 level shifter, powered from 5 V, between GPIO 18 and the string.

## Load it

1. In the editor, open your design and choose **Download all (zip)**.
2. Fit the LEDs in the order shown in `firmware/wiring.svg` in the zip. It is drawn from behind.
3. Copy `firmware/flower_map.h` from the zip over `src/flower_map.h` here. The one here is the default 7-flower wall.
4. Look through `src/config.h`: set `SUPPLY_MILLIAMPS` a little under what your supply gives, and the two colours.
5. With [PlatformIO](https://platformio.org) installed, in this folder:

   ```
   pio run -t upload
   ```

If the layout changes, repeat steps 1, 3 and 5.

## Check it

Press the button until every LED shows one colour. It should be orange. If it is not, change `LED_ORDER` from `RGB` to
`GRB`. Then go on to Ripple: rings should move out from the middle. If they jump about, an LED is out of order.
