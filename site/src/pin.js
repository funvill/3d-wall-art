// The keyed pin that joins a petal to its base, and the cutter for its sockets.
import { PIN_D, PIN_FLAT, PIN_IN_BASE, PIN_IN_PETAL, COLLAR_D, COLLAR_T } from './constants.js';

/** A disc with everything above y = flat removed. */
function flattenedDisc(wasm, radius, flat) {
  const { CrossSection } = wasm;
  const keep = CrossSection.square([4 * radius, 2 * radius]).translate([-2 * radius, flat - 2 * radius]);
  return CrossSection.circle(radius, 64).intersect(keep);
}

/** D-shaped pin section, grown by `grow` all round for a socket. */
export const pinSection = (wasm, grow = 0) => flattenedDisc(wasm, PIN_D / 2 + grow, PIN_FLAT + grow);

/** Upright at the origin, flat toward +Y. */
export const pinCutter = (wasm, z0, z1, clearance) =>
  pinSection(wasm, clearance).extrude(z1 - z0).translate([0, 0, z0]);

/** Pin as it sits in a base: z = 0 is the front of the base's plate. */
export function pinInPlace(wasm, lift) {
  const shaft = pinSection(wasm).extrude(PIN_IN_BASE + lift + PIN_IN_PETAL).translate([0, 0, -PIN_IN_BASE]);
  return shaft.add(flattenedDisc(wasm, COLLAR_D / 2, PIN_FLAT).extrude(COLLAR_T));
}

/** Pin lying on its flat, ready to print. */
export const buildPin = (wasm, lift) =>
  pinInPlace(wasm, lift).rotate([-90, 0, 0]).translate([0, 0, PIN_FLAT]);
