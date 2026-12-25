# Wall objects

Twenty sculpted pieces that fit the same hex bases as the petals from the [generator](../README.md). Each one sits over
one LED and glows from inside. They mix with each other and with the generator's tentacles in any order.

> **Print status, 24 December 2026:** plate 1 is printed, looks good and fits. The **geode** has not
> been printed. Plate 2 is on the printer, with no results yet. See the [print log](changelog.md#print-log).

**Plate 1**

| Object | Version | Height | Files |
| --- | --- | --- | --- |
| Unicorn horn | 1.0.0 | 86 mm | [STL](stl/unicorn-horn-1.0.0.stl) · [3MF](3mf/unicorn-horn-1.0.0.3mf) |
| Sea grass | 1.0.1 | 88 mm | [STL](stl/sea-grass-1.0.1.stl) · [3MF](3mf/sea-grass-1.0.1.3mf) |
| Barnacle | 1.0.1 | 49 mm | [STL](stl/barnacle-1.0.1.stl) · [3MF](3mf/barnacle-1.0.1.3mf) |
| Coral | 1.0.0 | 72 mm | [STL](stl/coral-1.0.0.stl) · [3MF](3mf/coral-1.0.0.3mf) |
| Quartz cluster | 1.0.1 | 86 mm | [STL](stl/quartz-cluster-1.0.1.stl) · [3MF](3mf/quartz-cluster-1.0.1.3mf) |
| Cut gem | 1.0.0 | 49 mm | [STL](stl/cut-gem-1.0.0.stl) · [3MF](3mf/cut-gem-1.0.0.3mf) |
| Geode | 1.0.1 | 48 mm | [STL](stl/geode-1.0.1.stl) · [3MF](3mf/geode-1.0.1.3mf) |
| Pipe coral | 1.0.1 | 70 mm | [STL](stl/pipe-coral-1.0.1.stl) · [3MF](3mf/pipe-coral-1.0.1.3mf) |
| Staghorn coral | 1.0.1 | 86 mm | [STL](stl/staghorn-coral-1.0.1.stl) · [3MF](3mf/staghorn-coral-1.0.1.3mf) |
| Bubble coral | 1.0.1 | 47 mm | [STL](stl/bubble-coral-1.0.1.stl) · [3MF](3mf/bubble-coral-1.0.1.3mf) |

**Plate 2, sea life.** Print these at 0.2 mm layers.

| Object | Version | Height | Files |
| --- | --- | --- | --- |
| Sea anemone | 1.0.0 | 63 mm | [STL](stl/sea-anemone-1.0.0.stl) · [3MF](3mf/sea-anemone-1.0.0.3mf) |
| Spiral shell | 1.0.0 | 83 mm | [STL](stl/spiral-shell-1.0.0.stl) · [3MF](3mf/spiral-shell-1.0.0.3mf) |
| Sponge cluster | 1.0.0 | 66 mm | [STL](stl/sponge-cluster-1.0.0.stl) · [3MF](3mf/sponge-cluster-1.0.0.3mf) |
| Octopus | 1.0.0 | 62 mm | [STL](stl/octopus-1.0.0.stl) · [3MF](3mf/octopus-1.0.0.3mf) |
| Giant clam | 1.0.0 | 46 mm | [STL](stl/giant-clam-1.0.0.stl) · [3MF](3mf/giant-clam-1.0.0.3mf) |
| Brain coral | 1.0.0 | 49 mm | [STL](stl/brain-coral-1.0.0.stl) · [3MF](3mf/brain-coral-1.0.0.3mf) |
| Feather duster worms | 1.0.0 | 74 mm | [STL](stl/feather-duster-worms-1.0.0.stl) · [3MF](3mf/feather-duster-worms-1.0.0.3mf) |
| Sea urchin | 1.0.0 | 56 mm | [STL](stl/sea-urchin-1.0.0.stl) · [3MF](3mf/sea-urchin-1.0.0.3mf) |
| Upside-down jellyfish | 1.0.0 | 58 mm | [STL](stl/upside-down-jellyfish-1.0.0.stl) · [3MF](3mf/upside-down-jellyfish-1.0.0.3mf) |
| Seahorse | 1.0.0 | 85 mm | [STL](stl/seahorse-1.0.0.stl) · [3MF](3mf/seahorse-1.0.0.3mf) |

## What is here

- [RULES.md](RULES.md): what every object must do, and what tends to work. Start here for a new object.
- [SPEC.md](SPEC.md): the dimensions they share, the numbers for each object, and how to check one.
- [changelog.md](changelog.md): what changed in each version, the print log and feedback from the prints.
- `stl/` and `3mf/`: the current files, foot down on the bed. The 3MF files also set 3 walls and 15% infill.
- `source/`: the editable models, in Partdown, the text format of Claude's 3D Builds. `bud.part.txt` is the sea grass
  and `horn.part.txt` the unicorn horn; their names are older than the shapes. `main.asm.txt` lays out plate 1 and
  `plate-2.main.asm.txt` plate 2; rename that one to `main.asm.txt` to build it.
- `checks/`: Python scripts that look for floating regions, thin walls and a blocked light path in an STL.
- `archive/`: earlier versions, kept so a print can be matched to the file it came from.

## Print one

Print it foot down, without supports. The walls are about two passes of a 0.4 mm nozzle, so look through the layer
preview for gaps before you start. For the slim ones (staghorn coral, unicorn horn, coral, quartz cluster, sea grass,
spiral shell, seahorse, feather duster worms) use a brim and slow down near the top. That advice has
not been tested on a printer yet.
