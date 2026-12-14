# Prototype (reference only)

An earlier Python generator, built before the v1 hex-base decisions. It uses a single backplate, D-pins, a golden-angle layout, and LEDs hidden under the petals. Not the v1 architecture. See CLAUDE_CODE_HANDOFF.md for its lessons.

# petalgen — parametric petal LED wall generator

Generates a golden-angle (phyllotaxis) rosette of unique 3D-printed petals on a keyed backplate, with one addressable
RGB LED hidden under every petal. Any size: set `width` / `height` (mm or `"12in"`).

```
pip install manifold3d trimesh shapely ezdxf matplotlib numpy scipy
python -m petalgen.generate                                  # 12" x 12" sample
python -m petalgen.generate --width 18in --height 18in --name square_18in
python -m petalgen.generate --width 8in --height 8in --plate-shape circle --led-type pcb10
python -m petalgen.generate --config my_config.json          # every parameter, see petalgen/config.py
```

## How it works

1. **Layout** – Vogel's formula (`φ = n·137.508°`, `r = c·√n`) with `c` set by `pitch`, so the petal count scales with
   area. Every position gets its own length, width, tilt, height and yaw, blended from centre to edge (`*_in` / `*_out`).
2. **Petals** – flat-bottomed, domed leaf shapes. They print flat on the bed with no supports. The ID is engraved
   underneath, and a D-shaped socket near the root takes the pin.
3. **Registration** – straight vertical D-pins. The plate pocket and the petal socket share the petal's own yaw, so a
   petal only seats one way round. Pin diameter is coded by ring band (4.6 / 5.2 / 5.8 mm), so a petal can't go in the
   wrong band. Petal heights are rounded so pins come in a handful of lengths (see `report.json → pins`).
4. **Hidden LEDs** (`led_mode: under`) – each LED sits under its own petal, which acts as the hood. The solver ray-casts
   `view_rays` directions inside `view_cone_deg` (45°) from every LED. It widens, flattens, lengthens or lowers the
   petal, or slides the LED, until no LED is visible from more than `hide_tolerance` of the rays. Light spills out
   sideways onto the plate and the outer neighbours (Herschel Shapiro's halo effect, with the source hidden).
   `led_mode: behind` puts the LED inward of the root, shaded by the inner neighbours' tips (harder to converge).
5. **Clearances** – pairwise `min_gap` between neighbouring petals ≥ `petal_gap`. Side-by-side clashes slim the
   petals; stacked clashes lift the inner petal one pin step (the Parete "neighbours never touch" rule).
6. **Wiring** – nearest-neighbour + 2-opt chain from the controller corner. Wire channels are cut into the back along
   the chain. Check `chain_max_hop_mm` against your pixel string's wire spacing (`led_string_spacing`).

## Output folder

| path | what |
|---|---|
| `preview.html` | lit 3D preview, works offline (orbit, patterns, filament/plate colours, LED markers) |
| `petals/P###.stl`, `BUD.stl`, `petal_plate_##.3mf` | print-oriented petals, packed onto bed-sized plates |
| `pins/pin_d*_L*_xN.stl`, `pins_plate_##.3mf` | D-pins grouped by size: any pin in a group fits any petal in that group |
| `plate/backplate_full.stl` | one-piece plate (6 mm) |
| `plate/backplate_tile_ij.stl`, `bowtie_*.stl` | plate split to fit `print_bed`; seams dodge holes; bowtie keys glue in from the back |
| `cnc/backplate_front.dxf`, `cnc/backplate_back_mirrored.dxf` | two-sided CNC job; layer names carry face + depth; dowel holes register the flip |
| `assembly_map_1to1.svg` | print at 100%: pocket numbers, key ticks, LED chain order |
| `led/layout.json` | Lotus-style pixel list: strip, index, angle, radius, ring, x, y (mm, plate centre origin) |
| `led/ledmap.json` | WLED 2D ledmap |
| `led/pixelblaze_map.json` | Pixelblaze 2D map |
| `report.json` | solver results, pin list, power, every solver action |

## LED hardware

* `bullet12` – WS2811 12 mm bullet pixel strings. 12 mm through-hole with a 1.5 mm front web for the flanges and a
  16 mm counterbore behind. No soldering, but the bullets stick out 23–38 mm behind the plate, so mount on standoffs.
* `pcb10` – 10 mm round WS2812B boards in a back pocket with a 6 mm window. The plate sits nearly flush, but every
  pixel needs soldering.
* Power: 60 mA per pixel at full white (5 V). The 12" sample is 57 px ≈ 3.4 A worst case, so cap brightness or use 12 V
  pixels for bigger pieces.

## Firmware

`led/layout.json` matches the fields Lotus's `/api/sim/layout` reports, so its radial / ring / angle patterns map onto
the rosette. For more than ~200 px, run the patterns on an ESP32 (WLED with `ledmap.json`, or a C port), since Lotus's
MicroPython frame loop is ~65 ms at 180 px.

## Known limits

* Large pieces (300+ petals) don't fully converge yet: the clash/LED solver fixes one thing at a time.
* The preview glow is an approximation (distance falloff + facing, with no true occlusion).
* The bud has no LED of its own.
