# Claude Code handoff: petal wall generator

Start here. This folder hands over a project that was defined in a claude.ai conversation on 2026-12-13
(Steven / funvill). Read the files in this order:

1. `CLAUDE_CODE_HANDOFF.md` (this file): what to build and the decisions behind it
2. `spec.md`: the agreed v1 spec. This file is the source of truth. It was exported from the Claude Doc "Petal wall
   generator v1 spec" and then edited here after a review on 2026-12-13, so the Claude Doc is now out of date
3. `research.md`: prior art and reference projects, with links
4. `transcript.md`: the full conversation, for the reasoning behind each decision
5. `prototype/`: an earlier Python prototype (a different architecture, kept for reference and lessons only)

> **Changed on Dec 14, 2026, after the first test print.** Bases are now 50 mm wide and 16 mm deep, and each holds one
> LED. Every face has a 6 × 6 mm wire gap, face labels are 6 mm tall, petals use two 5 mm pins, and the centre carries a
> cluster of six petals, one per edge. Where this file differs, `spec.md` is right.

## What to build (v1)

Build a **static, browser-only generator** (HTML + JavaScript, no server) for a 3D-printed petal wall sculpture
in the style of Herschel Shapiro's *Succulent III* (https://herschelshapiro.com/succulent-iii/). Steven will
upload it to his website.

- three.js (or similar) for the 3D view; all geometry is built client-side.
- Exports: one STL per part, plus a zip of all of them (JSZip or similar), an SVG assembly map, a preset JSON,
  and the French cleat as STL + DXF.
- Must run from static hosting. Prefer pinned CDN builds or vendored libraries.

### Decisions (see spec.md for detail)

How firm each one is:

- **Decided by Steven:** browser-only static generator, hex grid of identical bases, unique separate petals, cones
  plus a bolt on each face, M3 bolts with nuts, base and face numbering, 40 mm default hex size, depth as a setting
  (12 mm default), several petals per base near the centre, hexagon or round outline, French cleat, white, press fit
  or glue, highlight clashes and never auto-fix, STLs only, no LEDs in v1.
- **Proposed by Claude and not objected to:** the 7-base test build, the × 10 bolt length, two bolts per face at
  20 mm and up, the cleat details (boss on every base, 45°, 10–12 mm stand-off), 1.6× reach, the six shape names, the
  1.2 mm and 0.15 mm defaults. Change these if the geometry calls for it, and tell Steven.
- **Proposed in the review, not yet seen by Steven:** anything marked "(proposed)" below and in spec.md.

