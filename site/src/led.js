// The LED that clips into each base, modelled from the real one. It is bought, not
// printed: the generator draws it and uses it to check that everything leaves it room.
import * as C from './constants.js';

/** The two parts of the LED, with z = 0 at the front of the box and the wires along x. */
export function buildLed(wasm) {
  const { Manifold, CrossSection } = wasm;
  const rod = (d, z0, z1, x = 0, y = 0) => Manifold.cylinder(z1 - z0, d / 2, d / 2, 64).translate([x, y, z0]);
  const [w, h, t] = C.LED_BOX, ear = C.LED_EAR, [clip0, clip1] = C.LED_CLIP_Z, [wl, ww, wt] = C.LED_WIRE;
  const box = CrossSection.square([w - 4, h - 4], true).offset(2, 'Round', 2, 32).extrude(t).translate([0, 0, -t]);
  const ears = [1, -1].map(s => {
    const reach = ear.y - h / 2 + 1; // runs back into the box
    return rod(ear.d, ear.z, ear.z + ear.t, 0, s * ear.y)
      .add(Manifold.cube([ear.d, reach, ear.t], true).translate([0, s * (ear.y - reach / 2), ear.z + ear.t / 2]))
      .subtract(rod(ear.hole, ear.z - 1, ear.z + ear.t + 1, 0, s * ear.y));
  });
  const tabs = rod(C.LED_CLIP_D, clip0, clip1).intersect(Manifold.cube([20, 5, 20], true));
  const wires = Manifold.cube([w + 2 * wl, ww, wt], true).translate([0, 0, 2 + wt / 2 - t]);
  const r = C.LED_LENS_D / 2;
  return {
    body: Manifold.union([box, ...ears, rod(C.LED_NECK_D, -1, clip1), tabs, wires]).subtract(rod(C.LED_LENS_D, clip1 - 1, clip1 + 1)),
    lens: rod(C.LED_LENS_D, clip1 - 1, C.LED_LENS_TOP - r).add(Manifold.sphere(r, 64).translate([0, 0, C.LED_LENS_TOP - r])),
  };
}

/** Height of the LED's z = 0 above the front of a base: its box rests against the back of the plate. */
export const LED_Z = -C.PLATE;

/** The whole LED as one solid, where z = 0 is the front of the base. */
export function ledInPlace(wasm) {
  const { body, lens } = buildLed(wasm);
  return body.add(lens).translate([0, 0, LED_Z]);
}

/** Space a petal leaves free in and above its foot (foot standing on z = 0). */
export function ledRoom(wasm, footT) {
  const { Manifold } = wasm, well = C.LED_WELL_D / 2, r = C.LED_LENS_D / 2 + C.LED_CLEAR;
  const dome = LED_Z + C.LED_LENS_TOP - C.LED_LENS_D / 2; // middle of the round end
  // The well closes in again above the foot, steeply enough to print without supports.
  return Manifold.cylinder(footT + 1, well, well, 96).translate([0, 0, -1])
    .add(Manifold.cylinder(1.2 * well, well, 0, 96).translate([0, 0, footT]))
    .add(Manifold.cylinder(dome, r, r, 64)).add(Manifold.sphere(r, 32).translate([0, 0, dome]));
}

/** The same, with a point on top: inside a horn the round end would be a ceiling too flat to print. */
export function ledRoomPointed(wasm, footT) {
  const r = (C.LED_LENS_D / 2 + C.LED_CLEAR) / Math.SQRT2, dome = LED_Z + C.LED_LENS_TOP - C.LED_LENS_D / 2;
  return ledRoom(wasm, footT).add(wasm.Manifold.cylinder(r, r, 0, 64).translate([0, 0, dome + r]));
}
