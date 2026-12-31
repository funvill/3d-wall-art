# Flower base spec

A 50 mm hexagonal base that holds one LED and joins to more of the same to make a wall panel, and the foot that lets
any object sit on it. This file stands on its own: copy it into another project, or paste it into a new chat, and
nothing else is needed.

- **Version:** matches the petal wall generator 1.0.29 at its default settings.
- **Units:** millimetres and degrees. "Across" a round hole means its diameter; "across the flats" of a hexagon means
  from one flat side to the opposite one.
- **Source:** <https://github.com/funvill/3d-wall-art> (`site/src/constants.js` and `site/src/base.js`).

## If you only make objects for the base

You need these numbers and nothing else:

| Rule | Value |
| --- | --- |
| Foot outline | hexagon, 49.4 across the flats, a corner pointing up |
| Foot thickness | 6, flat underneath |
| Stay inside | the 49.4 hexagon at every height where a neighbour could touch |
| LED hole through the foot | 13.5 across at the underside, centred; it may widen upward |
| Pin holes in the underside | three, blind, 2.35 across, 4.3 deep, 19.04 from the centre, at 30°, 150° and 270° |
| Pin hole mouth | widens at 45° to 3.95 across at the underside |
| Room for the LED | keep a 13.5 hole to 1 above the foot; the lens tip is 5 above the foot, plus 1.5 of air |
| Pins | three pieces of 1.75 filament, 9 long (8 to 10 works) |
| Print | standing on the foot, no supports |

## Coordinates

Everything about the base uses one frame, seen from the **front** (the side the viewer sees):

- the origin is the centre of the hexagon, at the open **back** of the base;
- X is right, Y is up, Z points at the viewer. Angles run anticlockwise from X;
- `D` is the depth of the base, 16 by default. The back is z = 0 and the front is z = D.

The foot of an object has its own origin: the centre of its **underside**. Foot z = 0 sits on base z = D.

```text
              corner 1 (90°)
                   /\                    Face k has its normal at 60° x k.
   face 2 (120°) /    \ face 1 (60°)     Corner k is at 30° + 60° x k.
               /        \
 corner 2     |          |  corner 0 (30°)
              |          |
 face 3 (180°)|    +     | face 0 (0°)
              |          |
 corner 3     |          |  corner 5 (330°)
               \        /
   face 4 (240°) \    / face 5 (300°)
                   \/
              corner 4 (270°)
```

On a face, `u` is the distance along it from its middle, positive anticlockwise. On face 0, u is Y.

## The grid

| Feature | Value |
| --- | --- |
| Base outline | hexagon, 50 across the flats, 57.74 across the corners, each side 28.87 |
| Distance between neighbours | 50, centre to centre, in all six directions |
| Row spacing | 43.30, with every other row shifted by 25 |
| Centre of base (q, r) | x = 50 × (q + r / 2), y = 43.30 × r |

For example, the ring round (0, 0) is (50, 0), (25, 43.30), (−25, 43.30), (−50, 0), (−25, −43.30) and (25, −43.30).

## The base

A hexagonal cup, closed at the front by a plate and open at the back. Its joints look the same turned any of six ways,
so any side fits any side.

```text
Section through the middle, D = 16                      z
  ______________________        ______________________  16  front: the object sits here
 |   ___________________|      |___________________   | 14  plate, 2 thick, with the 12.2 LED hole
 |  |                                              |  |
 |  |                                              |  |
 |==|  bolt hole, 3.4 across                       |==| 10.5
 |  |                                              |  |
 |__|                                              |__| 6
        wire gap, 6 wide, in the middle of each face
                                                        0   back: open, faces the wall
 |<--------------------- 50 ------------------------->|
```

### Shell

| Feature | Value | Where |
| --- | --- | --- |
| Depth `D` | 16 (setting, 16 to 40) | z = 0 to D |
| Walls | 3 thick | inside is 44 across the flats |
| Front plate | 2 thick | z = D − 2 to D |
| LED hole | 12.2 across (setting, 10.5 to 13) | centre of the plate, straight through |
| Overall width | 53 across the flats, because of the pegs | the hexagon itself is 50 |

### Each of the six faces

All six are identical.

| Feature | Size | u | z |
| --- | --- | --- | --- |
| Alignment peg, outside | cone, 5 across at the wall, 2 at the tip, stands out 1.5 | −7 | 4 |
| Alignment socket, outside | the peg grown by 0.15: 5.3 across at the wall, 2.3 at its floor, 1.65 deep | +7 | 4 |
| Bolt hole | 3.4 across, through the wall | 0 | 10.5 |
| Second bolt hole | the same, only when D is 26 or more | 0 | D − 7 |
| Nut pocket, inside | hexagon, 5.9 across the flats, 1.5 deep, a corner pointing at the front | 0 | on each bolt hole |
| Wire gap | 6 wide, through the wall | 0 | 0 to 6 |

