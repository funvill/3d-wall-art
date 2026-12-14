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

// A label's place along its face; the wire gap below it shares it.
const labelU = k => (faceIsPeg(k) ? -C.LABEL_U : C.LABEL_U);

function faceCuts(wasm, params, k) {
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
  // Wire gap, open at the back. Like the label it swaps sides between peg and socket
  // faces, so the gaps of two joined bases always line up.
  cuts.push(Manifold.cube([C.WALL + 2 * OVER, C.NOTCH_W, C.NOTCH_H + OVER])
    .translate([inside - OVER, labelU(k) - C.NOTCH_W / 2, -OVER]));
  return cuts.map(c => toFace(c, k));
}

function faceLabel(wasm, params, k, number) {
  const text = digitsSection(wasm, String(number), C.LABEL_H).extrude(C.LABEL_RECESS + OVER);
  return toFace(onFace(text, params.hexSize / 2 - C.LABEL_RECESS, labelU(k), C.LABEL_Z), k);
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

const kept = new WeakMap(); // kernel -> the plain base of the design it is building

/** The base without numbers. Every numbered base is cut from this one. */
function plainBase(wasm, params) {
  const { hexSize: A, depth: D, clearance, ledHole } = params, key = [A, D, clearance, ledHole].join();
  if (kept.get(wasm)?.key === key) return kept.get(wasm).solid;
  const { Manifold } = wasm, under = D - C.PLATE;
  const solids = [
    hexPrism(wasm, A, 0, D).subtract(hexPrism(wasm, A - 2 * C.WALL, -OVER, under)),
    ...C.PIN_SPOTS.map(([x, y]) => post(wasm, C.BOSS_D, x, y, under - C.BOSS_H, under)),
    post(wasm, C.POST_D, 0, C.POST_Y, 0, under),
    ...[0, 2, 4].map(k => toFace(onFace(cone(wasm, true, 0), A / 2, C.CONE_U, C.CONE_Z), k)),
  ];
  const cuts = [
    ...pinCutters(wasm, under - C.BOSS_H - OVER, D + OVER, clearance),
    Manifold.cylinder(C.PLATE + 2 * OVER, ledHole / 2, ledHole / 2, 96).translate([0, 0, under - OVER]),
    post(wasm, C.PILOT_D, 0, C.POST_Y, -OVER, C.PILOT_DEPTH),
    ...plateMarks(wasm, under, null),
    ...[0, 1, 2, 3, 4, 5].flatMap(k => faceCuts(wasm, params, k)),
  ];
  const solid = Manifold.union(solids).subtract(Manifold.union(cuts));
  solid.numTri(); // work it out now, once
  kept.set(wasm, { key, solid });
  return solid;
}

export function buildBase(wasm, params, base) {
  const plain = plainBase(wasm, params);
  if (base === null || !params.numbers) return plain;
  return plain.subtract(wasm.Manifold.union([
    ...plateMarks(wasm, params.depth - C.PLATE, base.n).slice(1),
    ...base.neighbours.flatMap((n, k) => (n === null ? [] : [faceLabel(wasm, params, k, n)])),
  ]));
}

export const baseToPrint = (solid, depth) => solid.rotate([180, 0, 0]).translate([0, 0, depth]);

export const baseEnvelope = (wasm, params) => hexPrism(wasm, params.hexSize, 0, params.depth);
