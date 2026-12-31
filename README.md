# Petal wall generator

A web page that designs a 3D-printed petal wall sculpture and exports every part as an STL. Unique petals, each
growing out of its own hex foot, sit on identical hex bases that bolt together and hang on a French cleat. Each base
holds one 12 mm LED pixel, hidden under its petal. Everything runs in the browser; there is no server.

**Try it: https://blog.abluestar.com/3d-wall-art/**

![A two-ring wall of 19 agave-leaf petals, lit from inside, with shadows](docs/images/wall-together.png)

![The same wall exploded: petals, filament pins, bases, LEDs and the French cleat, one layer behind another](docs/images/wall-exploded.png)

Both pictures are [this design](https://blog.abluestar.com/3d-wall-art/#v=1.0.8&rings=2&tipCurl=0.3&extraReach=0&numbers=false&seed=0)
(two rings, 19 petals): put together with shadows on, and exploded with shadows off.

## Use it

Open https://blog.abluestar.com/3d-wall-art/, or run it on your own computer:

```
npm install
npm run serve
```

and open http://localhost:8080. Pick a look under **Start from a look**, or an outline (hexagon, round or rectangle) and a
petal shape. Petals at the same distance from the centre repeat, so you print a few types several times each (4
types for a two-ring wall of 19). To make every petal a little different, raise **Variation** under **Layout** (the
default was 1 before 1.0.10, and older links keep it) and press **New variation** until you like it. That shows a
quick draft; **Apply** builds the real parts and checks for clashes and anything that will not print. Then
**Download all (zip)**. **Explode** pulls the parts away from each other. **Top**, **45°** and **Side**, at the top
right of the view, turn it to a fixed angle, and **Hide settings** gives the view the whole window. Print the **test pack** first: it checks the
filament pin fit, the LED hole, the joints and the numbers inside the bases on your
printer, with a petal in the shape you picked. `assembly_order.txt` in the zip lists what to print and buy, and the order to bolt and insert everything. `assembly_map.svg` is the petal map: print it at 100% to see where every petal goes, by its ID, and which way it grows.

The 3D view shows the light of the LEDs, with colours and moving effects under **Lights** (Centre to rim to start). They only change the
picture: the link, presets and files do not include them. Shadows fill in a few seconds after **Apply**.

The address bar always holds the full design, so copying it shares the design.

## Shapes

Leaves (agave, echeveria, quill, teardrop, faceted, pinecone) lean over the LED from beside it. Full-tile shapes
(horn, sprout, tentacle, crystal, lotus bud, scallop shell, flame) fill the whole hexagon and stand over the LED as a hollow shell that glows from inside; they look best in a
translucent filament (choose **Filament** under **Lights** to preview it) and use about 35–50 g of plastic each, against 20–30 g for a leaf. Under **Layout**, **Leaning**
sets whether everything leans out from the centre, in toward it (full-tile shapes except the shell) or sweeps across the panel.

## Sculpted objects

[objects/](objects/README.md) holds 40 ready-made pieces for the same bases: corals, gems, sea creatures, shells and
a unicorn horn, with their design rules, spec and changelog.

## Light it up

`firmware/` holds FastLED firmware for an ESP32-C3 (a Seeed XIAO): five patterns and one button. The zip
has the map of your design's LEDs for it, `firmware/flower_map.h`, and the cable route, `firmware/wiring.svg`. See
[firmware/README.md](firmware/README.md).

## Print it faster

Use the files in `plates/`: petals and bases laid out for a 250 x 210 mm bed. Under **Printing**, **Model mode**
prints the bases in rows of up to 4 or clusters of up to 7, already joined, so there are fewer parts and fewer bolts:
24 instead of 42 for a two-ring wall in clusters. Then **Combine** set to **Petals joined over each piece** joins the
petals over each piece into one part, their feet fused edge to edge, which goes onto the wall in one go; **Explode**
then moves each group as one. **Petals and bases as one solid** goes further: each base piece and the petals over it
print as one part, `part_##.stl`, with no pins and nothing to glue. It prints back down, so the plate is a roof over
the LED's space and needs supports from the bed. A petal printed alone spends up to
half its time waiting for thin layers to cool. Estimates from PrusaSlicer for an MK3.5 with generic PLA and the 0.20 mm SPEED
profile, for the default design:

| Print | Time |
| --- | --- |
| 7 petals, one at a time | 9 h 7 min |
| 7 petals on a plate | 5 h 15 min |
| the same, 0.25 mm layers | 4 h 40 min |
| 7 bases on a plate | 3 h 53 min |
| the same, 0.28 mm layers and lightning infill | 2 h 41 min |

Lightning infill makes bases lighter but weaker inside; try one before printing them all.

## If the page is slow

A panel of 91 bases takes a few seconds to build. If the page says that the browser is not using the graphics card, turn
on graphics (or hardware) acceleration in the browser settings. **Shadows** under **Lights** start switched
off then, because they can take most of a minute on a big panel.

## Versions

The page shows its version next to the title, and **About** opens a box with links to this repository. `preset.json` and
`assembly_order.txt` record the version that made them. **Copy link** gives a link that starts with the version, and a link from another version opens with a note saying so.
Every change raises the last number by one, so
feedback can name the version it is about. Change `site/src/version.js` and `package.json` together.

## Publish it

Every push to `main` publishes `site/` to GitHub Pages, once `npm test` passes: see `.github/workflows/pages.yml`.
On the way, `tools/stamp.mjs` adds `?v=<commit>` to every link between the site's files, so a browser that
cached one release never runs its scripts with another's (GitHub Pages lets browsers keep scripts for a day).
To host it somewhere else, upload the contents of `site/` to any static host. Nothing needs building. The page does not
work when opened straight from disk (`file://`), because browsers block modules, workers and WebAssembly there.

## Work on it

| Command | What it does |
| --- | --- |
| `npm test` | runs all tests; takes two to three minutes, as it builds whole designs and checks that every STL is watertight |
| `npm run vendor` | copies the pinned libraries into `site/vendor/` after a version change |

`site/src/` holds the code. Everything except `app.js` is plain geometry with no browser dependencies, so the tests
run it under Node. `docs/spec.md` describes the design and every dimension.

To use the bases in another project, copy [docs/flower-base-spec.md](docs/flower-base-spec.md): one file with every
dimension, the fits and example code.

## Credits

The marks under a petal's foot (**Marks under petal feet**, under **Base › Advanced**) are cut in
[Bead](https://printago.io/bead) Medium Open by Printago, a font drawn for FDM printing, used under the SIL Open Font
License 1.1 (`site/src/footGlyphs.OFL.txt`). Bead is a Reserved Font Name of Printago, Inc.