Where two bases meet, u flips, so each peg faces a socket.

### Each of the six corners

All are 19.04 from the centre, at (±16.49, ±9.52) and (0, ±19.04).

| Feature | Size | Where |
| --- | --- | --- |
| Pin hole | 2.35 across, no floor, open into the cup | all six corners |
| Pin hole mouth | widens at 45° to 3.95 across, over the last 0.8 | at the front, z = D |
| Boss behind the plate | 6 across, 3 high | all six, z = D − 5 to D − 2 |
| Mounting post | 7 across, full height behind the plate | top and bottom corners only, z = 0 to D − 2 |
| Screw pilot hole | 2.7 across, from the back, z = 0 to D − 5.5 | in each post |

At a post, the pin hole runs from the front to z = D − 5.5 and there opens into the pilot hole.

### Fits

Every fit follows one clearance setting, `c` = 0.15:

- socket = peg + `c` all round;
- pin hole diameter = 1.75 + 2 × (`c` + 0.15) = 2.35. The second 0.15 is there because small holes print undersize.

If your printer runs tight or loose, print one base and one foot first and change `c`.

## The foot of an object

| Feature | Value |
| --- | --- |
| Outline | hexagon, 49.4 across the flats: 0.3 back from the base on each side, so neighbours never rub |
| Thickness | 6 |
| LED hole | 13.5 across, centred, straight for at least the first 1, then it may widen upward at 45° |
| Pin holes | three, 120° apart, on **any three alternate corners**, 19.04 from the centre |
| Pin hole size | 2.35 across, 4.3 deep, with the same 0.8 mouth at the underside |

A base has six pin holes and an object uses three, so an object fits a base turned any of six ways. Pins are glued into
the object first and then pushed into the base. A drop of glue between the foot and the base holds it for good.

Hollow objects glow best: open the inside straight above the LED hole, and keep walls 0.8 to 0.95 thick for a
translucent filament.

## The LED

One 12 mm pixel in a clear box, on a flat three-wire cable. It is pushed in from the back.

| Part of the LED | Size | Base z, with D = 16 |
| --- | --- | --- |
| Box | 22 wide × 20 high × 10 deep, against the back of the plate | 4 to 14 |
| Screw ears | 5 across, 12.2 above and below the centre, 1.5 thick | 6 to 7.5 |
| Neck through the plate | 11 across | up to 20.5 |
| Snap tabs | 12 across, 5 wide | 16.5 to 20.5 |
| Lens | 8 across, round end | tip at 27, which is 11 in front of the base |
| Cable | 6 wide × 2 thick, leaves the box left and right | passes the wire gaps |

These were measured from one product. For another LED, change the LED hole, and check that its box fits inside the cup
clear of the bosses and posts, and that its lens clears the object.

## Hardware

| Part | Number | Use |
| --- | --- | --- |
| M3 × 8 socket-head screw and nut | one per joint between two bases (two when D is 26 or more) | head in one pocket, nut in the other |
| 1.75 filament, cut 9 long | three per object | pins |
| M3 × 10 self-tapping screw | one per base on the mounting row | goes into a post from behind |
| 2.5 ball-end hex key | one | the far wall blocks a straight key |

## Joining and hanging

- Bolt the bases before fitting the LEDs.
- The pegs point sideways, so a base cannot drop in from the front. Join each row first, then slide row to row.
- A base cannot slide in between three that are already placed.
- The mounting posts are in the top and bottom corners only. On the mounting row, turn a base so a post is at the top.
- The panel hangs on a French cleat screwed to the posts of one row, at y = +19.04 on that row. Any flat strip works
  with 3.4 holes 50 apart. Leave about 10 behind the bases for the cable.

**One-piece panels.** Bases can be printed already joined. Between two joined bases, fill both walls solid (no pegs,
sockets, bolt holes or nut pockets) but keep the 6 × 6 wire gap.

## Printing

| | Base | Object |
| --- | --- | --- |
| On the bed | front plate down, open back up | foot down |
| Supports | none | none, if nothing leans more than 45° from upright |
| Layers | 0.2 or 0.28 | 0.2 |
| Notes | the cones, nut pockets and pin holes are shaped to print this way up | keep every wall 0.8 or thicker |

## Compatibility

- Bases from before generator 1.0.3 do not join these.
- Bases and objects from before 1.0.7 used 5 mm pins and do not fit these.
- Changing the 50 width, the peg and socket places or the pin places breaks the fit with existing parts.
- Changing `D` alone keeps objects fitting. To join bases of different depths, line up their backs.

## Example 1: build the parts in JavaScript

