// The pins hidden between a petal's foot and its base, three per petal, cut from 1.75 mm filament,
// and the cutters for their holes.
import { PIN_D, PIN_HOLE_EXTRA, PIN_IN_BASE, PIN_IN_PETAL, PIN_MOUTH, PIN_SPOTS } from './constants.js';

/** Round pin section. */
const pinSection = wasm => wasm.CrossSection.circle(PIN_D / 2, 32);

/**
 * A pin hole, upright at the origin, from z0 to z1. The hole is PIN_HOLE_EXTRA wider all round than `clearance`
 * asks, since a small hole prints undersize. `mouth` is the height of the face that lies on the bed when the part
 * prints: there the hole widens by PIN_MOUTH at 45°, so its first-layer loop is big enough to stick instead of being
 * knocked loose, the squish of the first layer does not close it, and the pin finds its way in (1.0.19).
 */
export function pinCutter(wasm, z0, z1, clearance, mouth) {
  const r = PIN_D / 2 + clearance + PIN_HOLE_EXTRA;
  const bore = wasm.CrossSection.circle(r, 32).extrude(z1 - z0).translate([0, 0, z0]);
  if (mouth === undefined) return bore;
  const out = 1, cone = wasm.Manifold.cylinder(PIN_MOUTH + out, r + PIN_MOUTH + out, r, 32); // wide end `out` past the face
  const up = mouth <= (z0 + z1) / 2; // the hole runs up from its mouth
  return bore.add(up ? cone.translate([0, 0, mouth - out]) : cone.mirror([0, 0, 1]).translate([0, 0, mouth + out]));
}

/** One cutter at each place where a base and a foot share a pin. */
export const pinCutters = (wasm, z0, z1, clearance, mouth) =>
  PIN_SPOTS.map(([x, y]) => pinCutter(wasm, z0, z1, clearance, mouth).translate([x, y, 0]));

const uprightPin = wasm => pinSection(wasm).extrude(PIN_IN_BASE + PIN_IN_PETAL).translate([0, 0, -PIN_IN_BASE]);

/** The three pins as they sit in a base: z = 0 is the front of the base's plate. */
export const pinsInPlace = wasm => wasm.Manifold.union(PIN_SPOTS.map(([x, y]) => uprightPin(wasm).translate([x, y, 0])));
