# Petal wall generator v1 spec

Dec 13, 2026 · @Steven

Edited after a review on Dec 13, 2026. Items marked "(proposed)" came from that review and have not been confirmed by Steven.

## Summary

Version 1 is a browser-based generator that designs a 3D-printed petal wall sculpture in the style of Herschel Shapiro's *Succulent III* and exports every part as an STL. It runs as static HTML and JavaScript files for upload to a personal website, with no server.

Each petal is unique and sits on an identical-shaped hex base. The bases bolt to each other to form the backplate, and the assembled panel hangs on a French cleat. Every part prints in white.

The first physical build is a one-day test: 7 bases (a centre hex plus one ring, about 15 cm across) carrying 12 petals: a cluster of six on the centre base and one petal on each of the six ring bases.

Out of scope for v1: LED control and wiring plans (each base holds one LED and passes its cable; both added in 1.0.21), CNC-cut wood backplates, and any automatic fixing of petal clashes.

## Layout and outline

Petals sit on a regular hex grid of bases. The spiral look comes from how each petal is turned, sized and tilted on its base, not from where the bases sit.

- **Orientation (proposed):** pointy-top hexes. Two faces of every base are vertical, so bases form horizontal rows 50 mm apart (at 5 cm bases), with rows about 43.3 mm apart vertically.
- **Numbering (proposed):** base 1 is the centre. Numbers then run ring by ring, clockwise as seen from the front, each ring starting at the base to the upper right.
- **Outline:** a choice of hexagon or round.
  - Hexagon is set by rings around the centre hex: 1 ring = 7 bases (\~15 cm across at 5 cm bases), 2 rings = 19, 3 rings = 37 (\~35 cm), 4 rings = 61 (\~45 cm).
  - Round is set by diameter. It keeps every hex whose centre falls inside the circle, giving a slightly stepped edge.
  - Rectangle is set by width and height, 100–440 mm each, and keeps every hex whose centre falls inside (added Dec 14, 2026, after *Retro Dimension II* and *Sweepy Sprouts*). The largest has 93 bases.