| Topic | Decision |
|---|---|
| Layout | Regular **hex grid** of bases. The spiral look comes from each petal's yaw, size and tilt, not from its position. **Pointy-top** hexes (proposed): two faces vertical, so bases form horizontal rows 40 mm apart. Base 1 is the centre; numbers then run ring by ring, clockwise seen from the front (proposed) |
| Outline | Hexagon (set by rings) or round (set by diameter). Test build = hexagon, 1 ring = 7 bases |
| Bases | All the **same shape**: a hollow hex cup, open at the back. 40 mm across the flats by default (adjustable). Depth 12 mm by default (range 12–40; expected use 20–30) |
| Base joining | Faces alternate **cone peg / cone socket**. **M3 × 10** socket-head bolt through each face, **hex nut trap** inside (point-up, prints without supports). At depth ≥ 20 mm, two bolts per face. Driven with a 2.5 mm ball-end hex key from behind, at an angle (proposed; an L-key does not fit past the pin socket). Nut trap on socket faces, flat head seat on peg faces (proposed). A peg face always meets a socket face, so the cone and bolt positions on socket faces are the **mirror image** of those on peg faces. Cones have a **45° half-angle** (proposed) and the panel is joined **rows first, then row to row** (see "Assembly geometry") |
| Base marks | Base number **recessed on the underside of the top plate, inside the cup** (readable from behind); toggle off for one plain base STL. Each **face labelled with the neighbour's number** (~4 mm digits); outer faces blank. "Up" mark on the back |
| Petals | **Unique** per spot; printed separately. Joined to the base by a **separate keyed pin** (decided by Steven, 2026-12-13): one pin shape, printed many times, glued into a keyed socket in the petal and press-fitted into the base. The pin enters the base one way; the petal's rotation and tilt are baked into the angle of the petal's socket. Number recessed on the petal's underside, beside the socket |
| Petals per base | Usually 1. Near the centre one snap-in piece can carry several (bud of ~5–8 on the centre hex, 2–3 on the first ring). The outermost ring always carries 1, so the 7-base test build is a bud of 5–6 plus six single petals, about 12 |
| Petal shapes | **Six**: agave (V-ridge, the Succulent III look), echeveria, dahlia quill, teardrop, faceted blade, pinecone scale. Shared sliders: length, width, tip sharpness, ridge/cup depth, tip curl, thickness |
| Reach | Petal length 1.6× base width at the rim by default, shorter toward the centre; centre-to-edge blend (small and steep → large and flat) |
| Clashes | **Highlight in red** and list pairs. **Never auto-fix.** Download allowed with a warning. Approximate check, erring cautious. Checks petal against petal and petal against neighbouring bases |
| Variations | Seed + "new variation" button; save/load preset files; shareable URL with all settings |
| Wall mount | **French cleat**: a 45° printed panel strip screwed to small M3 bosses on every base's back rim; a matching wall strip (STL + DXF). 10–12 mm stand-off |
| Material | Everything prints in **white** (future LEDs reflect off it) |
| Printer | Prusa i3 MK3.5, 0.4 mm nozzle, 1.75 mm filament. The generator ignores printer settings; Steven slices himself. Keep only **min wall (1.2 mm)** and **fit clearance (0.15 mm)** |
| LEDs | **Not in v1.** Reserve an empty pocket and a wire hole in every base cup |
| Out of scope | CNC wood backplate (removed for v1), automatic clash fixing, LEDs |

### Also requested

- A **test pack** export: three bases meeting at a corner, one petal of each shape, a pin tolerance ladder, a
  text-legibility sample.
  Exported as `test_pack.zip`.
- A **thin-wall check** and a generated **petal insertion order** and **bolt join order**. The two orders go in
  `assembly_order.txt` and on the assembly map.

### Assembly geometry (found in review; read before designing the base)

- The cones point along the face normals, in the plane of the panel. A base can therefore never drop in from the
  front or the back; it has to slide in sideways.
- A cone with half-angle α only lets its base approach from within α of the face normal. Sliding one base into a
  pocket with three placed neighbours (faces spanning 120°) needs α ≥ 60°, which is too shallow to align anything. Any
  base-by-base order meets this, for example the last base of every ring.
- Joining each horizontal row as a straight chain, then mating whole rows along the zigzag seam, only needs α ≥ 30°
  (the seam faces are 30° either side of the direction of travel).
- So: 45° half-angle cones (proposed). They allow row-to-row mating with margin, and a 45° cone also prints in a
  vertical wall without supports. The generated join order is "bolt each row, then bolt row to row".
- A petal insertion order may not exist. With a uniform twist, the petals round a ring can each overlap the next,
  which is a cycle. Detect it, flag the petals like a clash, and do not change anything automatically.

### Open questions

None block the build. The earlier open questions (pin section, socket position, wall thickness, screw-head side,
cup layout, cleat fixing, cone size, centre bud, cleat position and splitting) now have proposed values, pinned in
spec.md under "Implementation plan" → "Conventions and design values". None has been printed; the test pack and the
7-hex build check them. Changes that came out of pinning them:

- Minimum base depth is 12 mm, not 8 mm. Below that the screw head and nut trap do not fit under the pin socket.
- Screws are turned with a 2.5 mm **ball-end** hex key from behind, at an angle. A straight L-key does not fit past
  the pin socket in the middle of the cup.
