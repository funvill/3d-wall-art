// The hex base: a cup open at the back, with cones, bolts, marks, pin sockets and the LED hole.
// Its shape is the same turned any of six ways; only the numbers on its plate say which way it goes.
import * as C from './constants.js';
import { digitsSection } from './digits.js';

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

// A second bolt only fits above the first once the cup is deep enough.
export const boltHeights = depth =>
  depth >= 26 ? [C.BOLT_Z1, depth - 7] : [C.BOLT_Z1];

function cone(wasm, outer, grow) {
  const r0 = C.CONE_BASE_D / 2 + grow, r1 = C.CONE_TIP_D / 2 + grow, h = C.CONE_H + grow;
  const { Manifold } = wasm;
  // The short stub overlaps the wall (peg) or runs past it (socket).
  return Manifold.cylinder(h, r0, r1, 48).add(Manifold.cylinder(OVER, r0, r0, 48).translate([0, 0, -OVER]))
    .rotate([outer ? 0 : 180, 0, 0]);
}

// Every face is the same, so a base fits its neighbours turned any of six ways:
// a cone socket at u = +7 takes the peg at u = −7 of whichever face it meets.
function faceCuts(wasm, params, k) {
  const { Manifold } = wasm;
  const outside = params.hexSize / 2, inside = outside - C.WALL, cuts = [];
  for (const z of boltHeights(params.depth)) {
    const r = C.BOLT_D / 2;
    cuts.push(onFace(Manifold.cylinder(C.WALL + 2 * OVER, r, r, 32), inside - OVER, 0, z));
    // corners at 90 degrees: one corner points toward +Z
    cuts.push(onFace(hexSection(wasm, C.NUT_AF).extrude(C.NUT_DEPTH + OVER), inside - OVER, 0, z));
  }
  cuts.push(onFace(cone(wasm, false, params.clearance), outside, -C.CONE_U, C.CONE_Z));
  // Wire gap, open at the back, in the middle of the face, so the gaps of two joined bases line up.
  cuts.push(Manifold.cube([C.WALL + 2 * OVER, C.NOTCH_W, C.NOTCH_H + OVER])
    .translate([inside - OVER, -C.NOTCH_W / 2, -OVER]));
  return cuts.map(c => toFace(c, k));
}

const digitsAt = (wasm, under, number, x, y, turn = 0) =>
  digitsSection(wasm, String(number), C.LABEL_H, true).extrude(C.RECESS + OVER)
    .rotate([0, 0, turn]).translate([x, y, under - OVER]);

/** The numbers on the underside of a base's plate, read from behind: its own below the LED,
 *  an up mark above it, and by each face the number of the base that face meets, top toward it. */
function baseMarks(wasm, under, base) {
  const s = C.UP_SIZE / 2;
  const up = new wasm.CrossSection([[[-s, -s], [s, -s], [0, s]]]).extrude(C.RECESS + OVER).translate([0, -C.BASE_NUM_Y, under - OVER]);
  return [up, digitsAt(wasm, under, base.n, 0, C.BASE_NUM_Y),
    ...base.neighbours.flatMap((n, k) => {
      if (n === null) return [];
      const a = 60 * k * Math.PI / 180;
      return [digitsAt(wasm, under, n, C.LABEL_R * Math.cos(a), C.LABEL_R * Math.sin(a), 60 * k - 90)];
    })];
}

/** Cutters for the up triangle and the number under a petal's foot, sunk upward into a face at z = under. */
export function plateMarks(wasm, under, number) {
  const h = C.RECESS + OVER;
  const s = C.UP_SIZE / 2;
  const up = new wasm.CrossSection([[[-s, -s], [s, -s], [0, s]]]).extrude(h).translate([C.UP_X, C.MARK_Y, under - OVER]);
  if (number === null) return [up];
  const text = digitsSection(wasm, String(number), C.NUM_H, true).extrude(h);
  return [up, text.translate([C.NUM_X, C.MARK_Y, under - OVER])];
}