- **Leaning:** outward from the centre (the default), inward toward it (full-tile shapes only, as leaves would meet over the middle, and not the shell, which fans out into its neighbours; *Ocean's Pull II*), or a sweep: the panel splits along a line at 25° and each half leans away from it, more the further from the line (*Sweepy Sprouts*). With a sweep there is no flower in the middle.
- **Spiral look:** each petal points outward from the centre, plus a spiral twist (golden-angle based) and per-petal variation from the seed.
- **Centre-to-edge blend:** petals are small and steep at the centre, then larger and flatter toward the rim, so the piece swells into a dome.
- **Petals per base:** usually 1. The centre hex always carries a cluster of six, one leaning out over each edge, round its LED (decided Dec 14, 2026; it replaces the spiral bud). The first rings can carry 2–3 per base, with a slider for how far out the extra petals reach. The outermost ring always carries 1 petal per base. Exceptions (Dec 14, 2026): a full-tile shape is always one per base, the centre included; leaning in or sweeping drops the centre cluster.

## Petals

Thirteen shapes in two kinds (six leaves, seven full-tile), all driven by the same sliders, so any shape can be tuned without new controls. Leaves grow beside the LED and lean over it. Full-tile shapes (added Dec 14, 2026) fill their hexagon at the foot and rise over the LED as a hollow shell, so the light glows through their walls. A translucent filament suits them best.

| Shape | Look | Print note |
| --- | --- | --- |
| Agave | Long, pointed, ridge down the middle (V-section); the *Succulent III* look | Needs supports under the V, or prints on edge |
| Echeveria | Wide spoon, rounded tip, shallow cup | Prints flat |
| Dahlia quill | Edges curl up into a half-tube; reads as a rolled cone | Needs supports |
| Teardrop | Soft dome, flat underside (current preview's petal) | Prints flat |
| Faceted blade | Low-poly, flat facets, crystal-like | Prints flat |
| Pinecone scale | Short, thick, diamond-shaped, tight overlap | Prints flat |
| Horn (full tile) | Ridged horn that leans and flicks up at the tip (*Ocean's Pull II*) | Standing, no supports at any setting |
| Sprout (full tile) | Bulb that draws out into a finger with a round end (*Sweepy Sprouts*) | Standing, no supports at any setting |
| Tentacle (full tile) | Three lobes winding up a wavy arm | Standing, no supports at any setting |
| Crystal (full tile) | Six-sided shard with a bevelled point, lined up with its hexagon | Standing, no supports at any setting |
| Lotus bud (full tile) | Five folded petals closing to a point (after *Retro Dimension II*) | Standing, no supports at any setting |
| Scallop shell (full tile) | A ribbed fan, flat across its lean, with a round top | Standing, no supports at any setting |
| Flame (full tile) | A teardrop that turns as it rises and sways | Standing, no supports at any setting |

Lotus, shell and flame were leaves at first, with a two-layer lotus; on Dec 14, 2026 they became full-tile shapes, so every new shape houses its LED.

**Looks:** "Start from a look" sets every design setting for a whole piece at once (Succulent, Ocean swell, Lotus buds, Sweeping sprouts, Crystal burst, Tentacles, Flame flower, Scallop shells). It keeps the hex size, depth, numbers, printing fits, variation and seed, which belong to the printer and the parts. Each look comes out with no problems and no supports.

"Prints flat" holds because the pins that join a petal to its base are separate (see "Petal fit and wall mount"). The petal only has a socket in its underside, so flat-bottomed shapes sit straight on the bed.

**Shared sliders:** length, width, tip sharpness, ridge or cup depth, tip curl (up or down), thickness.

**Reach:** petal length defaults to 1.6× the base width at the rim (\~8 cm at 5 cm bases), shorter toward the centre. Adjustable.

**Variation:** a seed number drives small per-petal changes in twist, size and tilt within the slider limits, so every petal is unique. The **Variation** setting (0–1, since 1.0.9) scales those changes. Its default was 1 and is 0 since 1.0.10; a link or preset made before 1.0.10 that leaves it out still means 1, so it still opens the design it showed. At 0 petals at the same distance from the centre and the same angle to their hexagon come out the same, and they are printed as **types**: one part per type, printed as many times as it is used, and turned by a multiple of 60° into place. That works because the foot is a hexagon and every corner of a base has a pin hole. A type's letter (A, b, C, d, E, F, H, J, L, n, o, r, t, U, y, then two letters; no P, which is d upside down) is cut under its foot in place of a number, with no up triangle, since each copy is turned its own way. Mirror images are separate types. With the hex outline and leaning out, 1 to 5 rings give 2, 4, 7, 11 and 16 types. Sweep across and the rectangle and round outlines repeat less (issue #1, point 7).

**Numbering:** each petal piece carries its number recessed on its underside beside the LED hole, matching its base.

## Hex bases

Every base has the same shape: a hollow hex cup, open at the back, that bolts to its neighbours to form the backplate.

- **Size:** 5 cm across the flats (each face \~29 mm wide), the same for every design, so petals of any shape from any design fit any base. It was adjustable to 10 cm until Dec 14, 2026. 5 cm is the minimum: the LED box, its ears, the pins, the cleat post and the screw ends fill a cup of that size (was 4 cm before the LED).
- **Depth:** 16 mm by default and at least, adjustable to 40 mm. That holds the plate, the 10 mm LED box and 4 mm behind it, and stacks the bolt above the 6 mm wire gap. At 26 mm and up, each face gets two bolt holes, one above the other.
- **Any way round (1.0.3, Dec 14, 2026):** the base has the same shape turned any of six ways, so any side fits any side and a plain base fits any spot. Before 1.0.3 faces alternated peg and socket and only the triangle mark said which way was up; 1.0.3 bases do not join earlier ones.
- **Alignment cones:** every face has a cone peg at u = −7 and a cone socket at u = +7, so the peg of one face lands in the socket of whichever face it meets. Cones have a 45° half-angle (proposed): steep enough to print in a vertical wall without supports, and shallow enough to join rows (see "Joining the bases").
- **Bolts:** an M3 clearance hole through each face, with a hex nut trap on the inside, set point-up so it prints without supports. Fastened with M3 × 8 socket-head screws (M3 × 10 until 1.0.3). Every face has a nut trap, 5.9 mm across flats (5.7 until 1.0.3) so a 5.5 mm screw head fits it: the head sits in the trap of one wall and the nut in the other's. The screw end then stands 3.5 mm into the cup. The screw is turned from behind, at an angle, with a 2.5 mm ball-end hex key (proposed, was an L-key): the opposite wall is in the way of a straight key. Bolt the bases before fitting the LEDs. One or two bolts per joint is expected to be enough.
- **Numbers:** all on the underside of the top plate, inside the cup, readable from behind, 5 mm tall: the base's own number below the LED hole, an up triangle above it, and beside each side the number of the neighbour that side meets, its top toward that side (base 7's side toward base 12 reads "12"); outer sides are blank. The numbers are what turn a base the right way. Until 1.0.3 the neighbour numbers were on the outside of each face. A toggle turns numbers off to produce a single plain base STL.
- **Cleat posts (1.0.5):** two posts, in the top and bottom corners of the cup, each right under a pin socket, with a pilot hole for a self-tapping M3 × 10 screw from behind (proposed), so the cleat strip can sit on any row. The boss narrows into the post by a 45° cone, and the socket narrows into the pilot hole by a 45° cone, so nothing overhangs when the base prints plate-down. (Since 1.0.7 the filament pin hole is narrower than the pilot and the boss narrower than the post, so neither cone is needed: the pin hole opens straight into the pilot, a step that faces up in print.) In 1.0.3 there was a post in every corner, beside the socket, and its end roofed over part of the socket. A base in the cleat row must have a post in its top corner: numbered bases do when turned by their numbers, and a plain base does in two of its six turns. The shape is now the same turned a half turn; its sides still meet every way.
- **LED:** one 12 mm pixel in a clear 22 × 20 × 10 mm box, on a flat three-wire cable (decided Dec 14, 2026). It is pushed in from behind; its tabs go through a 12.2 mm hole in the 2 mm plate (hole 4 of the printed LED gauge; it was 11.4 mm before that test). The box lies against the plate with the wires left and right and its two screw ears up and down. The hole size is a setting, tuned with the LED gauge in the test pack.
- **Wire gaps:** 6 × 6 mm, in the middle of the back rim of all six faces, so a cable can enter or leave any base on any side. The gaps of joined bases line up.
- **Print orientation:** top plate down on the bed, so the number inside prints as a floor.
- **Wall and plate thickness (proposed starting values):** 3 mm walls, 2 mm top plate. The M3 × 8 screw must span two walls, less both nut-trap recesses, plus a 2.4 mm nut.

### Joining the bases

The cones point along the face normals, in the plane of the panel, so a base cannot drop in from the front or the back. It has to slide in sideways.

- A cone with half-angle α only lets its base approach from within α of the face normal.
- Sliding a single base into a pocket with three placed neighbours would need α of 60° or more, which is too shallow to align anything. Any base-by-base order meets this case.
- Joining each horizontal row as a straight chain, then mating whole rows along the zigzag seam, needs only 30°.
- The panel is therefore joined rows first, then row to row, and the generated join order follows that.

## Petal fit and wall mount

**Petal to base:** every petal grows straight out of its own hex foot, as one printed part with no stem, like the carved petals of the original (decided Dec 14, 2026, from photos of the original; it replaces the pins of several lengths and the petal root block). The foot lies flat on the front of its base and covers it. Three short pins, hidden between the two, locate it: one end of each is glued into the foot, the other press-fits into the base. A drop of glue between foot and base holds it for good. Petals are not meant to come out in v1.

- The foot is 6 mm thick and set back 0.3 mm on every side, so neighbouring feet never rub. A 13.5 mm hole in the middle lets the LED through; its lens stands 5 mm above the foot. Since 1.0.6 the hole in a leaf petal's foot is a 45° cone, 13.5 mm at the back and 25.5 mm at the top, so more light gets out sideways; under the root of a petal the foot stays solid, so no petal sits over air. Full-tile shapes open into their hollow by the funnel cone added in 1.0.2.
- A single petal grows from the side of the foot nearest the middle of the panel and leans out over the LED like a hood, so the light washes over the petals and the LED is mostly hidden. In the centre cluster, and for the extra petals of an inner base, the root stands on the outer side of the LED.
- Pins are pieces of 1.75 mm filament, cut 9 mm long (anything from 8 to 10 mm works), three per petal, a third of a turn apart: two above the LED and one below it (1.0.7). Nothing has to be printed for them. Until 1.0.7 they were two printed 5 mm D-section pins, 8.7 mm long. The holes in the foot are blind, 4.3 mm deep; the holes in a base have no floor, so a pin cut long just goes further in. The base has a hole in each of its six corners, so a petal goes onto it turned any of six ways (since 1.0.3; before, it fitted one way only). Three thin pins have about a fifth of the cross-section of the two D-pins: they locate the petal, and the glue between foot and base holds it. Bases and petals printed before 1.0.7 do not fit the filament pins.
- The petal's rotation and tilt are built into where it leaves the foot, so identical bases and pins still give a different angle at every spot. The triangle under the foot points up the wall.
- Petals print standing on their foot.
- Multi-petal pieces use the same three pins.
- Fit clearance defaults to 0.15 mm and is one setting for the pin holes and the cones. The 0.15 was tuned for the 5 mm pins; reprint the ladder in the test pack, now 1.75 mm holes, before trusting it for filament.

**Wall mount:** a French cleat.

- Panel side: a printed strip with a 45° bevel, screwed into the cleat bosses across the widest row, just above centre.
- Wall side: a matching bevelled strip, exported as an STL and as a DXF for cutting from wood.
- The cleat holds the panel about 10–12 mm off the wall, leaving room for wiring.

## Generator web page

A static page (HTML + JavaScript files, no server) using a JavaScript 3D library (three.js), uploadable to any static website. All geometry is built in the browser.

- **3D view:** orbit, zoom and pan; all parts rendered in white; a toggle to hide petals and see the bases.
- **Controls:** outline (hexagon/round) and its size, hex size, base depth, petal shape, the shared petal sliders, reach, centre-to-edge blend, spiral twist, petals per base, minimum wall thickness, fit clearance, base numbers on/off.
- **Draft and Apply:** moving a control shows a quick draft at once; Apply builds, checks and unlocks the downloads.
- **Explode:** separates every part and shows them from the side.
- **View buttons** (1.0.10): Top, 45° and Side, over the top right of the view, turn the camera to look at the wall from the front, from 45° below the top edge, or edge-on, framed to fit. They work exploded too.
- **Hide settings** (1.0.10): hides the settings panel so the view fills the window; the same button shows it again.
- **Errors** (1.0.12): every error message has a **Copy this error** button. It copies the message, the version, the link to the design, the browser and, for a failed build, where in the code it failed, ready to paste into an issue.
- **Printability check:** flags surfaces past 45° (past 55° inside a full-tile shape's hollow, since 1.0.18), parts that start in mid-air, fall over, are too thin or do not fit the printer, and can highlight the overhangs.
- **Variations:** a seed number with a "new variation" button that reshuffles twist, size and tilt within the slider limits; save and load presets as small files; a shareable link that encodes every setting.
- **Clashes:** colliding petals turn red and a list names each pair (e.g. "petal 14 hits petal 21"). Nothing changes automatically. Download still works but warns first. The check intersects the solids and also flags near-misses (gaps under 0.4 mm), so it errs cautious. It covers petal against petal and petal against neighbouring bases.
- **Thin-wall check:** flags any part thinner than the minimum wall thickness (default 1.2 mm). It checks the known dimensions (petal thickness, tip width, walls, plate, and whether the pin socket fits the petal root) rather than measuring the mesh, so it is approximate.
- **Assembly map:** a printable 2D map showing each base number, its position and up direction, and which petal goes on it.
- **Assembly order:** a bolt join order (rows first, then row to row) and a petal insertion order. If the petals overlap in a cycle, so that no insertion order exists, the petals in the cycle are flagged like a clash and nothing changes automatically.

## Outputs

The page exports STLs only, ready to slice, both one by one and laid out on plates for the 250 x 210 mm bed; slicer settings are left to the slicer.

| File | Count | Notes |
| --- | --- | --- |
| `base_##.stl` | one per base | same shape, each with its own number and its neighbours' numbers under the plate; one `base.stl` when numbers are off |
| `base_piece_##.stl` | one per piece, in place of the above | when **Print bases as** is rows or clusters (1.0.10): bases already joined. Rows are runs of up to 4 along a row, split evenly. Clusters tile the grid with flowers of 7 (a base and its ring; a base at (q, r) has key (q + 3r) mod 7, 0 in the middle), a flower cut by the outline split into the parts that touch. Inside a piece each joint is solid wall: no cones, bolt hole or nut pocket, but the 6 x 6 mm wire gap stays. The order sheet lists each piece's bases and counts only the bolts between pieces; the petal map names each base's piece |
| `petal_##.stl` | one per petal piece | unique; multi-petal centre pieces included. When petals repeat (Variation 0), `petal_A.stl`, `petal_b.stl`, … one per type instead, and the order sheet says how many of each to print |
| `plates/petals_##.stl` | one per 6 or 7 petals, fewer when they are large | petals side by side, so thin layers cool while the others print; more per plate saves no more time |
| `plates/bases_##.stl` | as many as needed | every base or base piece (no pins: they are cut from filament since 1.0.7) |
| `petal_group_##.stl` | one per group, besides the above | when **Petals** is Joined: the petals over a base piece as one part, see below |

**Settings panel (1.0.13).** **Model mode** (`basePieces`) and **Combine** (`printAs`) are under Printing. Each section has an **Advanced** part, hidden until **Show advanced settings** is ticked (remembered in the browser): numbers on bases; minimum wall, fit clearance and LED hole; thickness and ruffles along the edge; tilt curve, petals on inner bases, inner rings and the three variation amounts. The Petals section shows only the settings the chosen shape uses, by its names for them (a tile's Reach is its Height); picking a shape in the picker resets the Petals settings to the defaults plus the shape's suggestions. Links, presets and looks set them as they are.

**One solid** (`printAs: 'solid'`, 1.0.13): each base piece (by Model mode, single bases too) and the petals over it are unioned, and any air sealed inside (pin holes under a foot) filled, into `part_##.stl`, printed with the open back on the bed. The plate is then a roof over the LED space, so the order sheet asks for supports from the bed. No pins, glue or insertion order; the sheet lists each part's bases and the bolts between parts, and the map labels each base with its part. Each base's two cleat posts stand on the bed as small rings round their pilot holes, and were knocked loose and gummed up the first layer; since 1.0.19 eight spokes, low ribs 1.5 mm wide and high (at least `minWall` + 0.3, so the thin-wall check passes), run 3 mm out from each post (`postSpokes`), and stay in the part, flush with its back. Each pair of touching parts is checked for sliding in: moved 3, 8, 15 and 25 mm back along the joints between them, the parts must not overlap by more than 0.5 mm³, or the design gets a problem. **Explode** moves petals with their base.

**Combine** (`printAs`, 1.0.10; called Petals and under Base until 1.0.13. Joined does nothing with single bases): **One by one** prints every petal piece on its own. **Joined over each base piece** prints the petals over each base piece as one part, `petal_group_##.stl`: their pieces in place, plus a bridge the full height of the feet (6 mm) across the 0.6 mm gap between each two feet that meet, running 0.5 mm into each, the whole length of the edge, and a 1.6 mm-radius plug, the same height, where three feet meet (1.0.17; until then the bridges stopped 3 mm short of each end, leaving a Y-shaped slot of air 0.6 mm wide where three feet met and a notch where two did, which spoiled the first layer). A group stands on its feet, centred on the middle of its bases, turned a quarter if that fits the bed. A group too big for the bed (240 x 200 mm inside the 5 mm edge, either way round, 210 mm tall) is split: starting from the piece nearest its middle, pieces are added nearest first while the group still fits and touches; the rest form groups of their own the same way. The insertion order is worked out per group, each pushed in as one part; the order sheet lists the groups, their petals and the order, and the map labels each foot with its group. The single petal files stay in the zip for reprints. `plates/petals_##.stl` then holds the groups, as many to a plate as fit. **Explode** moves each group as one, from the middle of its bases; with One by one each petal and its pins move from their own base. A base, and its LED, always moves with its base piece.
| `cleat_panel.stl` | 1 or more | screws to the back of the bases through a slot at each base (since 1.0.5), so it can sit up to 8 mm either side; split into segments when too long for the bed (proposed: 200 mm or less) |
| `cleat_wall.stl` + `cleat_wall.dxf` | 1 or more | print or cut from wood; the STL splits the same way |
| `assembly_map.svg` | 1 | the petal map: print at 100%. A front view of where every petal's foot goes: each hex is a foot on its base, with the petal ID large, an arrow the way the petal grows, the triangle, number and pins under the foot shown dashed where they fall, and its place in the insertion order (1.0.4; before, it showed only base numbers) |
| `assembly_order.txt` | 1 | bolt join order and petal insertion order |
| `preset.json` | 1 | all settings, reloadable |
| `firmware/flower_map.h` | 1 | for the ESP32 firmware in `firmware/`: each LED's base number and x, y in mm, in cable order (1.0.21) |
| `firmware/wiring.svg` | 1 | the cable route, seen from behind, with each LED's place on the string (1.0.21) |
| `all_parts.zip` | 1 | every file above |
| `test_pack.zip` | 1 | separate download; the test pack described under "Risks and de-risking" |

Each STL can also be downloaded on its own from the page.

## Defaults

Every value below is a control on the page; these are the starting values.

| Setting | Default | Range / options |
| --- | --- | --- |
| Outline | Hexagon, 1 ring (test build) | Hexagon by rings; round by diameter |
| Hex size (across flats) | 50 mm | 50–100 mm |
| Base depth | 16 mm | 16–40 mm |
| Petal shape | Agave | 6 shapes |
| Petal reach at rim | 1.6× base width (\~65 mm) | adjustable |
| Petals per base | \~5–8 at centre, 2–3 first ring, 1 beyond; always 1 on the outermost ring | adjustable |
| Hex orientation | Pointy-top (proposed) | fixed in v1 |
| Cone half-angle | 45° (proposed) | fixed in v1 |
| Wall / top plate | 3 mm / 2 mm (proposed) | tuned after the test print |
| Minimum wall | 1.2 mm | adjustable |
| Fit clearance (pin, cones) | 0.15 mm | adjustable |
| Base-to-base bolts | M3 × 8 socket head + nut | fixed in v1 |
| Number height inside a base | 5 mm | fixed in v1 |
| Cleat bevel / stand-off | 45° / 10–12 mm | fixed in v1 |
| Material | White filament | — |
| Reference printer | Prusa i3 MK3.5, 0.4 mm nozzle, 1.75 mm filament | not used by the generator |

## Risks and de-risking

The main unknowns are the press-fit tolerance, petal tips and pins, and getting bolts in once bases are crowded. A short test print and the 7-hex build settle most of them before a full piece.

| Risk | Area | Mitigation |
| --- | --- | --- |
| Pin or cone fit too tight or loose on a given printer | Printing | One fit-clearance setting; a tolerance ladder in the test pack |
| Leaning petals droop at the back | Printing | Petals print standing on their foot; supports on the hidden back when they lean out below 45° |
| Cones stop a base sliding into a pocket between three neighbours | Assembly | 45° cones; join rows first, then row to row |
| Petals overlap in a cycle, so no insertion order exists | Assembly | Detected and flagged like a clash |
| Face and cup too crowded at shallow depths | Design | Lay out at 12 mm and 8 mm before modelling; raise the minimum depth if needed |
| Thin pointed tips curl or snap | Printing | Minimum wall (1.2 mm) enforced; thin-wall check flags them |
| Pins break along layers | Printing | Pins are cut from filament since 1.0.7, so there are no layers |
| Side cones and nut traps print rough in vertical walls | Printing | Nut traps point-up; cone shape chosen to print in a wall; checked in the test pack |
| Small numbers hard to read | Printing | Text sample in the test pack; size adjustable later |
| Multi-petal centre pieces need supports and are fragile | Printing | Kept to the centre bases only |
| Inner bolts hard to reach once neighbours are joined | Assembly | Ball-end key from behind; generator outputs a join order; checked in the test pack |
| Petals block each other's sockets | Assembly | Generator outputs a petal insertion order |
| Panel flexes; errors add up from hex to hex | Assembly | Cones align each joint; two bolts per face at 20 mm+ depth |
| Petal collisions | Design | Highlighted in red, listed by pair |

**Test pack** (generator option, printed first): three bases meeting at a corner, one petal and the centre tile in the shape in use (one of each of thirteen shapes would take a day to print), a tolerance ladder of 1.75 mm filament holes at stepped clearances, and a face-label text sample.

**One-day build:** 7 bases (centre + 1 ring) with \~12 petals, roughly 16 hours of printing at PrusaSlicer's default speeds (estimate), assembled and hung before scaling to 37 or 61 bases.

## Open questions and future work

The earlier open questions now have proposed values, pinned in "Conventions and design values" in the implementation plan below, so the build does not wait on them. None has been printed. The test pack and the 7-hex build check these:

- [ ] Filament pin fit (tolerance ladder, 1.75 mm holes since 1.0.7).
- [ ] Reaching the screws with a ball-end key from behind, at 16 mm and at 20 mm depth.
- [x] Cones printing cleanly and registering (first print, 40 mm bases).
- [ ] Nut traps printing cleanly in a vertical wall, and rows mating along the seam.
- [ ] The 5 mm numbers under the plate being easy to read (4 mm face labels were slightly hard; they moved under the plate in 1.0.3).
- [ ] The LED snapping into its hole and holding, and its cable passing the gaps.
- [ ] The hex foot sitting flush on its base, and the centre cluster looking acceptable.
- [ ] Self-tapping M3 screws holding in the cleat post.

**LED map and firmware (1.0.21):** `site/src/ledRoute.js` puts the bases in cable order, along the rows and back or ring by ring from the outside, whichever has the shorter longest hop. The zip has `firmware/flower_map.h` (each LED's base number and x, y in mm, in that order) and `firmware/wiring.svg` (the route from behind), and the order sheet lists the order. `firmware/` is a PlatformIO project that reads the map; its patterns match `glow.js`, and `tests/firmware.test.js` compares them. The design is in `docs/superpowers/specs/2026-12-20-flower-firmware-design.md`.

**Future (after v1):** an LED map export for WLED or the Lotus firmware; a CNC-cut wood backplate option; larger outlines (37 and 61 bases).

## Implementation plan

"Conventions and design values" is kept up to date. The tasks (Task 1 onward) are the plan the first build followed and are not: later changes, such as the base that fits any way round (1.0.3), are in "Conventions and design values" and the sections above it.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Do the tasks in order. Do not redesign: every dimension and formula you need is in "Conventions and design values". If a test in this plan cannot pass as written, stop and report instead of changing the test.

**Goal:** a static web page that designs the petal wall, shows it in 3D, checks it, and downloads every part as an STL.

**Architecture:** pure geometry modules (no DOM, no three.js) build solids with the Manifold kernel; the same modules run in the browser and under Node, where the tests live. A thin page layer (three.js view, controls, downloads) calls them. No build step: plain ES modules and vendored libraries.

**Tech stack:** JavaScript ES modules, Node 24 (`node --test`), `manifold-3d` 4.0.0 (WASM booleans), `three` 0.187.0 (view, OrbitControls, lil-gui from `three/examples/jsm`), `fflate` 0.8.4 (zip).

**Spec:** this file. The sections above say what to build; this section says how.

### Global constraints

- The repository root is the folder that contains `docs/`. All paths below are relative to it. The site lives in `site/`, tests in `tests/`, helper scripts in `tools/`.
- Files in `site/src/` other than `app.js` must not touch `document` or `window`, and must not import `three`. They receive the Manifold module as their first argument `wasm`.
- All lengths are millimetres. Angles are degrees in parameters and plans, radians inside the maths.
- Every exported solid must report `status() === 'NoError'` and a positive volume.
- Exports are binary STL, plus the SVG, DXF, text and JSON files named in "Outputs".
- The page makes no server calls and loads nothing from a CDN at run time.
- Page styling: no coloured bar down one side of any box, banner, button or list item. Show state with an even border, a tinted background, an icon and words.
- Run tests with `npm test`. Serve the page with `node tools/serve.mjs` (ES modules and WASM do not load from `file://`).
- Commit after every task, from the repository root, staging only the files the task names. The repository has no commits yet. Use this identity, and end the message with the `Co-Authored-By` trailer your session's instructions give for your model:
  `git -c user.name="SWS-Chipkin" -c user.email="sws-dev@chipkin.com" commit -m "<message>"`
- Manifold objects hold WASM memory. Call `.delete()` on intermediates created inside loops.
- These Manifold calls were run against 4.0.0 under Node and behave as this plan assumes: `Manifold.cube(size, center)`, `Manifold.cylinder(height, rLow, rHigh, segments, center)`, `Manifold.union([...])`, `.add`, `.subtract`, `.intersect`, `.translate`, `.rotate`, `.transform`, `.status()` (returns the string `'NoError'`), `.genus()`, `.volume()`, `.boundingBox()` (`{ min, max }`), `.getMesh()` (`numProp`, `vertProperties`, `triVerts`), `.minGap(other, searchLength)`, `new Manifold(new Mesh({ numProp: 3, vertProperties, triVerts }))`, `new CrossSection([[[x, y], ...]])`, `CrossSection.square`, `CrossSection.circle(radius, segments)`, `.add`, `.area()`, `.extrude(height)`. For anything else, read `node_modules/manifold-3d/manifold.d.ts`. Loading the WASM in a browser was not run; Task 1 checks it.

### Conventions and design values

All values are proposed and unprinted. Put the constants in `site/src/constants.js` with these names.

**Axes.** X is right, Y is up the wall, Z points out of the wall toward the viewer. A base's back rim is at z = 0 and the front of its top plate at z = `depth` (D). "Front view" looks along −Z.

**Hex grid.** `A` = hex size across the flats. Pointy-top. Circumradius `R = A / √3`. Corner j is at angle 30° + 60°·j, distance R. Face k (0–5) has its outward normal at angle 60°·k, its centre at distance A/2, and its tangent `t_k` at angle 60°·k + 90°. A position on a face is (u, z): u millimetres along `t_k` from the face centre, z as above.

**Axial coordinates.** Base centre: `x = A·(q + r/2)`, `y = A·(√3/2)·r`. The neighbour through face k is at `(q, r) + DIRS[k]`, with `DIRS = [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]`. `ring = max(|q|, |r|, |q+r|)`.

**Numbering.** Base 1 is (0,0). For ring n = 1, 2, …: start at (0, n) and take n steps in each of these directions in turn: `[1,-1], [0,-1], [-1,0], [-1,1], [0,1], [1,0]`, numbering each cell as you leave it. For a round outline, walk the same rings and skip cells whose centre is farther than `diameter/2` from the origin; stop after the first ring in which every cell is skipped. More than 99 bases is an error.

**Faces.** Face k always meets the neighbour's face (k+3) mod 6. All faces are the same.

**Random numbers.** `mulberry32(seed)`, exactly:

```js
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

**Base constants.**

| Name | Value | Meaning |
| --- | --- | --- |
| `WALL` | 3 | wall thickness |
| `PLATE` | 2 | top plate thickness |
| `BOLT_D` | 3.4 | bolt clearance hole, at u = 0 |
| `BOLT_Z1` | 10.5 | bolt height, above the wire gap; a second bolt at D − 7 when D ≥ 26, leaving at least 1.6 mm between the nut pockets |
| `NUT_AF`, `NUT_DEPTH` | 5.9, 1.5 | hex pocket in the inside of every face, one corner toward +Z |
| `CONE_BASE_D`, `CONE_TIP_D`, `CONE_H` | 5, 2, 1.5 | 45° frustum |
| `CONE_U`, `CONE_Z` | −7, 4 | peg at u = −7, socket at u = +7, on every face |
| `LABEL_H`, `LABEL_R`, `BASE_NUM_Y` | 5, 17, −9.5 | numbers under a base's plate: neighbours LABEL_R out toward their face, its own at (0, −9.5), the up triangle at (0, 9.5) |
| `RECESS` | 0.6 | depth of the recessed marks |
| `NUM_H`, `NUM_X`, `MARK_Y` | 7.2, −16.5, −9.5 | petal number or type letter under its foot, centred at (−16.5, −9.5), when `footMarks` is on. Since 1.0.16 cut in **Bead Medium Open** (Printago, SIL Open Font License 1.1, Reserved Font Name Bead), a font drawn for FDM printing: at a 7.2 mm capital height every stroke is 0.8 mm, two lines of a 0.4 mm nozzle, and the Open cut bridges every counter, so no character leaves a loose island of plastic on the first layer. The joined seven-segment marks before trapped one in A, b, d, o, 0, 6, 8 and 9, and failed to print. Only the characters used are kept, as outlines in `site/src/footGlyphs.js` with the licence in `footGlyphs.OFL.txt`; `tools/bake-foot-glyphs.mjs` rebuilds them from the font file. `tp_foot_marks.stl` in the test pack prints A8, bd, o9 and 60 that way. The numbers inside a base, which print facing up, stay seven-segment |
| `UP_SIZE`, `UP_X` | 4, 16.5 | up mark: triangle 4 mm, under a foot at (16.5, −9.5), point toward +Y |
| `PIN_D`, `PIN_LEN` | 1.75, 9 | pins are 1.75 mm filament cut 9 mm long (5 mm D-section pins until 1.0.7) |
| `POST_SPOKES` | 8 × 1.5 mm wide, 1.5 high (at least `minWall` + 0.3), 3 mm out | (1.0.19) one solid only: spokes on the bed round each cleat post, so it is not knocked loose |
| `PIN_HOLE_EXTRA`, `PIN_MOUTH` | 0.15, 0.8 | (1.0.19) pin holes are this much wider all round than `clearance`, as small holes print undersize; and widen by 0.8 mm at 45° where they open on the bed |
| `PIN_R`, `PIN_SPOTS` | 19.04, corners 0, 2 and 4 at PIN_R (≈ (±16.49, 9.52) and (0, −19.04)) | the three pins of every petal (until 1.0.8 the upper two were at (±16.5, 9.5), 0.02 mm off the corner line); a base has holes at these and their turns by 60° |
| `BOSS_D`, `BOSS_H` | 6, 3 | socket bosses under the plate; each socket goes right through plate and boss |
| `FOOT_T`, `FOOT_GAP` | 6, 0.3 | petal foot thickness, and its set-back on each side |
| `PIN_IN_BASE`, `PIN_IN_PETAL` | 5, 4 | pin engagement |
| `POST_D`, `POST_Y`, `PILOT_D` | 7, 19.05 (`PIN_R`), 2.7 | cleat posts at (0, ±19.05), under the pin holes there, from z = 0 to the plate (21.5, beside the socket, until 1.0.5); the pilot hole runs from the back up into the pin hole (8 mm deep until 1.0.8) |
| `NOTCH_W`, `NOTCH_H` | 6, 6 | wire gap in the back rim of every face, at u = 0 |
| `LED_*` | see `constants.js` | the LED: box 22 × 20 × 10, neck 11, tabs 12 (2.5–6.5 above the box), lens 8, top 13 above the box. Ears and tab heights were read off photos |
| `LED_WELL_D`, `LED_CLEAR` | 13.5, 1.5 | hole through the foot, at its back (it widens by 1 mm per mm up in leaf petals); air kept between lens and petals |
| `ROOT_T` | 7 | greatest petal thickness where it leaves the foot |
| `CLEAT_T`, `CLEAT_Y`, `CLEAT_MAX_LEN` | 11, 19.05, 200 | cleat thickness (the stand-off), screw line above the row centre, longest segment |

**Base recipe**, in base-local coordinates (origin at the base centre):

1. Hex prism, across flats A, z 0 to D.
2. Subtract the cavity: hex prism across flats A − 2·WALL, z 0 to D − PLATE.
3. In each of the six corners (PIN_SPOTS and their turns by 60°): add a boss, a cylinder BOSS_D, z D − PLATE − BOSS_H to D − PLATE. In the top and bottom corners also add a post, a cylinder POST_D, z 0 to D − PLATE, and, where the boss is wider than the post, a 45° cone from the boss's underside narrowing to the post (since 1.0.7 the 6 mm boss is narrower than the post, so there is none).
4. Subtract the six pin holes: round, PIN_D + 2·(`clearance` + PIN_HOLE_EXTRA) wide, widening by PIN_MOUTH at 45° into the front face, which lies on the bed. In the four side corners, z D − PLATE − BOSS_H to D. Over a post, z D − PIN_IN_BASE − 0.5 to D, then on into the pilot hole PILOT_D, which runs to z = 0 (where a pin hole is wider than the pilot, a 45° cone narrows it into the pilot). Subtract the LED hole: `ledHole` wide at the centre, through the plate.
5. On every face: subtract a BOLT_D hole along the normal, through the wall, at each bolt height, and the nut pocket, NUT_DEPTH deep from the inside wall surface, around it. Subtract the cone socket (the frustum grown by `clearance` in radius and in height) from the outside at u = +7, and add the cone frustum on the outside at u = −7.
6. Numbers (numbers on), LABEL_H tall, recessed RECESS into the plate underside, mirrored in X so they read from behind: the base number at (0, BASE_NUM_Y), top toward +Y; for each face with a neighbour, that neighbour's number LABEL_R from the centre along the face normal, top toward the face.
7. Up mark (numbers on): triangle recessed RECESS into the plate underside at (0, −BASE_NUM_Y).
8. Wire gaps on all six faces: a box NOTCH_W wide centred at u = 0, right through the wall, z 0 to NOTCH_H.

Print orientation: rotate 180° about X, then lift by D, so the plate is on the bed.

**Digits.** Seven-segment, built from rectangles. For height h: cell width w = 0.6h, stroke s = 0.2h, gap between digits 0.2h. Horizontal segments are w × s at y = 0, (h − s)/2 and h − s. Vertical segments are s wide at x = 0 and x = w − s, covering the lower half (0 to h/2) or the upper half (h/2 to h). Segments: a top, b upper right, c lower right, d bottom, e lower left, f upper left, g middle. Table: 0 = abcdef, 1 = bc, 2 = abdeg, 3 = abcdg, 4 = bcfg, 5 = acdfg, 6 = acdefg, 7 = abc, 8 = all, 9 = abcdfg. The whole string is centred on the origin.

**Parameters** (`site/src/params.js`):

| Key | Default | Range or choices |
| --- | --- | --- |
| `outline` | `'hex'` | `hex`, `round`, `rectangle` |
| `rings` | 1 | 1–5, integer |
| `diameter` | 150 | 80–480 |
| `panelWidth`, `panelHeight` | 300, 200 | 100–440 |
| `hexSize` | 50 | fixed at 50 since Dec 14, 2026, so every base is the same and any petal of any shape fits any base |
| `depth` | 16 | 16–40 |
| `shape` | `'agave'` | `agave`, `echeveria`, `quill`, `teardrop`, `faceted`, `pinecone`, `lotus`, `shell`, `flame`, `horn`, `sprout`, `tentacle`, `crystal` |
| `reach` | 1.6 | 0.8–2.5 |
| `widthRatio` | 0.6 | 0.2–0.8 |
| `tipSharpness` | 0.6 | 0–1 |
| `ridgeCup` | 0.35 | 0–1 |
| `tipCurl` | 0 | −1–1 |
| `thickness` | 2.5 | 1.2–6 |
| `sideBend` | 0 | −1–1; leaves: the section moves sideways by `sideBend · 0.25 · L · t²` (1.0.13) |
| `ruffle` | 0 | 0–1; leaves: the edges rise and fall by `ruffle · 0.12 · halfWidth · sin(2π · ruffleWaves · t) · smoothstep(0.15, 0.4, t) · u²` (1.0.13) |
| `ruffleWaves` | 4 | 2–8, integer (1.0.13) |
| `sway` | 0 | 0–1; full tiles: adds `0.08 · sway` to the shape's own sideways wave (1.0.13) |
| `hollow` | 0 | 0–4, integer; rings left empty in the middle. An error if nothing is left. The cleat gets separate strips either side of the gap (1.0.13) |
| `turn` | 0 | −180–180; every petal turned this far, in degrees (1.0.13) |
| `rimSize` | 1 | 0.5–1.3; petal size at the rim: length uses `lerp(blendSize, rimSize, b)` (1.0.13) |
| `tiltCurve` | 1 | 0.4–2.5; tilt uses `b ^ tiltCurve` in place of b (1.0.13) |
| `varyLength`, `varyTilt`, `varyTurn` | 1 | 0–2; multiply Variation's length (0.16, and 0.1 for a cluster), tilt (8, and 4) and turn (16) terms (1.0.13) |
| `blendSize` | 0.8 | 0.3–1 |
| `tiltCentre` | 65 | 35–75 |
| `tiltRim` | 50 | 35–75 |
| `lean` | `'out'` | `out`, `in`, `sweep` |
| `twist` | 0 | −90–90 |
| `ringCount` | 2 | 1–3, integer |
| `extraReach` | 1 | 0–3, integer |
| `minWall` | 1.2 | 0.8–3 |
| `clearance` | 0.15 | 0–0.4 |
| `ledHole` | 12.2 | 10.5–13 |
| `numbers` | `true` | boolean |
| `footMarks` | `false` | boolean; **Marks under petal feet** (Base › Advanced, 1.0.14): the petal number and up triangle, or the type letter, cut under each foot. Off by default since 1.0.14 because the letters often failed to print; links and presets from before 1.0.14 that leave it out mean on. With it off the map leaves out the dashed marks and the order sheet says to keep each petal (or each type's prints) with its file until it goes in |
| `basePieces` | `'single'` | `single`, `rows`, `clusters` (1.0.10) |
| `printAs` | `'parts'` | `parts`, `joined`, `solid`: petals one by one, joined over each base piece (1.0.10), or each base piece and its petals as one solid (1.0.13) |
| `variation` | 0 | 0–1; scales the seed's per-petal changes (1.0.9). 1 until 1.0.10, and for older links and presets that leave it out |
| `seed` | 1 | 0–999999, integer. Not in the panel since 1.0.13: links and presets keep it, and New variation changes it |

**Petal body**, in petal-local coordinates: x from the root (0) to the tip (L), y across, z toward the viewer. The body carries on to x = −`sink`, to be buried in the foot. With t = max(0, x/L):

- Stations run evenly from −sink to L. Across each station, points with `u` evenly from −1 to 1 and `y = u·hw`. Grid: 32 × 9; `agave` 40 × 21; `faceted` 8 × 3.
- Half-width `hw = (W/2)·outline(t)`, at least `rootHalf·(1 − smoothstep(0.2, 0.8, t))` and at least 0.6.
  - `agave` is a spade. Up to its shoulders at t = 0.58: `lerp(root, 1, sin(π/2·t/0.58)^1.3)`, where `root` is rootHalf as a share of W/2. Beyond them, an S-curve into the point: `((1 + cos(π·(t − 0.58)/0.42))/2)^(0.5 + 0.6·tipSharpness)`.
  - `pinecone`: `1 − |2t − 1|^1.5`. The others: `sin(π·t^0.7)^(0.5 + tipSharpness)`.
- `k = smoothstep(0, 0.35, t)`, except that the section of `agave` uses `smoothstep(−0.1, 0.2, t)`, so its channel runs down to the foot.
- Thickness `T = max(minWall, lerp(rootT, thickness, smoothstep(0, 0.35, t))·(1 − 0.6·t³))`.
- Fillet at the foot: `2.5·max(0, 1 − x/9)²` is added to the half-width and to both faces (not `faceted`).
- Curl: `tipCurl·0.25·L·max(0, (t − 0.5)/0.5)²`, added to both faces.
- Back and front faces, with `d = ridgeCup`. The front is at least minWall in front of the back:

| Shape | Back | Front |
| --- | --- | --- |
| `teardrop` | 0 | `T·lerp(1, 0.35 + 0.65·(1 − u²), k)` |
| `echeveria` | 0 | `T·lerp(1, 1 − 0.5·d·(1 − u²), k)` |
| `pinecone` | 0 | `T·lerp(1, 2·(1 − 0.6·abs(u)), k)` |
| `faceted` | 0 | `T·lerp(1, 0.4 + 0.6·(1 − abs(u)), k)` |
| `quill` | `h = crest − rise·(1 − u²)`, `rise = k·1.2·d·hw` | `h + T` |
| `agave` | `f = crest − rise·(1 − abs(u))`, `rise = k·d·hw`: a channel folded down the middle | `f + T + rim` |

- `crest` is the largest `rise` so far along the petal. The sides never fall back, so the channel floor runs up into the tip and the back never leans out more than the petal itself.
- The raised rim of `agave` is `k·0.5·T·smoothstep(0.7, 0.85, abs(u) + 0.85·smoothstep(0.68, 0.84, t))`, so it closes across the petal before the tip.

**Petal pose.** `b = |p| / maxDist` (1 if there is only one base), where p is the base centre and maxDist the largest |p|. Draw three numbers `r1, r2, r3` per base from `mulberry32(seed)`, in base-number order, whether or not they are used. `θ = atan2(y, x)` in degrees (0 for the centre base).

- `length = reach·A·lerp(blendSize, 1, b)·(1 + 0.16·(r1 − 0.5))`, times 0.6 for `pinecone`. `width = widthRatio·length`.
- `tilt = clamp(lerp(tiltCentre, tiltRim, b) + 8·(r2 − 0.5), 35, 75)`.
- `yaw = θ + twist + 16·(r3 − 0.5)`.
- Since 1.0.9 each `(r − 0.5)` above, and the centre cluster's own, is multiplied by `variation`; at 1 the plan is the same as before.
- At the foot: `rootT = min(ROOT_T, 0.16·A, 0.2·length)`, `rootHalf = min(0.3·width, 0.22·A)` (`0.3·A` for a `front` petal), `sink = (rootT·cos(tilt) + 4)/sin(tilt)`.
- The body is centred on its root thickness, tilted up by `tilt`, moved out by `offset` (below) and up by FOOT_T, turned by `yaw`, then cut off 0.5 below the top of the foot.

**Petal piece.** In its print position, standing at the origin with its foot on z = 0:

- Union of the petals, with everything lower than FOOT_T + 1 trimmed to this foot's hexagon, so a shallow petal cannot hit the neighbouring feet. Behind the LED, a petal is also cut flush with the hexagon all the way up, so petals can go in one after another.
- Plus the foot: a hex prism, `A − 2·FOOT_GAP` across flats and FOOT_T tall.
- Minus the LED's room: a LED_WELL_D hole through the foot that closes to a cone above it, and LED_CLEAR of air round the lens.
- (1.0.6) Minus, from the foot only, a cone from LED_WELL_D at z = 0 widening 1 mm per mm up to the top of the foot, less the footprint of the petals where they sit in the foot.
- Minus the three pin holes: the pin section grown by `clearance` + PIN_HOLE_EXTRA, from below up to z = PIN_IN_PETAL + 0.3, widening by PIN_MOUTH at 45° into the underside of the foot, which lies on the bed.
- Pin holes (1.0.19): until 1.0.18 they were PIN_D + 2·`clearance` (2.05 mm at the default) and ran straight out onto the bed. They printed too tight to take a pin without force, and their tiny first-layer loops were knocked loose and gummed up the first layer. Now they are 2.35 mm, and 3.75 mm across on the first layer. The test pack's ladder holes get the same extra and mouth, so the hole that fits still names the setting.
- Minus the base's number and up mark, sunk RECESS into the underside, so a foot matches its base. Petals are numbered whether or not base numbers are on.
- In the panel it moves to (p.x, p.y, D).

**Petals per base.** Centre base: always 6. A base with `1 ≤ ring ≤ extraReach` and `ring < maxRing`: `ringCount`. Every other base: 1. With `half = rootT/(2·sin(tilt))`:

- A main petal stands behind the LED and leans over it: `offset = −max(7.5, (5.5 + cos(tilt))/sin(tilt)) − half`. A `front` petal stands past it: `offset = 7.5 + half`.
- Centre base: six `front` petals with `yaw = 60°·i`, so one leans out over each edge. `length = 0.7·reach·A·blendSize` ±5% (times 0.6 for `pinecone`), `tilt = tiltCentre` ±2°, and `width` is capped at `1.1·(0.2·A + 0.55·length·cos(tilt))` so neighbours do not fuse above the root.
- Other bases: the main petal comes first; the rest are `front` petals turned 25° (one extra) or ±40° (two), scaled by `0.85 − 0.15·i`.

**Pins.** The pin section at each of PIN_SPOTS, extruded over z = D − PIN_IN_BASE to D + PIN_IN_PETAL, drawn and used in the fit checks. They are cut from filament, so no pin file is exported (1.0.7).

**Full-tile shapes** (`site/src/hornShape.js`). One per tile, standing in the middle of the foot, as a stack of closed rings of 48 points from 0.5 mm inside the foot to the tip. Height `max(28, length·sin(tilt))`, lean `length·cos(tilt)`.

- At the foot a ring is the foot's hexagon; over the first 35% of the height it blends into the shape's own section, never outside the hexagon. The section is turned to the yaw, except `crystal`, which keeps the hexagon's sides.
- The middle line starts upright, leans, and bends up toward the tip (`tipCurl` plus 0.45 for `horn`, 0.35 for `sprout`) or droops. No ring leans out more than 0.93 mm per mm up past the one below, so the outside always prints without supports. `tentacle` also waves sideways.
- The hollow keeps at least `max(minWall + 0.1, 0.7·thickness)` from the outside (see below for how it is measured since 1.0.18), and no ring of it starts further out than the ring above can reach at 1.33 mm per mm (53°), so its roof prints too. It ends in a point. Since 1.0.18 the inside of the wall may lean that far, past the outside's 0.93 mm per mm: it is hidden and held up by the wall it belongs to. Kept to 0.93 like the outside, the inside stepped in slowly wherever the body leaned or closed in fast, and the wall grew into a thick wedge the slicer filled with infill (15–29 cm³ left after two perimeters a side on a leaning petal at the defaults; 1–7 cm³ now). The wall is also measured level across, as a slicer sees it: `max(minWall + 0.1, 0.7·thickness)` wide at each ring's height, and at least `minWall + 0.25` through, square to the surface, so a leaning wall no longer slices up to 3 mm wide. The hollow also keeps to the middle of the outside: until 1.0.18 it could move only 0.6 mm per mm up, so on a leaning petal it ran into the wall and stopped halfway up, and the top half printed solid. The LED's room is cut with a 45° point on top instead of a dome.
- Width (`widthRatio`) sets how far up the body stays full; tip sharpness sets the tip; ridge or cup sets the ridges of `horn` and `tentacle`.
- The LED's hole through the foot opens into a cone 1 mm above the back of the foot, 1.5 mm wider for every 1 mm up (an upward-facing slope that needs no supports), so the light spreads into the whole chamber rather than up a straight tube. The cone stays inside the hollow's footprint and clear of the pins (Dec 14, 2026, version 1.0.2).
- Pose: the same as leaves, with half the random variation, tilt 45–88°, and the centre tile upright (88°) unless sweeping. Leaning in (not shells), a tile's lean is held to 0.4 of its distance from the middle (0.25 for `crystal`, 0.15 for `lotus`), so the tips close up evenly without meeting.

**LED.** `site/src/led.js` models it as a body and a lens. It is drawn in the 3D view, added to every base in the clash check, and never exported.

**Version.** `site/src/version.js` holds the generator's version, the same as `package.json`. Every change asked for raises the last number. Links start with `v=` and the version that made them; a link from another version opens with a note saying so. It is shown on the page and in the About box (a dialog on the same page, with links to the source and to abluestar.com), and written into `preset.json` and `assembly_order.txt`.

**Shape picker.** The Shape control opens a grid of pictures, one tile in each shape, drawn once from the drafts the first time it opens.

**Hide LEDs** hides the LED models in the 3D view, so the bases and the inside of the petals can be seen; the light stays on. **Turn lights off** switches the light off and leaves the LEDs in view. While the page is building, a note with a spinner shows the progress at the top left of the 3D view.

**LED light (preview only).** A Filament choice sets how far light soaks through: 1.1 mm for white, 4.5 mm for translucent or natural filament, which is what full-tile shapes are made for. `site/src/glow.js` follows a straight line from each point of a petal to each of the 8 nearest LEDs within 2·A and adds up the plastic in the way; `exp(−thickness/1.1 mm)` of the light gets through. `site/src/lightView.js` does this in the background after Apply and shades the petals with it, plus an even fill for light bouncing between petals. Drafts are lit without shadows, and the wall is not lit. The Shadows switch turns all shadows off. Brightness is chosen to look right, not measured. Light settings are not part of the design.

**Checks.**

- *Clash:* for each pair of pieces whose base centres are closer than the sum of their longest member lengths, an `intersect` volume above 0.01 mm³ is a clash; otherwise `minGap(other, 0.4) < 0.4` is a near miss. Both are listed and shown red.
- *Petal against base:* each piece against the hex prism (across flats A, z 0 to D) of every base closer than the piece's longest member length; an `intersect` volume above 0.01 is a hit.
- *Insertion order:* piece X is **over** piece Y if a ray straight down (−Z) from any of up to 150 evenly spaced vertices of X hits a triangle of Y. If X is over Y, Y goes in first. If each is over the other, both are stuck. Sort the rest with Kahn's algorithm; when several pieces are free, take the highest ring first, then the lowest number. Pieces left when none is free are stuck too.
- *Join order:* group bases by r, highest r first, each row sorted by q. First one line per row listing its joints left to right; then one line per pair of adjacent rows listing the joints across the seam, ordered by the upper base's q, then the lower base's q; then `Fit the cleat`.
- *Thin walls:* report a line when `thickness < minWall`; when `WALL − NUT_DEPTH`, `WALL − CONE_H − clearance` or `PLATE − RECESS` is below `minWall`.

- *Printability:* `checkPrint(solid, minWall)` in `printcheck.js` looks at every part standing on the bed as exported. The limits are `BED` (250 × 210 × 210 mm, Prusa MK3.5) and `MAX_OVERHANG` (45° from upright).
  - Overhang: touching triangles leaning more than 46° off upright form a patch. Patches under 20 mm² are ignored, and so are flat roofs up to 10 mm wide that have walls under most of their rim, because a printer can bridge them.
  - In parts with full-tile petals (`checkPrint(solid, minWall, { hollow: true })`, 1.0.18; not bases or cleats) a patch that looks level across at the far wall is the inside of the hollow, and only its triangles past `MAX_INSIDE_OVERHANG` (55°, plus 1° tolerance) count, again by the 20 mm² rule.
  - Mid-air start: a lowest point above the bed with no material within 1.5 mm below it.
  - Falls over: the centre of weight is less than 1 mm inside the area touching the bed.
  - Thin: 400 samples spread evenly over the surface, measured straight through to the far side. The thinnest 1% is ignored, because every sharp edge runs out to nothing.
  - Overhangs and mid-air starts are advice ("needs supports"). The rest count as problems.

**Draft and Apply.** Moving a control only redraws a draft: the petal meshes and plain hex blocks, with nothing cut or checked (about 0.1 s for 91 bases). **Apply** builds the real solids, runs the checks and allows downloads (about 6 s for 91 bases). Opening the page or a link builds once by itself.

**Explode.** Bases move apart by 0.8 of their distance from the centre. In hex widths, petals move 1.6 forward, pins 0.8 forward, the panel cleat 0.8 back, and the wall and its cleat 1.6 back.

**Cleat.** Uses row r = 0, which has n bases. Length `Lc = n·A − 10`, centred on the row.

- Panel strip section in (y, z), with y measured from the row centre and z = 0 the back of the bases: `(25, 0), (25, −11), (0, −11), (11, 0)`. Screw holes at each base's x and y = 16.5: BOLT_D through, with a 6.2 counterbore from z = −11 to z = −4. (Since 1.0.5 these are slots along the strip, 16 mm of travel, at y = CLEAT_Y.)
- Wall strip section: `(−20, −11), (−0.5, −11), (10.5, 0), (−20, 0)`. Holes 4.5 through at y = −10: one 15 mm from each end of each segment, plus evenly spaced extras so no gap exceeds 100 mm. Each hole is counterbored from the front, 10 mm wide and 5 mm deep, because the front face lies flat against the bases and a proud screw head would stop the panel hanging.
- If `Lc > CLEAT_MAX_LEN`, cut both strips into `ceil(n / floor(200 / A))` segments holding as equal a number of bases as possible (larger group first), cutting on base boundaries with a 0.5 mm gap. One segment is named `cleat_panel.stl`; several are `cleat_panel_1.stl`, `cleat_panel_2.stl`; likewise for the wall strip.
- `cleat_wall.dxf`: DXF R12 text. Per wall segment, four `LINE` entities for its outline (segment length × 30.5, y from −20 to 10.5) and one `CIRCLE` per hole; then `TEXT` entities giving the bevel, the stock thickness and the counterbore.

**Preset and link.** `preset.json` is `{ "version": 1, "params": { ... } }`. The link is the page URL plus `#key=value&…` holding only values that differ from the defaults. Reading either one drops unknown keys, replaces unparseable values with the default, clamps numbers to their range and rounds integers.

### File map

| File | Responsibility |
| --- | --- |
| `package.json`, `tools/vendor.mjs`, `tools/serve.mjs` | dependencies, copying libraries into `site/vendor/`, local static server |
| `site/index.html`, `site/style.css` | page shell, import map, layout |
| `site/src/constants.js`, `params.js`, `rng.js` | design values, parameter table, link and preset coding, `mulberry32` |
| `site/src/kernel.js` | loading Manifold, mesh read-out, solid checks |
| `site/src/hexgrid.js` | layout, numbering, neighbours, rows |
| `site/src/digits.js` | seven-segment outlines |
| `site/src/base.js` | base solid, base envelope |
| `site/src/shapes/<id>.js` | one file per petal shape (1.0.13): its outline and section or profile, and how the Petals settings apply to it (labels, which it uses, suggested values) |
| `site/src/shapes/index.js` | the list of shapes, in picker order; `shapeOf`, `isHorn`, `closeIn`, `sizeScale`, `petalControls`, `suggestedFor` |
| `site/src/petalShape.js` | the engine for leaf shapes: one grid mesh per petal |
| `site/src/hornShape.js` | the engine for full-tile shapes: outside and hollow as stacks of rings |
| `site/src/looks.js` | whole designs to start from |
| `site/src/pose.js` | per-base petal plan (no solids) |
| `site/src/pin.js` | pin section, pin cutter, pin |
| `site/src/petal.js` | petal pieces and clusters |
| `site/src/checks.js` | clashes, insertion order, join order, thin walls |
| `site/src/cleat.js` | cleat strips and DXF |
| `site/src/exporters.js` | STL, SVG map, order sheet, file bundle, zip, test pack |
| `site/src/plates.js` | laying parts out on the printer's bed |
| `site/src/rays.js` | box tree over triangles, for quick line and "what is below" questions |
| `site/src/tasks.js`, `worker.js`, `pool.js` | the slow work cut into jobs, the background worker that does them, and the queue that hands them out |
| `site/src/app.js` | 3D view, controls, downloads |
| `tests/*.test.js` | one test file per module |

### Review focus

These are the inputs most likely to break the page that the feature tests would not otherwise cover. Each has a test in the task named.

1. Sliders at their extremes (steepest tilt, thinnest petal, deepest base, every shape) produce a broken solid. Expected: every part is still a valid solid. Tasks 6, 7 and 13.
2. A shared link with missing, unknown, non-numeric or out-of-range values. Expected: the page loads with defaults or clamped values. Task 2.
3. A round outline so small it holds one base, or so large it passes 99 bases. Expected: one base works, with no labels and a one-base cleat; over 99 shows a message and builds nothing. Tasks 3, 9 and 10.
4. Numbers switched off. Expected: one `base.stl`, and the zip still holds everything else. Task 10.
5. Petals that interlock so that no insertion order exists. Expected: they are listed as stuck and nothing throws. Task 8.

---

> **Built, then changed on Dec 14, 2026.** The tasks below are the record of the first build. Petals then moved from pins of several lengths (`lift`, `pin_L##.stl`, the collar, the hub and the root block) to a hex foot, and after the first test print the bases grew to 50 × 16 mm to hold an LED each, with two smaller pins per petal, wire gaps on every face and a six-petal centre. Where a task differs from "Conventions and design values" above on petals, pins or defaults, the values above are right.

### Task 1: Scaffold, vendored libraries and kernel

**Files:** create `package.json`, `.gitignore`, `tools/vendor.mjs`, `tools/serve.mjs`, `site/index.html`, `site/src/kernel.js`, `tests/kernel.test.js`.

**Interfaces — produces:**
- `loadKernel(wasmUrl?: string) → Promise<wasm>`: imports the default export of `manifold-3d`, calls it (passing `{ locateFile: () => wasmUrl }` when `wasmUrl` is given), calls `wasm.setup()`, then caches and returns the module.
- `toTriangles(solid) → { positions: Float32Array, indices: Uint32Array }`: from `getMesh()`, the first three properties of each vertex.
- `checkSolid(solid) → { ok, status, genus, volume, min, max }`; `min` and `max` are plain arrays of three numbers; `ok` is `status === 'NoError' && volume > 0`.

- [ ] **Step 1:** Write `package.json` with `"type": "module"`, `"private": true`, scripts `"test": "node --test \"tests/*.test.js\""`, `"vendor": "node tools/vendor.mjs"`, `"serve": "node tools/serve.mjs"`, and dependencies pinned exactly: `manifold-3d` 4.0.0, `three` 0.187.0, `fflate` 0.8.4. Write `.gitignore` containing `node_modules/`. Run `npm install`.
- [ ] **Step 2:** Write the failing test `tests/kernel.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, toTriangles, checkSolid } from '../site/src/kernel.js';

test('cube minus cylinder is a valid solid with one hole', async () => {
  const wasm = await loadKernel();
  const { Manifold } = wasm;
  const s = Manifold.cube([10, 10, 10], true).subtract(Manifold.cylinder(20, 2, 2, 32, true));
  const c = checkSolid(s);
  assert.equal(c.ok, true);
  assert.equal(c.genus, 1);
  assert.ok(Math.abs(c.volume - 875.14) < 0.5);
  assert.deepEqual(c.min, [-5, -5, -5]);
  const t = toTriangles(s);
  assert.equal(t.positions.length % 3, 0);
  assert.equal(t.indices.length % 3, 0);
});
```

- [ ] **Step 3:** Run `node --test tests/kernel.test.js`. Expected: fails, module not found.
- [ ] **Step 4:** Implement `site/src/kernel.js` to the interfaces above. Run the test. Expected: pass.
- [ ] **Step 5:** Write `tools/vendor.mjs`. It copies into `site/vendor/`: `three/build/three.module.js`, `three/build/three.core.js`, `three/examples/jsm/controls/OrbitControls.js`, `three/examples/jsm/libs/lil-gui.module.min.js`, `manifold-3d/manifold.js`, `manifold-3d/manifold.wasm`, and `fflate/esm/browser.js` saved as `fflate.js`. Run `npm run vendor`. `site/vendor/` is committed.
- [ ] **Step 6:** Write `tools/serve.mjs`: a static file server for `site/` on port 8080 using `node:http`, with content types for `.html`, `.js`, `.css`, `.wasm` (`application/wasm`), `.svg` and `.json`.
- [ ] **Step 7:** Write `site/index.html` with an import map (`three` → `./vendor/three.module.js`, `three/addons/controls/OrbitControls.js` → `./vendor/OrbitControls.js`, `lil-gui` → `./vendor/lil-gui.module.min.js`, `manifold-3d` → `./vendor/manifold.js`, `fflate` → `./vendor/fflate.js`) and a module script that calls `loadKernel(new URL('./vendor/manifold.wasm', location.href).href)`, builds the cube-minus-cylinder solid and writes `kernel ok, volume 875.1` into the page. Run `npm run serve` and open `http://localhost:8080`. Expected: that text appears and the browser console shows no errors. If the WASM does not load, read how `manifold.js` finds its `.wasm` file and adjust `loadKernel` only.
- [ ] **Step 8:** Commit `chore: scaffold site, vendored libraries and kernel`.

### Task 2: Parameters, link coding and random numbers

**Files:** create `site/src/constants.js`, `site/src/params.js`, `site/src/rng.js`, `tests/params.test.js`.

**Interfaces — produces:**
- `constants.js`: every name in the base constants table, as a named export.
- `PARAM_DEFS`: array of `{ key, type: 'number'|'int'|'bool'|'choice', def, min?, max?, choices? }` in the table's order. `defaults() → params`.
- `sanitize(obj) → params`.
- `encodeHash(params) → string` (starts with `#`, only non-default values, `#` alone when there are none) and `decodeHash(str) → params`.
- `toPreset(params) → string` and `fromPreset(str) → params` (defaults when the text is not valid JSON).
- `mulberry32(seed) → () => number`.

- [ ] **Step 1:** Write the failing test:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, encodeHash, decodeHash, toPreset, fromPreset } from '../site/src/params.js';
import { mulberry32 } from '../site/src/rng.js';

test('defaults', () => {
  const p = defaults();
  assert.equal(p.hexSize, 40); assert.equal(p.depth, 12); assert.equal(p.shape, 'agave');
  assert.equal(p.reach, 1.6); assert.equal(p.minWall, 1.2); assert.equal(p.clearance, 0.15);
});
test('hash round trip keeps only changes', () => {
  assert.equal(encodeHash(defaults()), '#');
  const p = { ...defaults(), rings: 3, shape: 'quill', numbers: false };
  assert.deepEqual(decodeHash(encodeHash(p)), p);
});
test('bad link values fall back or clamp', () => {
  const p = decodeHash('#rings=abc&depth=-5&zzz=1&shape=rose&seed=7.6&reach=99');
  assert.equal(p.rings, 1); assert.equal(p.depth, 12); assert.equal(p.shape, 'agave');
  assert.equal(p.seed, 8); assert.equal(p.reach, 2.5); assert.equal('zzz' in p, false);
});
test('preset round trip and bad preset', () => {
  const p = { ...defaults(), twist: -40 };
  assert.deepEqual(fromPreset(toPreset(p)), p);
  assert.deepEqual(fromPreset('not json'), defaults());
});
test('mulberry32 is repeatable', () => {
  const a = mulberry32(1), b = mulberry32(1), c = mulberry32(2);
  const x = a(); assert.equal(x, b()); assert.notEqual(x, c()); assert.ok(x >= 0 && x < 1);
});
```

- [ ] **Step 2:** Run it. Expected: fails, modules not found.
- [ ] **Step 3:** Implement the three files. Run `npm test`. Expected: all pass.
- [ ] **Step 4:** Commit `feat: parameters, link and preset coding, seeded random numbers`.

### Task 3: Hex layout

**Files:** create `site/src/hexgrid.js`, `tests/hexgrid.test.js`.

**Interfaces — produces:**
- `layout(params) → { bases: Base[], maxRing, error }`, where `Base = { n, q, r, x, y, ring, neighbours }` and `neighbours[k]` is the number of the base through face k, or `null`. `error` is `null`, or with more than 99 bases `'Too many bases (max 99)'` and `bases` is `[]`.
- `faceIsPeg(k) → boolean`. `rows(bases) → Base[][]`, highest r first, each row sorted by q.

- [ ] **Step 1:** Write the failing test:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../site/src/params.js';
import { layout, faceIsPeg, rows } from '../site/src/hexgrid.js';
const near = (a, b) => Math.abs(a - b) < 1e-3;

test('one ring: positions, numbers, neighbours', () => {
  const { bases, maxRing, error } = layout(defaults());
  assert.equal(error, null); assert.equal(bases.length, 7); assert.equal(maxRing, 1);
  const want = [[0,0],[20,34.641],[40,0],[20,-34.641],[-20,-34.641],[-40,0],[-20,34.641]];
  want.forEach((w, i) => assert.ok(near(bases[i].x, w[0]) && near(bases[i].y, w[1]), `base ${i + 1}`));
  assert.deepEqual(bases[0].neighbours, [3, 2, 7, 6, 5, 4]);
  assert.deepEqual(bases[1].neighbours, [null, null, null, 7, 1, 3]);
});
test('ring counts', () => {
  for (const [rings, n] of [[2, 19], [3, 37], [4, 61], [5, 91]])
    assert.equal(layout({ ...defaults(), rings }).bases.length, n);
});
test('round outline', () => {
  assert.equal(layout({ ...defaults(), outline: 'round', diameter: 150 }).bases.length, 13);
  const one = layout({ ...defaults(), outline: 'round', diameter: 80, hexSize: 100 });
  assert.equal(one.bases.length, 1);
  assert.deepEqual(one.bases[0].neighbours, [null, null, null, null, null, null]);
  const big = layout({ ...defaults(), outline: 'round', diameter: 480 });
  assert.equal(big.bases.length, 0); assert.equal(big.error, 'Too many bases (max 99)');
});
test('faces and rows', () => {
  assert.deepEqual([0,1,2,3,4,5].map(faceIsPeg), [true,false,true,false,true,false]);
  assert.deepEqual(rows(layout(defaults()).bases).map(r => r.map(b => b.n)), [[7, 2], [6, 1, 3], [5, 4]]);
});
```

- [ ] **Step 2:** Run it. Expected: fails.
- [ ] **Step 3:** Implement from "Hex grid", "Axial coordinates" and "Numbering".
- [ ] **Step 4:** Run it. Expected: pass.
- [ ] **Step 5:** Commit `feat: hex layout, numbering and neighbour map`.

### Task 4: Digits

**Files:** create `site/src/digits.js`, `tests/digits.test.js`.

**Interfaces — produces:** `digitsSection(wasm, text, height, mirror = false) → CrossSection`, centred on the origin; `mirror` flips it in X.

- [ ] **Step 1:** Write the failing test, all at height 4 with tolerance 0.01:
  - `digitsSection(wasm, '8', 4).area()` is 8.32.
  - `digitsSection(wasm, '1', 4).area()` is 3.2.
  - `digitsSection(wasm, '28', 4).bounds()` is 5.6 wide and 4 tall, centred on (0, 0).
  - `'7'` plain and `'7'` mirrored have equal areas; intersecting the plain `'7'` with a `CrossSection.square` covering only x > 0 gives a larger area than doing the same with the mirrored one.
- [ ] **Step 2:** Run it. Expected: fails.
- [ ] **Step 3:** Implement from "Digits".
- [ ] **Step 4:** Run it. Expected: pass.
- [ ] **Step 5:** Commit `feat: seven-segment digit outlines`.

### Task 5: Base solid

**Files:** create `site/src/base.js`, `tests/base.test.js`.

**Interfaces — consumes:** `digitsSection`, constants, `faceIsPeg`. **Produces:**
- `buildBase(wasm, params, base) → Manifold` in base-local coordinates. `base === null`, or `params.numbers === false`, gives the plain base with no number and no face labels.
- `baseToPrint(solid, depth) → Manifold`.
- `baseEnvelope(wasm, params) → Manifold`: the plain hex prism, z 0 to D.

- [ ] **Step 1:** Write the failing tests:

```js
test('default base 1', async () => {
  const wasm = await loadKernel(); const p = defaults();
  const c = checkSolid(buildBase(wasm, p, layout(p).bases[0]));
  assert.equal(c.ok, true);
  assert.equal(c.genus, 7);                       // six bolt holes and the pin socket
  assert.ok(c.volume > 6000 && c.volume < 8500);
  assert.ok(Math.abs(c.max[0] - 21.5) < 0.05);    // peg cone on face 0
  assert.ok(Math.abs(c.min[0] + 20) < 0.05);      // socket face 3 is flat
  assert.ok(Math.abs(c.max[1] - 23.094) < 0.05);
  assert.ok(Math.abs(c.min[2]) < 0.01 && Math.abs(c.max[2] - 12) < 0.01);
});
```

  Add, in the same style:
  - `depth: 20`: ok, genus 13 (two bolts per face), max z 20.
  - The plain base (`buildBase(wasm, p, null)`) is ok, has genus 7, and a larger volume than base 1.
  - An edge base (base 2 of the default layout) is ok and has a larger volume than base 1 (fewer labels).
  - `baseToPrint`: min z 0 and max z 12 within 0.01, same volume as before.
  - `baseEnvelope` volume is 16627.7 ± 2.
- [ ] **Step 2:** Run it. Expected: fails.
- [ ] **Step 3:** Implement `buildBase` by following "Base recipe", one helper function per recipe step.
- [ ] **Step 4:** Run it. Expected: pass. If the genus is wrong, a hole is missing or a recess has broken through. Fix the solid, not the number.
- [ ] **Step 5:** Commit `feat: hex base solid`.

### Task 6: Petal body

**Files:** create `site/src/petalShape.js`, `tests/petalShape.test.js`.

**Interfaces — produces:** `SHAPES = ['agave', 'echeveria', 'quill', 'teardrop', 'faceted', 'pinecone']` and `buildPetalBody(wasm, shape, { length, width, rootLen, tipSharpness, ridgeCup, tipCurl, thickness, minWall }) → Manifold` in petal-local coordinates.

- [ ] **Step 1:** Write the failing test. Standard input: `length 64, width 27, rootLen 20, tipSharpness 0.6, ridgeCup 0.35, tipCurl 0, thickness 2.5, minWall 1.2`.
  - For every shape: `checkSolid` ok; genus 0; x spans 1.28 to 62.72 (± 0.01); `|y| ≤ 13.51`; min z is 0 (± 0.001); max z ≥ 6.999.
  - For `teardrop`, `echeveria`, `faceted` and `pinecone`: in `toTriangles(...).positions`, no vertex has z below 0, and at least N·M vertices have z below 0.001 (the flat bottom).
  - For every shape with `{ thickness: 1.2, tipSharpness: 1, ridgeCup: 1, tipCurl: 1 }` and with `{ thickness: 6, tipSharpness: 0, ridgeCup: 0, tipCurl: -1 }`: ok and genus 0.
- [ ] **Step 2:** Run it. Expected: fails.
- [ ] **Step 3:** Implement from "Petal body".
- [ ] **Step 4:** Run it. Expected: pass.
- [ ] **Step 5:** Commit `feat: six parametric petal bodies`.

### Task 7: Petal plan, pin and pieces

**Files:** create `site/src/pose.js`, `site/src/petal.js`, `tests/pose.test.js`, `tests/petal.test.js`.

**Interfaces — consumes:** `layout`, `mulberry32`, `buildPetalBody`, constants. **Produces:**
- `petalPlan(params, lay) → Plan[]`, one per base in number order. `Plan = { n, x, y, ring, cluster, lift, members }`, `Member = { length, width, tilt, yaw, rootLen, xs }`, angles in degrees. Pure: no `wasm`.
- `pinSection(wasm, grow = 0) → CrossSection`; `pinCutter(wasm, z0, z1, clearance) → Manifold`, upright at the origin.
- `buildPin(wasm, lift) → Manifold` in print orientation (lying on its flat, min z 0).
- `buildPiece(wasm, params, plan) → { world: Manifold, print: Manifold }`.

- [ ] **Step 1:** Write the failing tests for `pose.js`:
  - Defaults: 7 plans. Plan 1 is a cluster of 6 with `lift` 2. Plans 2–7 each have one member and `cluster === false`, so there are 12 members in all.
  - Plan 3 (base at (40, 0)): `length` within 58.88–69.12, `tilt` within 16–24, `yaw` within 17–33, `lift` even and at least 4, `rootLen ≤ 0.6·length`.
  - The same seed twice gives deeply equal plans. Seed 2 gives a different `members[0].yaw` for plan 3.
  - `rings: 3`: plans on ring 1 have 2 members; plans on rings 2 and 3 have 1.
  - `budCount: 1`: plan 1 is a single petal.
- [ ] **Step 2:** Write the failing tests for `petal.js`:
  - `buildPin(wasm, 8)`: ok, genus 0, volume between 790 and 815, min z 0, longest bounding-box side 16.7 ± 0.01.
  - For every shape, with `budCount: 1` and `tiltCentre` and `tiltRim` both set to each of 15, 40 and 60: every piece's `print` is ok, has **genus 0** when `rootLen ≤ 0.6·length` (a socket that broke through the top would make it 1; shorter petals are reported by the thin-wall check), and min z within 0.01 of 0.
  - The default cluster (plan 1): `world` is ok, and `print` has min z within 0.01 of 0.
  - Numbers: for a default `teardrop` single piece, the `print` mesh has at least 8 vertices with z within 0.001 of 0.6 and x below `xs`. For the default cluster, the `print` mesh has exactly 8 such vertices (its number is 1 and an underline: two bars).
  - For every shape, with `{ thickness: 1.2, reach: 0.8, blendSize: 0.3 }` and with `{ thickness: 6, reach: 2.5, depth: 40 }`: every piece's `print` is ok.
- [ ] **Step 3:** Run them. Expected: fail.
- [ ] **Step 4:** Implement from "Petal pose", "Petals per base" and "Pin". Put the transform-matrix building in one small helper and check it with one known point before using it.
- [ ] **Step 5:** Run them. Expected: pass.
- [ ] **Step 6:** Commit `feat: petal plan, pins and petal pieces`.

### Task 8: Checks

**Files:** create `site/src/checks.js`, `tests/checks.test.js`.

**Interfaces — consumes:** plans, pieces, `baseEnvelope`, `toTriangles`, `rows`. **Produces:**
- `pairKind(a: Manifold, b: Manifold) → 'clash' | 'near' | null`.
- `findClashes(wasm, params, lay, plans, pieces) → { pairs: { a, b, kind }[], baseHits: { petal, base }[] }`, with `a < b`.
- `insertionOrder(items: { n, ring, world }[]) → { order: number[], stuck: number[] }`.
- `joinOrder(lay) → string[]`.
- `thinWallReport(params, plans) → string[]`.

- [ ] **Step 1:** Write the failing tests:
  - `pairKind` on two unit cubes: overlapping by half → `'clash'`; 0.2 apart → `'near'`; 1 apart → `null`.
  - `insertionOrder` on hand-made boxes: a slab directly above another → the lower one's number comes first in `order` and `stuck` is empty. Two long thin boxes crossed in an X, each tilted so one end is above the other box and the other end below it → both numbers are in `stuck`, and the call does not throw.
  - `joinOrder` of the default layout deep-equals `['Row 1: 7-2', 'Row 2: 6-1, 1-3', 'Row 3: 5-4', 'Rows 1-2: 7-6, 7-1, 2-1, 2-3', 'Rows 2-3: 6-5, 1-5, 1-4, 3-4', 'Fit the cleat']`.
  - `thinWallReport(defaults(), plans)` is empty; with `minWall: 3` it has at least two lines.
  - With defaults, `findClashes` returns without throwing, and every number it names is between 1 and 7.
- [ ] **Step 2:** Run them. Expected: fail.
- [ ] **Step 3:** Implement from "Checks". Ray against triangle: Möller–Trumbore.
- [ ] **Step 4:** Run them. Expected: pass.
- [ ] **Step 5:** Commit `feat: clash, insertion order, join order and thin-wall checks`.

### Task 9: Cleat

**Files:** create `site/src/cleat.js`, `tests/cleat.test.js`.

**Interfaces — produces:** `buildCleat(wasm, params, lay) → { length, panel: Manifold[], wall: Manifold[], dxf: string }`, solids in print orientation (lying on the z = −11 face, min z 0).

- [ ] **Step 1:** Write the failing tests:
  - Defaults: `length` 110. One panel segment: ok, genus 3, volume between 22700 and 23000, bounding-box sides 110, 25 and 11 in some order. One wall segment: ok, genus 2.
  - `rings: 3`: `length` 270; two panel and two wall segments; each ok; no bounding-box side above 200; the panel genus values sum to 7.
  - One base (`outline: 'round', diameter: 80, hexSize: 100`): `length` 90, one panel segment with genus 1.
  - The default `dxf` starts with `0\nSECTION`, ends with `0\nEOF\n`, and contains exactly 4 `LINE` and 2 `CIRCLE` entities.
- [ ] **Step 2:** Run them. Expected: fail.
- [ ] **Step 3:** Implement from "Cleat".
- [ ] **Step 4:** Run them. Expected: pass.
- [ ] **Step 5:** Commit `feat: French cleat strips and DXF`.

### Task 10: Exporters and the file bundle

**Files:** create `site/src/exporters.js`, `tests/exporters.test.js`.

**Interfaces — consumes:** everything above. **Produces:**
- `stlBinary(tri) → Uint8Array`: 80-byte header, triangle count, then 50 bytes per triangle with a computed normal.
- `assemblyMapSvg(params, lay, plans, order) → string`: front view, `width` and `height` in mm with a matching `viewBox`, one `<polygon>` per base, its number in a `<text>`, an up arrow, and its place in the insertion order.
- `orderText(model, cleat) → string`: print and shopping lists, a `Pins:` line with the count of each length, then the join order, the insertion order, and any stuck petals, clashes and thin-wall lines.
- `generate(wasm, params) → Model`, `Model = { error, params, lay, plans, pieces, pins: Map<lift, Manifold>, checks: { clashes, insertion, thin } }`. Bases are not built here. On a layout error only `error` and `lay` are set.
- `buildFiles(wasm, model) → Map<string, Uint8Array | string>` with the names in "Outputs" (two-digit numbers; `base.stl` alone when numbers are off), without the zips. Empty when `model.error` is set.
- `zipFiles(files) → Uint8Array`, using fflate `zipSync` and `strToU8`.

- [ ] **Step 1:** Write the failing tests:
  - `stlBinary` of a unit cube is `84 + 50·12` bytes long, and the little-endian uint32 at byte 80 is 12.
  - With defaults and Variation 1 (the default before 1.0.10; at 0 the petals are `petal_A.stl` and `petal_b.stl`), the keys of `buildFiles` are exactly: `base_01.stl` to `base_07.stl`, `petal_01.stl` to `petal_07.stl`, one `pin_L##.stl` for each distinct `lift` in the plans, `cleat_panel.stl`, `cleat_wall.stl`, `cleat_wall.dxf`, `assembly_map.svg`, `assembly_order.txt`, `preset.json`.
  - With `numbers: false`: `base.stl` is a key, `base_01.stl` is not, and every other key is unchanged.
  - The SVG contains 7 occurrences of `<polygon` and the text `>7<`.
  - `assembly_order.txt` contains `Row 2: 6-1, 1-3` and a line starting `Pins:`.
  - `fromPreset(files.get('preset.json'))` deep-equals the params.
  - `zipFiles(files)` starts with bytes `0x50 0x4B`, and fflate `unzipSync` of it has the same keys.
  - With `outline: 'round', diameter: 480`: `generate` returns `error` set and `buildFiles` returns an empty map.
- [ ] **Step 2:** Run them. Expected: fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run them. Expected: pass.
- [ ] **Step 5:** Commit `feat: STL, map, order sheet and zip export`.

### Task 11: Test pack

**Files:** modify `site/src/exporters.js`; create `tests/testpack.test.js`.

**Interfaces — produces:** `buildLadder(wasm) → Manifold` and `buildTestPack(wasm, params) → Map<string, Uint8Array | string>` holding:
- `tp_base_01.stl`, `tp_base_02.stl`, `tp_base_03.stl`: bases 1, 2 and 3 of the one-ring hexagon layout (they meet at a corner), at the current depth, hex size and clearance, with numbers and labels on.
- `tp_petal_<shape>.stl` for each of the six shapes: the single petal of plan 3 from the one-ring layout, built in that shape.
- `tp_pin_L##.stl` for each lift those six petals need.
- `tp_ladder.stl`: a block 84 × 16 × 8 with five pin sockets right through it at x = −32, −16, 0, 16, 32, grown by 0.05, 0.10, 0.15, 0.20 and 0.25, each with the digit 1–5 (height 4, recessed 0.6 into the top) centred 8 mm to its left.
- `tp_text.stl`: a plate 60 × 24 × 2 with `0123456789` recessed 0.6 into the top in three rows, at heights 3, 4 and 5.
- `tp_readme.txt`: one line per file saying what it tests.

- [ ] **Step 1:** Write the failing test: all the keys above exist (at least 13); every STL value is at least 684 bytes long; `buildLadder(wasm)` is ok with genus 5.
- [ ] **Step 2:** Run it. Expected: fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it. Expected: pass.
- [ ] **Step 5:** Commit `feat: test pack export`.

### Task 12: Page, 3D view and controls

**Files:** rewrite `site/index.html`; create `site/style.css`, `site/src/app.js`.

**Interfaces — consumes:** `PARAM_DEFS`, `decodeHash`, `encodeHash`, `toPreset`, `fromPreset`, `generate`, `buildFiles`, `buildTestPack`, `zipFiles`, `buildBase`, `toTriangles`.

- [ ] **Step 1:** Layout: a full-height 3D canvas, a control panel on the right (lil-gui), and a status panel under the controls. Scene: a white `MeshStandardMaterial` for all parts, a hemisphere light plus one directional light, a light grey background, `OrbitControls` (orbit, zoom, pan), and the camera looking along −Z at the panel.
- [ ] **Step 2:** On load, `params = decodeHash(location.hash)`. Build one lil-gui control per `PARAM_DEFS` entry, in folders Outline, Base, Petals, Layout and Printing. Add a "New variation" button that sets `seed` to a random integer from 0 to 999999. After any change and a 300 ms pause: call `history.replaceState` with `encodeHash(params)`, then regenerate.
- [ ] **Step 3:** Regenerate: show "Generating…", then call `generate`. If `error` is set, show it in the status panel and clear the scene. Otherwise draw the plain base (`buildBase(wasm, params, null)`) once as an `InstancedMesh` at every base position, each piece's `world` solid, and each pin in place. Pieces named in `checks.clashes.pairs`, in `checks.clashes.baseHits` or in `checks.insertion.stuck` use a red material.
- [ ] **Step 4:** Status panel: the counts of bases, petal pieces and pins; each clash as "petal 14 hits petal 21"; each near miss as "petal 14 nearly touches petal 21"; each base hit as "petal 14 hits base 9"; each stuck petal as "petal 14 cannot be inserted in order"; each thin-wall line. When there are none of these: "No clashes".
- [ ] **Step 5:** Buttons: "Hide petals" (a toggle), "Download all (zip)" → `all_parts.zip`, "Download test pack" → `test_pack.zip`, "Save preset" → `preset.json`, "Load preset" (a file input read with `fromPreset`), "Copy link" (copies `location.href`), and a parts list with one download link per file from `buildFiles`. Build the files only when a download is asked for. If there are clashes, base hits or stuck petals, ask "This design has N problems. Download anyway?" with `confirm` before any download of parts.
- [ ] **Step 6:** Check `site/style.css` against the styling rule in "Global constraints".
- [ ] **Step 7:** Verify by hand with `npm run serve`, at `http://localhost:8080`:
  - The default design shows 7 bases, and the status panel reports 7 bases and 7 petal pieces. The browser console shows no errors.
  - Choosing each of the six shapes redraws the petals.
  - Setting `rings` to 3 shows 37 bases.
  - "New variation" changes the petals and the `seed` in the address bar. Reloading the page restores the same design.
  - With `reach: 2.5`, `widthRatio: 0.8`, `tiltRim: 15`: any pair the status panel lists is drawn red, and no other petal is red.
  - "Download all (zip)" saves a zip whose file names match the parts list.
  - `outline: round` with `diameter: 480` shows "Too many bases (max 99)".
- [ ] **Step 8:** Commit `feat: generator page with 3D view, controls and downloads`.

### Task 13: Whole-design verification

**Files:** create `tests/presets.test.js`, `README.md` (repository root).

- [ ] **Step 1:** Write `tests/presets.test.js`. For each parameter set below, call `generate`, then assert `checkSolid(...).ok` for every base (`buildBase` for every base in the layout), every piece's `print`, every pin and every cleat segment. Give the file a 120-second timeout.
  - defaults
  - each of the six shapes at `rings: 2`
  - `depth: 20`, and `depth: 40`
  - `outline: 'round', diameter: 200`
  - `hexSize: 100`
  - `clearance: 0`, and `clearance: 0.4`
  - `tiltCentre: 60, tiltRim: 60`, and `tiltCentre: 15, tiltRim: 15`
  - `numbers: false`
- [ ] **Step 2:** Run `npm test`. Expected: every test passes. Fix solids, not assertions.
- [ ] **Step 3:** Write `README.md`: what the project is, then `npm install`, `npm run vendor`, `npm test`, `npm run serve`, and how to publish (upload the contents of `site/`).
- [ ] **Step 4:** Slicer check. This needs PrusaSlicer and a person: download the test pack and the default zip, open every STL in PrusaSlicer, and confirm none reports errors or needs repair. If you cannot do it, say so in your report. Do not claim it was done.
- [ ] **Step 5:** Commit `test: whole-design solid checks` and `docs: README`.
