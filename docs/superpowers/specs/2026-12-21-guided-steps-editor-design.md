# Guided steps editor

The editor's settings move from one long lil-gui list into four steps: Wall, Petals,
Arrangement, Check and print. Mockup: `docs/mockups/c-guided-steps.html`. Review of
the old editor: `docs/mockups/index.html`. The engine (worker pool, builds, checks,
exporters, links, presets) does not change.

## What the review of the mockup changed

An independent review of the mockup against the code found gaps. Decisions:

- **Panels are built from a table**, not placed by hand. `site/src/steps.js` lists every
  setting in `PARAM_DEFS` with its step, whether it sits under "More", its label, and
  when it shows. A test checks that every setting but `seed` and `hexSize` has a home.
- **Settings that depend on the outline or shape** show and hide as they do now
  (`showUseful`): Rings for hexagon, Diameter for round, Width and Height for
  rectangle; the Petals step is built from `petalControls(shape)`, with the shape's own
  labels; Petals on inner bases and Inner rings are for leaves only; Tilt at centre is
  hidden when a shape leans in. Empty middle stops at Rings for a hexagon, else 4.
- **Tilt ranges say the truth:** 35° to 75° for leaves, 45° to 88° for full tiles.
- **Inward is disabled, with the reason, for shapes that cannot lean in** (leaves and
  shell), instead of quietly leaning out. Joined is disabled, with the reason, for
  single bases.
- **Step 1 counts bases and LEDs only.** The petal count depends on steps 2 and 3.
- **No "done" ticks on steps.** Each step shows a summary; step 4 shows the check state.
- **Checks run by themselves** a moment after the last change (no Apply). Step 4 and
  a chip on the view show one of: checking, out of date (while you change things),
  problems, ready, or could not build. Drafts are still shown while you drag.
- **Problems point to the step that fixes them:** clashes and base hits to Petals and
  Arrangement; supports to Petals and Arrangement; parts that cannot slide in, to
  Check and print (how the parts print); thin walls to Petals (thickness) and Check and
  print (minimum wall). The full list stays available, folded, with Copy this error.
- **Undo and redo** of settings changes, including picking a shape or a look and New
  version. Picking a shape still starts its petal settings from what suits it; undo
  brings the old ones back.
- **Looks** replace steps 1 to 3 (print settings stay), as now; all eight are shown as
  buttons with pictures, and undo brings the design back.
- **Variety:** New version picks a new seed; Previous goes back through the seeds
  tried in this visit. Both are off while variety is 0, with words saying why.
- **Petal close-up:** a still picture of one rim petal with the current petal settings,
  drawn by the renderer the shape pictures use. No "drag to turn".
- **Nothing lost from the old editor:** single-part downloads, test pack, Explode,
  Hide petals, Hide LEDs, Show overhangs, the view buttons, the old-link warning, the
  slow-graphics notice, the error box with Copy this error, preset save and load, Copy
  link, About.
- **Lights** move to a panel that opens from the view: on or off, effect, colour,
  second colour (for the effects that use it), LED brightness, room light, shadows,
  filament.
- **Controls are plain HTML:** `input type=range` (which ignores the scroll wheel)
  with `aria-valuetext`, radio groups for choices, a heading that takes focus when the
  step changes.

## Layout

```
+----------------------------------------------------------------------+
| Petal wall   [1 Wall ...][2 Petals ...][3 Arrangement ...][4 Check..] |
|              summary under each step                  Undo Redo About |
+----------------------+-----------------------------------------------+
| step heading         |  view                       Top 45° Side      |
| help line            |                                               |
| main settings        |  [inset: petal close-up in step 2]            |
| More ... (details)   |                                               |
|                      |  [check chip]   Explode Hide.. Lights         |
| Back        Next     |                                               |
+----------------------+-----------------------------------------------+
```

## Version

1.0.24 (`site/src/version.js` and `package.json`).