This makes the base and the foot with the free [manifold-3d](https://www.npmjs.com/package/manifold-3d) library
(tested with version 4.0.0 on Node). The base it makes is the generator's own plain base. Save it as
`flower-base.mjs`:

```js
import Module from 'manifold-3d';
import { writeFileSync } from 'node:fs';

export const wasm = await Module();
wasm.setup();
const { Manifold, CrossSection } = wasm;

export const SPEC = {
  width: 50, depth: 16, wall: 3, plate: 2, ledHole: 12.2, clearance: 0.15,
  pinOut: Math.hypot(16.5, 9.5), pin: 1.75, pinExtra: 0.15, pinMouth: 0.8,
  footWidth: 49.4, footThick: 6, footLedHole: 13.5, footPinDeep: 4.3,
};

const SIX = [0, 1, 2, 3, 4, 5], OVER = 1; // OVER: how far a cut runs past the surface it opens
const corner = (k, r) => [r * Math.cos((30 + 60 * k) * Math.PI / 180), r * Math.sin((30 + 60 * k) * Math.PI / 180)];
export const hexagon = across => new CrossSection([SIX.map(k => corner(k, across / Math.sqrt(3)))]);
export const hexPrism = (across, z0, z1) => hexagon(across).extrude(z1 - z0).translate([0, 0, z0]);
const rod = (d, x, y, z0, z1, sides = 48) =>
  Manifold.cylinder(z1 - z0, d / 2, d / 2, sides).translate([x, y, z0]);

// Lays a shape on a face: its own x runs along u, its y along z, and its z outward from `out`. k picks the face.
const onFace = (shape, out, u, z, k) =>
  shape.transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, out, u, z, 1]).rotate([0, 0, 60 * k]);

function cone(outward, grow) { // a peg (outward) or its socket (inward, grown by the clearance)
  const h = 1.5 + grow, r0 = 2.5 + grow, r1 = 1 + grow;
  return Manifold.cylinder(h, r0, r1, 48).add(rod(2 * r0, 0, 0, -OVER, 0)).rotate([outward ? 0 : 180, 0, 0]);
}

// A pin hole from z0 to z1 whose mouth is at the height `mouth`; it widens toward the open side.
function pinHole(s, x, y, z0, z1, mouth, up) {
  const r = s.pin / 2 + s.clearance + s.pinExtra, wide = r + s.pinMouth + OVER, h = s.pinMouth + OVER;
  const funnel = up ? Manifold.cylinder(h, r, wide, 32).translate([0, 0, mouth - s.pinMouth])
    : Manifold.cylinder(h, wide, r, 32).translate([0, 0, mouth - OVER]);
  return Manifold.cylinder(z1 - z0, r, r, 32).translate([0, 0, z0]).add(funnel).translate([x, y, 0]);
}

/** The base: back at z = 0, front at z = depth. */
export function flowerBase(options = {}) {
  const s = { ...SPEC, ...options }, D = s.depth, half = s.width / 2, inside = half - s.wall, under = D - s.plate;
  const solids = [hexPrism(s.width, 0, D).subtract(hexPrism(s.width - 2 * s.wall, -OVER, under))];
  const cuts = [rod(s.ledHole, 0, 0, under - OVER, D + OVER, 96)];
  for (const k of SIX) {
    const [x, y] = corner(k, s.pinOut), post = k === 1 || k === 4, floor = D - 5.5;
    solids.push(rod(6, x, y, under - 3, under));
    if (post) {
      solids.push(rod(7, x, y, 0, under));
      cuts.push(rod(2.7, x, y, -OVER, floor + 0.01));
    }
    cuts.push(pinHole(s, x, y, post ? floor : under - 3 - OVER, D + OVER, D, true));
    solids.push(onFace(cone(true, 0), half, -7, 4, k));
    cuts.push(onFace(cone(false, s.clearance), half, 7, 4, k));
    for (const z of D >= 26 ? [10.5, D - 7] : [10.5]) {
      cuts.push(onFace(rod(3.4, 0, 0, 0, s.wall + 2 * OVER, 32), inside - OVER, 0, z, k));
      cuts.push(onFace(hexagon(5.9).extrude(1.5 + OVER), inside - OVER, 0, z, k));
    }
    cuts.push(Manifold.cube([s.wall + 2 * OVER, 6, 6 + OVER])
      .translate([inside - OVER, -3, -OVER]).rotate([0, 0, 60 * k]));
  }
  return Manifold.union(solids).subtract(Manifold.union(cuts));
}

/** What to cut out of any object that stands on z = 0: the LED's hole and the three pin holes. */
export function footCuts(options = {}) {
  const s = { ...SPEC, ...options }, r = s.footLedHole / 2, T = s.footThick;
  const led = rod(2 * r, 0, 0, -OVER, 1, 96)
    .add(Manifold.cylinder(T - 1 + 0.01, r, r + T - 1, 96).translate([0, 0, 1]));
  return Manifold.union([led, ...[0, 2, 4].map(k => pinHole(s, ...corner(k, s.pinOut), -OVER, s.footPinDeep, 0, false))]);
}

/** A bare foot, ready for an object to grow from. */
export const foot = (options = {}) =>
  hexPrism((options.footWidth ?? SPEC.footWidth), 0, options.footThick ?? SPEC.footThick).subtract(footCuts(options));

export function saveStl(path, solid) {
  const { numProp, vertProperties: v, triVerts: t } = solid.getMesh(), count = t.length / 3;
  const out = Buffer.alloc(84 + 50 * count);
  out.writeUInt32LE(count, 80);
  for (let i = 0; i < count; i++)
    for (let c = 0; c < 3; c++)
      for (let a = 0; a < 3; a++) out.writeFloatLE(v[t[3 * i + c] * numProp + a], 84 + 50 * i + 12 + 12 * c + 4 * a);
  writeFileSync(path, out);
}
```

## Example 2: a base, and a twisted lampshade for it

Save this beside the first file as `make.mjs`, then run `npm install manifold-3d` and `node make.mjs`. It writes two
files, both already the right way up for printing.

```js
import { SPEC, flowerBase, footCuts, hexPrism, hexagon, saveStl } from './flower-base.mjs';

// The base, turned over so its front plate lies on the bed.
saveStl('base.stl', flowerBase().rotate([180, 0, 0]).translate([0, 0, SPEC.depth]));

// A shade that twists 40 degrees and narrows to 60 % over 45 mm. Its wall stays 0.9 thick.
const across = 44, top = 0.6, wall = 0.9, high = 45, from = SPEC.footThick;
const shell = hexagon(across).extrude(high, 60, 40, top)
  .subtract(hexagon(across - 2 * wall).extrude(high, 60, 40, (across * top - 2 * wall) / (across - 2 * wall)));
const shade = hexPrism(SPEC.footWidth, 0, from).add(shell.translate([0, 0, from - 0.01])).subtract(footCuts());
saveStl('shade.stl', shade);
```

## Example 3: the foot in a claude.ai 3D Build

The same foot as the start of a 3D Builds part. Replace `shade` and `shade_room` with your own object, and keep the
foot, the LED hole and the pin holes as they are.

```text
partdown 2
part "Object on a flower base" {
  material "PLA"
  made by print(walls: 3, infill: 15)

  param high: length = 40 in 20..80 "Height above the foot"
  param wall: length = 0.9 in 0.8..2 "Wall thickness"

  // why: these sizes match the flower base, so the piece fits any of them
  let hex_across = 49.4
  let foot_high = 6
  let led_hole = 13.5
  let pin_out = 19.04

  sketch foot_plan on xy { outline = turn(ngon(6, across: hex_across), 30 deg) }
  foot = extrude(foot_plan, foot_high)

  // Your object goes here: a plain six-sided shade
  sketch shade_plan on xy(foot_high) { outside = turn(ngon(6, across: 40), 30 deg) }
  shade = extrude(shade_plan, high)
  sketch room_plan on xy(foot_high + high) { inside_line = turn(ngon(6, across: 40 - 2 * wall), 30 deg) }
  shade_room = cut(room_plan, depth: high)

  // The LED's hole, opening upward so light spreads
  sketch led_plan on xz { funnel = polygon([[0, -1], [led_hole / 2, -1], [led_hole / 2, 1], [led_hole / 2 + 5, foot_high], [led_hole / 2 + 5, foot_high + 0.2], [0, foot_high + 0.2]]) }
  led_hole_cut = cut(led_plan, axis: y)

  // Three blind holes for pins cut from 1.75 mm filament. Seen from below, so -30 lands on 30, 150 and 270
  pin_holes = hole(foot.bottom, at: ring(center: [0, 0], d: 2 * pin_out, count: 3, start: -30 deg), d: 2.35, depth: 4.3, countersink_d: 3.95)

  frame print_bed = place(foot.bottom, at: [0, 0])
}
```

## Example 4: a prompt for a new chat

Paste this file, then something like:

> Use the flower base spec above. Design a mushroom cluster, 60 mm tall, that sits on the base. Keep the foot, LED hole
> and pin holes exactly as given, make it hollow with 0.9 mm walls so it glows, and make it print without supports.

## Check a new part

- [ ] Nothing below the top of the foot is outside the 49.4 hexagon, and no part above leans into a neighbour.
- [ ] The underside is flat, with one 13.5 hole and three 2.35 holes at 19.04 from the centre.
- [ ] The pin holes are blind: they stop 1.7 below the top of the foot.
- [ ] There is a straight path for light from the LED hole into the object.
- [ ] The lens tip, 5 above the top of the foot, has 1.5 of air round it.
- [ ] A test print of one base and one object fits before you print the rest.
