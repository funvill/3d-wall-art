# Research and prior art

Collected 2026-12-13. The notes are summaries, not quotes.

## Primary references (from Steven)

| Reference | What it is | Takeaway |
|---|---|---|
| [Herschel Shapiro — Succulent III](https://herschelshapiro.com/succulent-iii/) | Wall sculpture of hundreds of individually carved pine petals, glued, 2K clear coat; ~97 × 100 × 21 cm; pale silvery green centre to near-black rim | **The target look.** Pointed petals with a centre ridge (V-section), golden-angle spiral, small/steep at the centre → large/flat at the rim (dome) |
| [Herschel Shapiro — Succulent](https://herschelshapiro.com/succulent/) | 104 3D-printed petal pieces, overlapping; 79 × 56 × 17 cm, 6 kg; plastic, enamel paint, stainless hardware | A printed version of the same idea |
| [Herschel Shapiro — Light Flower](https://herschelshapiro.com/light-flower/) | 780 printed petals, LEDs, aluminium; 113 × 114 × 16 cm. LEDs sit **between** petals, not inside | The LED reference for later |
| [YouTube: "My LED Sculpture Gamble"](https://www.youtube.com/watch?v=UTK6_9AQjgE) (Herschel Shapiro) | How Light Flower was built: aluminium composite panel cut and folded for depth, aluminium frame, drilled LED holes, etched petal placement marks, LED string pushed through, 780 petals glued permanently | Thin printed shells over LEDs gave faint uneven pastels and broke easily, so he moved LEDs between petals |
| [parete.studio](https://parete.studio/) | Browser generator for parametric 3D-printed wall art (Bambu print kits, sold via MakerWorld). Hex/square/triangle/Voronoi/radial grids; 25/50/100 mm pieces; vortices/magnets/currents rotate pieces; frame tiles snap together and screw to the wall; numbered pockets + 1:1 paper map; **checks every neighbour pair and shortens blades that would touch**. No LEDs | UX model for the generator; numbered pockets + map; neighbour clash check |
| Instagram reel [DfLVay7NKnf](https://www.instagram.com/reels/DfLVay7NKnf/) | a_ilterish.studio "Faceted Hex Wall": 196 printed pieces, designed in Blender, Bambu H2S/H2C, eSun matte PLA; free file on their profile | Faceted hex relief, no LEDs |
| Image Steven shared | A Parete-style render of a hex frame tile: engraved pocket IDs ("1-1", "2-1"), orientation arrows, screw bosses, dashed tile seam, one blue faceted horn piece | Inspired the numbered, keyed hex base |
| [denverquane/lotus](https://github.com/denverquane/lotus) (MIT) | MicroPython on a Pico W driving 180 NeoPixels in 3 strips (GPIO 15/16/17), 60 radial columns × 3. patterns.py (clock, sweep, radial, flower, ripple, pinwheel, rain…), REST API, FastAPI companion server with a simulator and presets, Home Assistant. ~65 ms/frame | Good base for LED patterns later; emit its layout fields (strip, index, angle, radius, ring, x, y) |

## Other lit / parametric prior art

- **Lotus 3D LED wall art** — [Printables 838051](https://www.printables.com/model/838051): 1.2 m, Rhino + Grasshopper, 60 radial slices × 3 pieces, 180 NeoPixels, Pico W, 6 kg+, prints with no supports at 0% infill.
- **PHYLLO** — [hackaday.io 168381](https://hackaday.io/project/168381-phyllo): John Edmark–style bloom with each petal lit from inside; Blender Python phyllotaxis; 78 petals planned. Unfinished (2019). Found that every petal having a unique position defeats identical LED boards.
- **Lumanoi** (Voria Labs) — [Hackaday 2025-12-07](https://hackaday.com/2025/12/07/neat-techniques-to-make-interactive-light-sculptures/): Python Voronoi → OpenSCAD → DXF → CNC; ESP32-S3; 24 V cell boards with 8 HD108 LEDs each, IR hand sensing.
- **Wall Flower cast glass** — [McNeel forum](https://discourse.mcneel.com/t/sculptural-cast-glass-lighting/222188): golden-angle petals (137.5°, scaled) built in Grasshopper, cast in glass.
- **Fibonacci LED boards** — Evil Genius Labs Fibonacci32/128/256/512; [wokwi/splendida](https://github.com/wokwi/splendida) (256 WS2812B in a Fermat spiral, KiCad laid out by Python, Pixelblaze map).
- **Modular LED tiles:** Hexatiles ([Printables 776132](https://www.printables.com/model/776132)), parametric hex LED lamp (MakerWorld 2097144), HexLED with WLED ledmap (MakerWorld 718560), Geoleaf (DIY Machines), the [Nanoleaf-style gem tiles](https://hackaday.com/2024/01/28/building-nanoleaf-inspired-wall-panels-that-look-great).
- **Parametric non-lit generators:** TESSERA (MakerWorld 3058696), NORM hex panels (MakerWorld 1493052).

## Useful technical facts

- Phyllotaxis (Vogel): φ = n × 137.508°, r = c√n.
- 12 mm WS2811 bullet pixel strings push into a 12 mm hole in material ≤ 1.5 mm thick; 8 mm diffused LED; ~60 mA per pixel at full white (5 V); custom string spacing is available from vendors.
- WS2812B 10 mm round boards are ~3 mm thick and need 6 solder joints each.
- Prusa i3 MK3-series printable area is listed as 250 × 210 mm.
