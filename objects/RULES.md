# Rules for wall objects

Use these for every new object. **Rules** are requirements: an object that breaks one is not finished. **Suggestions**
are what has worked or been asked for so far; break one when the shape is better for it. The numbers are in
[SPEC.md](SPEC.md).

When a print teaches us something, add it to the [changelog](changelog.md) first, then change the rule here and say
which print it came from.

## Rules

### It fits the wall

- **R1. Same foot.** Keep the shared hex foot, LED hole and three pin holes exactly as in the spec, so any object fits any
  base.
- **R2. Stay in its cell.** Nothing reaches past the foot's hexagon at any height, in any of the six ways the object can
  be turned. Neighbours must never touch.

### It looks right

- **R3. Not symmetrical.** The six ways to turn it must look different from each other, so repeats do not show.
- **R4. Readable at a glance.** You can tell what it is from across the room, without the name.
- **R5. Nothing sharp.** Tips within reach are rounded or have a small flat, about 1.5 to 2 mm wide.

### It glows

- **R6. Hollow, with thin walls.** Aim for 0.85 to 0.95 mm. Go thicker only where strength needs it, and write down where
  and why.
- **R7. The LED can see the top.** Leave a straight, open path from the LED hole to just under the skin of the highest
  point, at least 2 mm wide. Do the same for as many other tips as fit.
- **R8. The top stays closed.** Light shines through a thin skin, never through a hole.

### It prints

- **R9. No supports, inside or outside,** printed foot down.
- **R10. Nothing starts in mid-air.** No part of a layer may appear with nothing under it. Look inside the hollow too:
  that is where all but the geode's were.
- **R11. Gentle slopes.** Up to 45° from upright outside and 55° inside. Small patches may go to 60°.
- **R12. Short bridges.** No flat ceiling spans more than 10 mm.
- **R13. The slicer has the last word.** Slice it with supports off and read every warning before calling it printable.

### It is recorded

- **R14. Test what is slim.** Estimate a 20 N (about 2 kg) sideways push near the tip of anything slender, in PLA. It must
  hold twice that. If it does not, thicken the root; do not lower the target.
- **R15. Version it.** Every change to a shape gets a new version, new files and a changelog entry. Never replace a file
  that has been printed.

## Suggestions

### Style

- **S1. Sea life:** soft joins that melt together, rounded rims, winding ribs, dimples, small buds and bumps. Avoid
  hard creases. Aim for the natural sea floor (coral, sea plants, sponges, vents, rock), not office aquarium ornaments
  such as turtles, treasure chests or whale tails.
- **S2. Crystals and gems:** the opposite. Crisp flat facets, uneven sizes, and a rough rock base.
- **S3. Two sizes of detail.** One bold shape for across the room, and texture for up close.
- **S4. Dress the base.** Roots, polyps, small stones or sand look better than a bare foot.
- **S5. Mix heights** between about 45 and 90 mm across a set.
- **S6. Plain broad leaves and petals were dropped** from this set. The corals, gems and grass were preferred.
- **S7. Little endings help.** The small blooms on the staghorn's prongs were asked for, and suit slim tips.

### Shape

- **S8. Straighten before you thicken.** A gentle lean keeps the light path open; a tight curl blocks it.
- **S9. Make the hollow follow the outside,** so walls stay even and lumps do not turn into dark solid spots.
- **S10. Thicken only the root** of a slim part, and taper to the thin wall above it.
- **S11. Point the ceilings.** End a hollow in a cone or a slope, not a flat roof.
- **S12. Small sloped ribs inside** hold up a ceiling that would start in mid-air. They may show as faint lines when lit.
- **S13. Seat small parts deep.** Sink a crystal or bud at least 0.5 mm into the wall it grows from, but not through it.
- **S14. Solid tips stay dark.** Keep blooms and buds small, or hollow them.

### Working method

- **S15. Save early.** Share a rough version first, then refine it.
- **S16. Check the exact file you will print,** not only the model it came from.
- **S17. Check each variation.** The inside ribs are placed for variation 1. Other variation numbers can bring floating
  spots back.
- **S18. Print the hardest one first.** If it works, the rest should be easier.

## Checklist for a new object

1. Say in one sentence what it is and which style it follows.
2. Start from the shared foot in the spec.
3. Shape the outside, then hollow it.
4. Check the cell, walls, light path, slopes and floating regions, as in the [spec](SPEC.md#checks).
5. Estimate the strength of anything slim.
6. Slice it without supports and clear the warnings.
7. Save the STL, 3MF and source as version 1.0.0, and add it to the README, spec and changelog.
8. Print it and write down what happened.
