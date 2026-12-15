// The pins hidden between a petal's foot and its base, three per petal, cut from 1.75 mm filament,
// and the cutters for their holes.
import { PIN_D, PIN_IN_BASE, PIN_IN_PETAL, PIN_SPOTS } from './constants.js';

/** Round pin section, grown by `grow` all round for a hole. */
export const pinSection = (wasm, grow = 0) => wasm.CrossSection.circle(PIN_D / 2 + grow, 32);

/** Upright at the origin. */
export const pinCutter = (wasm, z0, z1, clearance) =>
  pinSection(wasm, clearance).extrude(z1 - z0).translate([0, 0, z0]);

/** One cutter at each place where a base and a foot share a pin. */
export const pinCutters = (wasm, z0, z1, clearance) =>
  PIN_SPOTS.map(([x, y]) => pinCutter(wasm, z0, z1, clearance).translate([x, y, 0]));

const uprightPin = wasm => pinSection(wasm).extrude(PIN_IN_BASE + PIN_IN_PETAL).translate([0, 0, -PIN_IN_BASE]);

/** The three pins as they sit in a base: z = 0 is the front of the base's plate. */
export const pinsInPlace = wasm => wasm.Manifold.union(PIN_SPOTS.map(([x, y]) => uprightPin(wasm).translate([x, y, 0])));
