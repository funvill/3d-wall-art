# Wall object spec

The dimensions every object shares, then the numbers for each one. The rules behind them are in [RULES.md](RULES.md).
Sizes are in millimetres. "Estimated" means worked out by software; nothing here has been confirmed by a print.

## The shared foot

These match the generator's bases. The master copy is [site/src/constants.js](../site/src/constants.js): if it changes,
the objects must change too.

| Feature | Size |
| --- | --- |
| Grid | hexagons 50 across the flats, corners pointing up and down |
| Foot | hexagon 49.4 across the flats, set back 0.3 on each side |
| Foot thickness | 6 |
| Origin | centre of the foot's underside, Z up |
| LED hole | 13.5 across, straight for the first 1, then opening upward |
| Pin holes | three, blind, 19.05 from the centre, 120° apart; the first at -30° |
| Pin hole size | 2.35 across, 4.3 deep, opening to 3.95 at the bottom |
| Pins | 1.75 filament, 9 long, glued into the object |

A base has pin holes in all six corners, so an object can be fitted six ways.

## Limits

| Limit | Value |
| --- | --- |
| Wall | 0.85 to 0.95 wanted, 0.8 smallest |
| Light path | straight, at least 2 wide, to the highest point |
| Slope from upright | 45° outside, 55° inside, 60° for small patches |
| Bridge | 10 |
| Floating regions | none, at layers of 0.1, 0.15, 0.2 and 0.28 |
| Strength | holds a 20 N sideways push near the tip with a safety factor of 2, in PLA |
| Whole object | about 57 x 50 on the bed, up to about 90 high |

## Print settings

The files are designed for a 0.4 nozzle, 0.2 layers, 3 walls, 15% infill and no supports. A translucent filament shows
the light best. The filament and printer profile used for a print belong in the [print log](changelog.md#print-log).

## The objects

Plastic and time are PrusaSlicer estimates for PLA with generic settings, not a tuned printer profile.

| Object | Version | Height | Wall | Plastic | Time |
| --- | --- | --- | --- | --- | --- |
| Unicorn horn | 1.0.0 | 86.0 | 0.95 | 19 g | 2 h 7 min |
| Sea grass | 1.0.1 | 88.3 | 0.9 at the tips, about 1.95 low down | 30 g | 4 h 1 min |
| Barnacle | 1.0.1 | 48.7 | 0.9 | 18 g | 1 h 56 min |
| Coral | 1.0.0 | 72.1 | 0.9 | 16 g | 1 h 51 min |
| Quartz cluster | 1.0.1 | 85.5 | 0.85, about 1.95 at the roots | 22 g | 3 h 0 min |
| Cut gem | 1.0.0 | 48.6 | 0.85 | 13 g | 1 h 19 min |
| Geode | 1.0.1 | 47.6 | 0.85 crystals, 0.9 shell | 17 g | 2 h 10 min |
| Pipe coral | 1.0.1 | 69.8 | 0.9 | 18 g | 2 h 15 min |
| Staghorn coral | 1.0.1 | 86.1 | 0.9 | 17 g | 1 h 58 min |
| Bubble coral | 1.0.1 | 46.9 | 0.9 | 15 g | 1 h 32 min |

Light path and strength were measured on 1.0.0. In 1.0.1 only the barnacle, geode, staghorn and pipe coral light paths
were measured again, and no strength was.

| Object | Light path | Strength, target 2 (estimated) |
| --- | --- | --- |
| Unicorn horn | 2.7 wide | 3.15 |
| Sea grass | 1.8 to 2.5, four tallest blades | 2.45 to 3.32, on a simplified copy |
| Barnacle | about 2 to the rim, one narrowed to 1.6 | not tested |
| Coral | 2.5 to 3.7, all three fingers | 2.39 |
| Quartz cluster | 2.4 to 3.2, three tallest crystals | 2.2 to 2.9 |
| Cut gem | 8.3 | not tested |
| Geode | 3.4 and 3.8, tallest and front crystals | not tested |
| Pipe coral | 2.2 to 8.7, all six pipes | not tested |
| Staghorn coral | 1.1 to 2.0, stops under each solid bloom | 2.08 to 2.71, rough estimate |
| Bubble coral | 9.1, top bubble | not tested |

## Where they miss the limits

- **Steep ceilings inside:** every object has some surface past 60° inside, from 8 mm² (unicorn horn) to about 750 mm²
  (staghorn coral). The insides may come out rough.
- **Steep patches outside:** barnacle, geode and bubble coral each have a few mm² past 60°.
- **Thin spots:** most have a few small creases or grooves under 0.8 mm. The barnacle has the most, about 74 mm².
- **Light path:** staghorn coral, the fourth sea grass blade and one barnacle path are narrower than 2 mm.
- **Slicer warnings on 1.0.1:** at 0.2 mm layers, PrusaSlicer still reports "Collapsing overhang" for the staghorn
  coral, from about 15 mm up. At 0.28 mm it also does for the barnacle and quartz cluster.
- **Other variations:** only variation 1 is checked and exported. In the six that were tried, variations 4 and 9 still
  have floating spots.

## Checks

The scripts need Python with numpy, plus scipy for `walls.py` and shapely for `floating.py`.

```
python checks/floating.py barnacle stl/barnacle-1.0.1.stl
python checks/walls.py barnacle stl/barnacle-1.0.1.stl
python checks/light_path.py barnacle stl/barnacle-1.0.1.stl
```

- **Floating regions:** every setting should read `0+0`. The first number is spots with nothing below them, the second
  is spots that barely touch. The geode has four of the second kind and the barnacle one, each too small to measure.
- **Walls:** look at every spot under 0.8 mm. Sharp outer edges read as thin too, and are fine.
- **Slicer:** slice with supports off and read the warnings. This matters most: the first version passed our own check,
  and the slicer still found floating regions in three objects.