- Every petal grows out of its own hex foot, which lies on the front of its base, with no stem (decided Dec 14, 2026,
  from photos of the original). One short pin, the same for all petals, is hidden between foot and base.
- Cleat screws are self-tapping M3 × 10 into two posts inside every cup.

## How to build it

Follow the **Implementation plan** at the end of spec.md: 13 tasks, each with its files, function signatures, tests
and commit. It is written so a smaller model can do one task at a time without making design decisions.

- Code goes in `site/`, `tests/` and `tools/` at the repository root. `docs/` holds these documents only.
- Geometry modules have no DOM or three.js code and run under Node, where the tests are (`npm test`).
- Libraries are pinned and vendored: manifold-3d 4.0.0, three 0.187.0, fflate 0.8.4. The Manifold calls the plan
  uses were run under Node on 2026-12-13. Loading the WASM in a browser was not run; Task 1 checks it.

### Kick-off prompt

Paste this into a new Claude Code session opened at the repository root:

```text
Build the petal wall generator by following the implementation plan in docs/spec.md.

1. Read docs/CLAUDE_CODE_HANDOFF.md, then all of docs/spec.md. The section "Implementation plan" at the end of
   spec.md is your instructions. "Conventions and design values" inside it holds every dimension and formula.
2. Do Task 1 to Task 13 in order, one task at a time. For each task: write the tests the task lists, run them and
   see them fail, write the code, run `npm test` until everything passes, then commit as the plan's
   "Global constraints" say.
3. Do not change any dimension, formula, file name or function signature in the plan. Do not edit a test to make
   it pass. If a test cannot pass as written, or the plan contradicts itself, stop and tell me what you found.
4. Do not read docs/prototype/ or docs/transcript.md unless a task sends you there. They describe an older design.
5. After each task, report in three lines: what you built, the test result, and anything you could not verify.
   Stop after Task 1 and after Task 5 so I can look before you go on.
```

## Lessons from the earlier prototype (`prototype/`)

The prototype was a Python generator (manifold3d + trimesh) built before the hex-base decision. It used a single
backplate with D-pins, a golden-angle (Vogel) layout and LEDs hidden under each petal. Useful takeaways:

- **Flat-bottomed, domed petals print with no supports** and still read well, which suits the teardrop and echeveria
  shapes. This only worked because the pin was a separate part and the petal had a socket, which is why v1 uses
  a separate pin too. A peg moulded onto the underside would leave no flat face for the bed.
- An **iterative auto-fix solver** (lift, slim, shorten petals) converged for about 60 petals but **did not scale**
  (18": 15 clashes left; 24×18": ~290). This supports the v1 decision to highlight clashes instead of fixing them.
- Petal tilt needs a geometric minimum: an inner petal crossing an outer petal's root must clear its thickness plus a
  gap, so tilt ≳ asin((root thickness + gap) / overlap distance). With a 4.5–5 mm root that came to about 18°.
- The ~290 figure and the tilt rule come from the original session. They are not recorded in transcript.md or in the
  prototype files, so treat them as rules of thumb.
- LED-hiding idea for later: put the LED **under its own petal** (the petal acts as a hood) and ray-cast a ±45° view
  cone to verify it's hidden. Light spills sideways onto the plate and the outer neighbours (Herschel's halo effect).
- three.js preview tricks that worked: a per-vertex "nearest LEDs + weights" attribute plus a small DataTexture of
  LED colours gives a convincing live glow; keep the plate's edge box a few tenths of a mm behind the face to avoid
  z-fighting.
- LED pixel maps: the Lotus firmware (github.com/denverquane/lotus, MicroPython on Pico W, MIT) reports pixels as
  strip/index/angle/radius/ring/x/y, a good format to emit later.

The published prototype preview: https://claude.ai/artifact/RWMYzqU9Pu3Zz6foosiULb