/** The six corners, turned copies of where a petal's pins go. */
const corners = r => [0, 1, 2, 3, 4, 5].map(k => [r * Math.cos((30 + 60 * k) * Math.PI / 180), r * Math.sin((30 + 60 * k) * Math.PI / 180)]);
const PIN_R = Math.hypot(...C.PIN_SPOTS[0]);
// Cleat posts only in the top and bottom corners: a base in the cleat row has one of them on top.
const POST_CORNERS = [1, 4];
const SOCKET_SPARE = 0.5; // room past the end of a pin
/** A 45° cone from radius r0 at z0, narrowing downward (toward the back) to radius r1. */
const taper = (wasm, x, y, z0, r0, r1) =>
  wasm.Manifold.cylinder(r0 - r1, r1, r0, 48).translate([x, y, z0 - (r0 - r1)]);

const kept = new WeakMap(); // kernel -> the plain base of the design it is building

/** The base without numbers. Every numbered base is cut from this one. */
function plainBase(wasm, params) {
  const { hexSize: A, depth: D, clearance, ledHole } = params, key = [A, D, clearance, ledHole].join();
  if (kept.get(wasm)?.key === key) return kept.get(wasm).solid;
  const { Manifold } = wasm, under = D - C.PLATE;
  const corner = corners(PIN_R), posts = POST_CORNERS.map(k => corner[k]);
  const solids = [
    hexPrism(wasm, A, 0, D).subtract(hexPrism(wasm, A - 2 * C.WALL, -OVER, under)),
    ...corner.map(([x, y]) => post(wasm, C.BOSS_D, x, y, under - C.BOSS_H, under)),
    // Under a pin socket, so nothing overhangs it: the boss narrows into the post by a 45° cone.
    ...posts.flatMap(([x, y]) => [post(wasm, C.POST_D, x, y, 0, under),
      ...(C.BOSS_D > C.POST_D ? [taper(wasm, x, y, under - C.BOSS_H, C.BOSS_D / 2, C.POST_D / 2)] : [])]),
    ...[0, 1, 2, 3, 4, 5].map(k => toFace(onFace(cone(wasm, true, 0), A / 2, C.CONE_U, C.CONE_Z), k)),
  ];
  // A pin hole in every corner, so a petal's pins go in turned any of six ways. None has a floor:
  // a pin cut long just goes further in. Over a post the hole runs on into the screw's pilot
  // hole; if the pin hole is the wider, it narrows into it by a 45° cone, so nothing overhangs.
  const sr = C.PIN_D / 2 + clearance, floor = D - C.PIN_IN_BASE - SOCKET_SPARE, pr = C.PILOT_D / 2;
  const socket = ([x, y]) => post(wasm, 2 * sr, x, y, under - C.BOSS_H - OVER, D + OVER);
  const postSocket = ([x, y]) => Manifold.union([
    post(wasm, 2 * sr, x, y, floor, D + OVER),
    ...(sr > pr ? [taper(wasm, x, y, floor, sr, pr)] : []),
    post(wasm, C.PILOT_D, x, y, -OVER, floor - Math.max(0, sr - pr) + 0.01),
  ]);
  const cuts = [
    ...corner.map((c, k) => (POST_CORNERS.includes(k) ? postSocket(c) : socket(c))),
    Manifold.cylinder(C.PLATE + 2 * OVER, ledHole / 2, ledHole / 2, 96).translate([0, 0, under - OVER]),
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
  return plain.subtract(wasm.Manifold.union(baseMarks(wasm, params.depth - C.PLATE, base)));
}

export const baseToPrint = (solid, depth) => solid.rotate([180, 0, 0]).translate([0, 0, depth]);

export const baseEnvelope = (wasm, params) => hexPrism(wasm, params.hexSize, 0, params.depth);
