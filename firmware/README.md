# Flower wall firmware

Lights a finished petal wall with [FastLED](https://fastled.io), on a Seeed XIAO ESP32-C3. It starts when the wall gets
power, and one button does everything:

- **Short press:** next pattern, then round again from the first: One colour, Centre to rim, Ripple, Rainbow, Twinkle,
  Rainbow wash, Rainbow rings, Rainbow burst, Two-colour burst, Spin, Heartbeat, Breathe, Sparkle, Fire, Fireflies, and Demo.
- **Hold for 0.6 s:** next brightness.

**Demo** is for filming the wall: it shows each pattern in turn for 10 seconds, then fades to black over 2 seconds
before the next one rises. It runs at the wall's brightness and speed (100% shows the patterns as the editor does).
The times are `DEMO_SHOW_MS` and `DEMO_FADE_MS` in `src/config.h`. A press goes from Demo back to One colour.

Five seconds after the last press it saves both, and it starts with them next time. The patterns are the ones under
**Lights** in the [editor](https://blog.abluestar.com/3d-wall-art/), worked out the same way. Over USB (115200 baud),
`p` and `b` do the same as the button, and a number from 0 to 14 then Enter picks that pattern. `d` turns Demo on or off, and `r` puts the two
colours and the speed back to the ones in `src/config.h` (`COLOUR_A`, `COLOUR_B`, 100%).

It is set up for a wall of 41 flowers on a string of 50 WS2812B LEDs. The first 9 LEDs are not in the wall and stay dark.

With WiFi set up, the wall also shows up in [Home Assistant](https://www.home-assistant.io) as a light: on and off,
brightness, and the patterns as its effects. Its settings there are the two colours some patterns use and how fast the
patterns run. See [Home Assistant](#home-assistant) below.

## What you need

- A Seeed XIAO ESP32-C3. Another ESP32-C3 board needs its `board` in `platformio.ini` and its pins in `src/config.h`.
- The wall's LEDs: 5 V WS2812B pixels, 12 mm.
- A push button. The board's own BOOT button does the same, so it works before one is fitted.
- A 5 V supply. Allow up to 60 mA for each LED: 0.5 A for 7, 1.2 A for 19, 2.5 A for 41. FastLED keeps the total under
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
3. Copy `firmware/flower_map.h` from the zip over `src/flower_map.h` here. The one here is for our own
   41-flower wall, whose outline the editor cannot draw yet. Set `LEDS_BEFORE_WALL` in `src/config.h` to 0, or to your
   own number of LEDs before the first flower.
4. Look through `src/config.h`: set `SUPPLY_MILLIAMPS` a little under what your supply gives, and the two colours.
5. With [PlatformIO](https://platformio.org) installed, in this folder:

   ```
   pio run -t upload
   ```

If the layout changes, repeat steps 1, 3 and 5.

## Check it

Press the button until every LED shows one colour. It should be orange. If it is green, change `LED_ORDER` from `RGB`
to `GRB`. Then go on to Ripple: rings should move out from the middle. If they jump about, an LED is out of order.

## Home Assistant

The wall talks to Home Assistant over MQTT and announces itself, so there is nothing to add by hand in Home Assistant.
Without WiFi, or when Home Assistant is down, the button and patterns work as before.

1. In Home Assistant, install the broker: **Settings > Apps > Install app > Mosquitto broker** (called Add-ons in older
   versions), then **Install** and **Start**. Home Assistant then offers the **MQTT** integration under **Settings > Devices & services**:
   **Configure** it.
2. Make a user for the wall: **Settings > People > Users > Add user**, for example `petalwall`, with a password of its
   own. (Users are under **People** once **Advanced mode** is on in your profile.)
3. Copy `src/secrets.example.h` to `src/secrets.h` and fill it in: your WiFi, Home Assistant's IP address
   (**Settings > System > Network**), and the user from step 2. Git ignores `secrets.h`.
4. Load the firmware again (`pio run -t upload`). Over USB it reports `WiFi: <address>` and then `MQTT: connected`.
5. To show it on the Overview page, give the **Petal wall** device an area (its pencil button, then **Area**).

The wall then appears under **Settings > Devices & services > MQTT** as **Petal wall**. Its light shows the pattern
and brightness, and changes there reach the wall at once. Changes from the button show up in Home Assistant too.

The light's own panel (click the wall on a dashboard) has on and off, brightness, the pattern under **Effect**, and
the first colour. Home Assistant's light panel has room for one colour only, so the second colour and the speed are
tiles of their own beside it, on the wall's area page: **Petal wall Second colour** under Lights, and **Speed**. The
second colour stays on when the area's lights are turned off. The wall saves them all like the pattern:
- **First colour** and **Second colour:** the colours that One colour, Centre to rim, Ripple, Twinkle, Two-colour
  burst, Spin, Heartbeat, Breathe and Sparkle use. Each is a colour picker; its brightness slider makes that colour
  darker without dimming the rest. They start as `COLOUR_A` and `COLOUR_B` in `src/config.h`.
- **Speed:** how fast the patterns run, from 25% to 400% of the editor's speed.

If it does not join, it says why over USB every 10 seconds, and `w` then Enter scans for your network.
- **Status 1, or "yours not heard":** check the network name letter for letter; capitals count.
- **Weak signal (below about -70 dBm):** the XIAO ESP32-C3 needs its separate antenna clicked onto the small gold
  socket. Without it the first wall heard its router at -75 dBm and timed out joining (reason 15); with it, -53 dBm.
- **Reason 15 or 202 with a good signal:** the WiFi password is wrong.

