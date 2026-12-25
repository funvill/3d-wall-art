# Wall object spec

The dimensions every object shares, then the numbers for each one. The rules behind them are in [RULES.md](RULES.md).
Sizes are in millimetres. "Estimated" means worked out by software; the plate 1
prints came out well and fit, but none of these numbers were measured on them.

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
| Sea anemone | 1.0.0 | 62.7 | 0.9, up to 1.6 at tall tentacle roots | 17 g | 2 h 16 min |
| Spiral shell | 1.0.0 | 82.8 | 0.9, up to 1.3 at the upper whorls | 16 g | 1 h 59 min |
| Sponge cluster | 1.0.0 | 65.9 | 0.9 | 19 g | 2 h 20 min |
| Octopus | 1.0.0 | 61.5 | 0.9 | 14 g | 1 h 28 min |
| Giant clam | 1.0.0 | 46.0 | 0.9, about 1.2 at the lips | 14 g | 1 h 43 min |
| Brain coral | 1.0.0 | 48.7 | 0.9 | 13 g | 1 h 21 min |
| Feather duster worms | 1.0.0 | 73.5 | 0.9, up to 1.7 at the roots | 25 g | 3 h 47 min |
| Sea urchin | 1.0.0 | 56.1 | 0.9 | 16 g | 1 h 53 min |
| Upside-down jellyfish | 1.0.0 | 57.7 | 0.9 | 16 g | 1 h 57 min |
| Seahorse | 1.0.0 | 85.0 | 0.9, up to 1.6 in the stem | 18 g | 2 h 2 min |
| Hydrothermal vent | 1.0.0 | 87.0 | 0.9, thicker at the roots | 22 g | 3 h 8 min |
| Lettuce coral | 1.0.0 | 62.6 | 0.9, up to 1.35 in the tall fold | 20 g | 2 h 27 min |
| Elkhorn coral | 1.0.0 | 72.4 | 0.9, thicker at the roots | 20 g | 2 h 17 min |
| Kelp holdfast | 1.0.0 | 71.9 | 0.9, thicker at the roots | 18 g | 2 h 17 min |
| Mussel ledge | 1.0.0 | 76.2 | 0.9, 1 to 4 at the ledges | 25 g | 3 h 21 min |
| Sea grapes | 1.0.0 | 84.2 | 0.9, thicker at the roots | 34 g | 4 h 9 min |
| Glass sponges | 1.0.0 | 92.3 | 0.9, thicker at the roots | 24 g | 3 h 1 min |
| Sea pens | 1.0.0 | 93.0 | 0.9, thicker at the roots | 25 g | 3 h 1 min |
| Sea stars on a rock | 1.0.0 | 76 | 0.9 | 17 g | 1 h 42 min |
| Nautilus | 1.0.0 | 60 | 0.9 | 16 g | 1 h 44 min |

For plate 1 (unicorn horn to bubble coral), light path and strength were measured on 1.0.0. In 1.0.1 only the barnacle,
geode, staghorn and pipe coral light paths were measured again, and no strength was. For plate 2, both are for 1.0.0; the
giant clam and seahorse were push tested just before small changes to their pebbles. Plate 3 is also for 1.0.0; the
elkhorn coral and mussel ledge were push tested just before small ribs or lumps were added.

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
| Sea anemone | to 3.9 below the top | 3.97 tallest tentacle, 3.55 outer (rough) |
| Spiral shell | to 4.4 below the top | 2.16 at the tip |
| Sponge cluster | to 2.1 below the top | 4.18 tall vase, 5.36 barrel (rough) |
| Octopus | 9.7 wide | 3.72 |
| Giant clam | 4.9 wide, to the mantle | 3.98 |
| Brain coral | 9.2 wide | 6.85 |
| Feather duster worms | 7.2 wide | 3.59 tall tube, 2.68 outer |
| Sea urchin | 3.8 wide | 2.25 outer spine |
| Upside-down jellyfish | 5.9 wide | 2.23 |
| Seahorse | 3.6 wide | 2.02 |
| Hydrothermal vent | 4.7 wide | 2.83 main spire |
| Lettuce coral | 3.8 wide | 3.26 tall fold, 2.5 low fold |
| Elkhorn coral | 2.3 to 3.7 wide | 3.07 and 8.36, on a simplified copy |
| Kelp holdfast | 2.4 tallest blade, 1.4 and 1.7 lower | 3.27 to 3.35 (rough), on a simplified copy |
| Mussel ledge | 2.3 at the top, 1.0 lower tuft | 5.46 and 8.33 (rough), on a simplified copy |
| Sea grapes | 2.8 two tallest stems, 0.7 to 1.4 short ones | 2.55 and 3.33 (rough), two tallest stems |
| Glass sponges | 4.4 to 7.1, all three tubes | 2.77 to 16.2 (rough), on a simplified copy |
| Sea pens | 2.0 to 4.7, all four pens | 3.22 to 10.6, three of four, on a simplified copy |
| Sea stars on a rock | 7.0 wide | 7.24 |
| Nautilus | 7.7 wide | 2.95 |

## Where they miss the limits

- **Steep ceilings inside:** every object has some surface past 60° inside, from 8 mm² (unicorn horn) to about 750 mm²
  (staghorn coral). The insides may come out rough.
- **Steep patches outside:** barnacle, geode and bubble coral each have a few mm² past 60°.
- **Thin spots:** most have a few small creases or grooves under 0.8 mm. The barnacle has the most, about 74 mm².
- **Light path:** staghorn coral, the fourth sea grass blade and one barnacle path are narrower than 2 mm.
- **Slicer warnings on 1.0.1:** at 0.2 mm layers, PrusaSlicer still reports "Collapsing overhang" for the staghorn
  coral, from about 15 mm up. At 0.28 mm it also does for the barnacle and quartz cluster.
- **Slicer warnings on plate 2:** none at 0.2 mm layers. At 0.28 mm, PrusaSlicer reports "Collapsing overhang" for the
  sponge cluster, giant clam and seahorse, and "Loose extrusions" for the giant clam.
- **Close to the strength limit:** the seahorse, spiral shell, upside-down jellyfish and sea urchin only just pass on
  simplified copies. A poorly bonded print could snap. Worm feathers and the seahorse's crown were not tested.
- **Slicer warnings on plate 3:** none at 0.2 mm layers. At 0.28 mm, PrusaSlicer reports "Collapsing overhang" for the
  glass sponges and sea pens.
- **Sea grapes:** the weakest of plate 3. A poorly bonded print could snap at slightly under the 20 N push. The three
  shorter stems were not tested, and neither was the smallest sea pen. About 52 mm² of thin lips show where beads meet.
- **Glass sponges:** the tall tube's estimated buckling factor is 2.17, just over the target.
- **Dim spots on plate 3:** the short sea grape stems, the lower kelp blades and the mussel ledge glow least.
- **Height:** the glass sponges and sea pens are 2 to 3 mm over the suggested 90.
- **Giant clam light:** the light reaches the mantle. The shell lips are solid and only pick up a glow.
- **Sealed pockets:** the sponge cluster rims, one anemone tentacle and the worm crowns hold tiny closed gaps, up to
  about 12 mm³.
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
  is spots that barely touch. A few objects have one to four of the second kind, each 0.01 mm² or less.
- **Walls:** look at every spot under 0.8 mm. Sharp outer edges read as thin too, and are fine.
- **Slicer:** slice with supports off and read the warnings. This matters most: the first version passed our own check,
  and the slicer still found floating regions in three objects.
