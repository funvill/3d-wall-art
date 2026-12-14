// The keyed pin hidden between a petal's foot and its base, and the cutter for its sockets.
import { PIN_D, PIN_FLAT, PIN_IN_BASE, PIN_IN_PETAL } from './constants.js';

/** D-shaped pin section, grown by `grow` all round for a socket. */
export function pinSection(wasm, grow = 0) {
  const { CrossSection } = wasm;
  const radius = PIN_D / 2 + grow, flat = PIN_FLAT + grow;
  const keep = CrossSection.square([4 * radius, 2 * radius]).translate([-2 * radius, flat - 2 * radius]);
  return CrossSection.circle(radius, 64).intersect(keep);
}

/** Upright at the origin, flat toward +Y. */
export const pinCutter = (wasm, z0, z1, clearance) =>
  pinSection(wasm, clearance).extrude(z1 - z0).translate([0, 0, z0]);

/** Pin as it sits in a base: z = 0 is the front of the base's plate. */
export const pinInPlace = wasm =>
  pinSection(wasm).extrude(PIN_IN_BASE + PIN_IN_PETAL).translate([0, 0, -PIN_IN_BASE]);

/** Pin lying on its flat, ready to print. */
export const buildPin = wasm => pinInPlace(wasm).rotate([-90, 0, 0]).translate([0, 0, PIN_FLAT]);
