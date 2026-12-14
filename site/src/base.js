// The hex base: a cup open at the back, with cones, bolts, marks, pin sockets and the LED hole.
import * as C from './constants.js';
import { faceIsPeg } from './hexgrid.js';
import { digitsSection } from './digits.js';
import { pinCutters } from './pin.js';

const OVER = 1; // how far cutters run past the surface they open

function hexSection(wasm, acrossFlats, phase = 30) {
  const r = acrossFlats / Math.sqrt(3);
  const pts = [0, 1, 2, 3, 4, 5].map(i => {
    const a = (phase + 60 * i) * Math.PI / 180;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  return new wasm.CrossSection([pts]);
}

export const hexPrism = (wasm, acrossFlats, z0, z1) =>
  hexSection(wasm, acrossFlats).extrude(z1 - z0).translate([0, 0, z0]);

const post = (wasm, d, x, y, z0, z1) =>
  wasm.Manifold.cylinder(z1 - z0, d / 2, d / 2, 48).translate([x, y, z0]);

// Face features are built on face 0 (normal +X) and turned to face k. There a
// section's x runs along u, its y along z, and extrusion goes outward from x = x0.
const onFace = (solid, x0, u, z) => solid.transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, x0, u, z, 1]);
const toFace = (solid, k) => solid.rotate([0, 0, 60 * k]);

export const boltHeights = depth =>
  depth >= 20 ? [C.BOLT_Z1, Math.min(depth - 8, 14)] : [C.BOLT_Z1];

function cone(wasm, outer, grow) {
  const r0 = C.CONE_BASE_D / 2 + grow, r1 = C.CONE_TIP_D / 2 + grow, h = C.CONE_H + grow;
  const { Manifold } = wasm;
  // The short stub overlaps the wall (peg) or runs past it (socket).
  return Manifold.cylinder(h, r0, r1, 48).add(Manifold.cylinder(OVER, r0, r0, 48).translate([0, 0, -OVER]))
    .rotate([outer ? 0 : 180, 0, 0]);
}

function faceCuts(wasm, params, k, label) {
  const { Manifold } = wasm;
  const outside = params.hexSize / 2, inside = outside - C.WALL;
  const peg = faceIsPeg(k), cuts = [];
  for (const z of boltHeights(params.depth)) {
    const r = C.BOLT_D / 2;
    cuts.push(onFace(Manifold.cylinder(C.WALL + 2 * OVER, r, r, 32), inside - OVER, 0, z));
    if (!peg) // corners at 90 degrees: one corner points toward +Z
      cuts.push(onFace(hexSection(wasm, C.NUT_AF).extrude(C.NUT_DEPTH + OVER), inside - OVER, 0, z));
  }
  if (!peg) cuts.push(onFace(cone(wasm, false, params.clearance), outside, -C.CONE_U, C.CONE_Z));
  const labelU = peg ? -C.LABEL_U : C.LABEL_U;
  if (label !== null) {
    const text = digitsSection(wasm, String(label), C.LABEL_H).extrude(C.LABEL_RECESS + OVER);
    cuts.push(onFace(text, outside - C.LABEL_RECESS, labelU, C.LABEL_Z));
  }
  // Wire gap, open at the back. Like the label it swaps sides between peg and socket
  // faces, so the gaps of two joined bases always line up.
  cuts.push(Manifold.cube([C.WALL + 2 * OVER, C.NOTCH_W, C.NOTCH_H + OVER])
    .translate([inside - OVER, labelU - C.NOTCH_W / 2, -OVER]));
  return cuts.map(c => toFace(c, k));
}

/** Cutters for the up triangle and the number, sunk upward into a face at z = under. */
export function plateMarks(wasm, under, number) {
  const h = C.RECESS + OVER;
  const s = C.UP_SIZE / 2;
  const up = new wasm.CrossSection([[[-s, -s], [s, -s], [0, s]]]).extrude(h).translate([C.UP_X, C.MARK_Y, under - OVER]);
  if (number === null) return [up];
  const text = digitsSection(wasm, String(number), C.NUM_H, true).extrude(h);
  return [up, text.translate([C.NUM_X, C.MARK_Y, under - OVER])];
}

export function buildBase(wasm, params, base) {
  const { Manifold } = wasm;
  const A = params.hexSize, D = params.depth, under = D - C.PLATE;
  const numbered = base !== null && params.numbers;
  const shell = hexPrism(wasm, A, 0, D).subtract(hexPrism(wasm, A - 2 * C.WALL, -OVER, under));
  const solids = [
    shell,
    ...C.PIN_SPOTS.map(([x, y]) => post(wasm, C.BOSS_D, x, y, under - C.BOSS_H, under)),
    post(wasm, C.POST_D, 0, C.POST_Y, 0, under),
    ...[0, 2, 4].map(k => toFace(onFace(cone(wasm, true, 0), A / 2, C.CONE_U, C.CONE_Z), k)),
  ];
  const cuts = [
    ...pinCutters(wasm, under - C.BOSS_H - OVER, D + OVER, params.clearance),
    Manifold.cylinder(C.PLATE + 2 * OVER, params.ledHole / 2, params.ledHole / 2, 96).translate([0, 0, under - OVER]),
    post(wasm, C.PILOT_D, 0, C.POST_Y, -OVER, C.PILOT_DEPTH),
    ...plateMarks(wasm, under, numbered ? base.n : null),
    ...[0, 1, 2, 3, 4, 5].flatMap(k => faceCuts(wasm, params, k, numbered ? base.neighbours[k] : null)),
  ];
  return Manifold.union(solids).subtract(Manifold.union(cuts));
}

export const baseToPrint = (solid, depth) => solid.rotate([180, 0, 0]).translate([0, 0, depth]);

export const baseEnvelope = (wasm, params) => hexPrism(wasm, params.hexSize, 0, params.depth);
