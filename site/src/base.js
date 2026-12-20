// The hex base: a cup open at the back, with cones, bolts, marks, pin sockets and the LED hole.
// Its shape is the same turned any of six ways; only the numbers on its plate say which way it goes.
import * as C from './constants.js';
import { digitsSection, footTextSection } from './digits.js';
import { pinCutter } from './pin.js';

const OVER = 1; // how far cutters run past the surface they open

const SIX = [0, 1, 2, 3, 4, 5];

const hexSection = (wasm, acrossFlats) =>
  new wasm.CrossSection([SIX.map(k => C.hexCorner(k, acrossFlats / Math.sqrt(3)))]);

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

// Marks recessed upward into a face at z = under, read from below (from behind the wall).
const digitsAt = (wasm, under, number, height, x, y, turn = 0) =>
  digitsSection(wasm, String(number), height, true).extrude(C.RECESS + OVER)
    .rotate([0, 0, turn]).translate([x, y, under - OVER]);
const upMark = (wasm, under, x, y) => {
  const s = C.UP_SIZE / 2;
  return new wasm.CrossSection([[[-s, -s], [s, -s], [0, s]]]).extrude(C.RECESS + OVER).translate([x, y, under - OVER]);
};

/** The numbers on the underside of a base's plate, read from behind: its own below the LED,
 *  an up mark above it, and by each face the number of the base that face meets, top toward it. */
function baseMarks(wasm, under, base) {
  return [upMark(wasm, under, 0, -C.BASE_NUM_Y), digitsAt(wasm, under, base.n, C.LABEL_H, 0, C.BASE_NUM_Y),
    ...base.neighbours.flatMap((n, k) => {
      if (n === null) return [];
      const a = 60 * k * Math.PI / 180;
      return [digitsAt(wasm, under, n, C.LABEL_H, C.LABEL_R * Math.cos(a), C.LABEL_R * Math.sin(a), 60 * k - 90)];
    })];
}

/** Cutters for the number (or type letter) under a petal's foot, and the up triangle beside it, sunk upward into its underside at z = under. */
export const plateMarks = (wasm, under, label, up = true) =>
  [...(up ? [upMark(wasm, under, C.UP_X, C.MARK_Y)] : []),
    footTextSection(wasm, String(label), C.NUM_H, true).extrude(C.RECESS + OVER).translate([C.NUM_X, C.MARK_Y, under - OVER])];

/** Every corner holds a pin hole; the top and bottom ones also a cleat post under it. */
const CORNERS = SIX.map(k => ({ at: C.hexCorner(k, C.PIN_R), post: k === C.CORNER.TOP || k === C.CORNER.BOTTOM }));
const SOCKET_SPARE = 0.5; // room past the end of a pin

const kept = new WeakMap(); // kernel -> the plain base of the design it is building

/** The base without numbers. Every numbered base is cut from this one. */
function plainBase(wasm, params) {
  const { hexSize: A, depth: D, clearance, ledHole } = params, key = [A, D, clearance, ledHole].join();
  if (kept.get(wasm)?.key === key) return kept.get(wasm).solid;
  const { Manifold } = wasm, under = D - C.PLATE;
  const solids = [
    hexPrism(wasm, A, 0, D).subtract(hexPrism(wasm, A - 2 * C.WALL, -OVER, under)),
    ...CORNERS.flatMap(({ at: [x, y], post: withPost }) => [post(wasm, C.BOSS_D, x, y, under - C.BOSS_H, under),
      ...(withPost ? [post(wasm, C.POST_D, x, y, 0, under)] : [])]),
    ...SIX.map(k => toFace(onFace(cone(wasm, true, 0), A / 2, C.CONE_U, C.CONE_Z), k)),
  ];
  // A pin hole in every corner, so a petal's pins go in turned any of six ways. None has a floor:
  // a pin cut long just goes further in. Over a post the hole opens into the wider pilot hole for the
  // cleat screw, a step that faces up when the base prints plate-down, so nothing overhangs.
  const floor = D - C.PIN_IN_BASE - SOCKET_SPARE;
  const cuts = [
    ...CORNERS.flatMap(({ at: [x, y], post: withPost }) => withPost
      ? [pinCutter(wasm, floor, D + OVER, clearance, D).translate([x, y, 0]), post(wasm, C.PILOT_D, x, y, -OVER, floor + 0.01)]
      : [pinCutter(wasm, under - C.BOSS_H - OVER, D + OVER, clearance, D).translate([x, y, 0])]),
    Manifold.cylinder(C.PLATE + 2 * OVER, ledHole / 2, ledHole / 2, 96).translate([0, 0, under - OVER]),
    ...SIX.flatMap(k => faceCuts(wasm, params, k)),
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

/**
 * When bases print with the open back on the bed (one solid), each post stands on the bed as a small ring round its
 * pilot hole, too small to stay stuck: it was knocked loose and gummed up the first layer. These spokes, low ribs
 * as thick as the minimum wall allows, run POST_SPOKES.reach out from each post, like a spider's web, so it holds to the bed (1.0.19). They
 * stay in the base, flush with its back. In the coordinates of buildBasePiece(members).
 */
export function postSpokes(wasm, params, members) {
  const { Manifold } = wasm, { count, reach } = C.POST_SPOKES, long = C.POST_D / 2 + reach;
  const wide = Math.max(C.POST_SPOKES.wide, params.minWall + 0.3), high = Math.max(C.POST_SPOKES.high, params.minWall + 0.3);
  const [cx, cy] = pieceMiddle(members);
  const spokes = Manifold.union(Array.from({ length: count }, (_, k) =>
    Manifold.cube([long, wide, high]).translate([0, -wide / 2, 0]).rotate([0, 0, 360 * k / count + 360 / count / 2])));
  const one = Manifold.union(CORNERS.filter(c => c.post).map(({ at: [x, y] }) => spokes.translate([x, y, 0])))
    .intersect(hexPrism(wasm, params.hexSize, 0, high))
    .subtract(Manifold.union(CORNERS.filter(c => c.post).map(({ at: [x, y] }) => post(wasm, C.PILOT_D, x, y, -OVER, high + OVER))));
  return Manifold.union(members.map(b => one.translate([b.x - cx, b.y - cy, 0])));
}

export const baseToPrint = (solid, depth) => solid.rotate([180, 0, 0]).translate([0, 0, depth]);

export const baseEnvelope = (wasm, params) => hexPrism(wasm, params.hexSize, 0, params.depth);

/** The middle of a piece: where its print and its place in the panel are measured from. */
export const pieceMiddle = members => [0, 1].map(k => members.reduce((s, b) => s + [b.x, b.y][k], 0) / members.length);

/**
 * Bases printed as one piece. Each joint inside the piece is solid wall, so its cones, bolt hole and nut
 * pocket go; its wire gap stays, so the LED cable still runs from base to base. `members` are bases from
 * the layout. The piece is centred on pieceMiddle, plate at z = depth like a single base.
 */
export function buildBasePiece(wasm, params, members, { marks = true } = {}) {
  const { Manifold } = wasm, A = params.hexSize, D = params.depth;
  if (members.length === 1) return buildBase(wasm, params, marks ? members[0] : null);
  const [cx, cy] = pieceMiddle(members), mine = new Set(members.map(b => b.n));
  const half = A / Math.sqrt(3) / 2; // half a face
  const pair = Manifold.union([hexPrism(wasm, A, 0, D), hexPrism(wasm, A, 0, D).translate([A, 0, 0])]);
  const fill = Manifold.cube([2 * C.WALL, 2 * half + 2, D]).translate([A / 2 - C.WALL, -half - 1, 0]).intersect(pair);
  const gap = Manifold.cube([2 * C.WALL + 2 * OVER, C.NOTCH_W, C.NOTCH_H + OVER]).translate([A / 2 - C.WALL - OVER, -C.NOTCH_W / 2, -OVER]);
  const solids = [], gaps = [];
  for (const b of members) {
    const at = [b.x - cx, b.y - cy, 0];
    solids.push(buildBase(wasm, params, marks ? b : null).translate(at));
    b.neighbours.forEach((n, k) => {
      if (n === null || n < b.n || !mine.has(n)) return;
      solids.push(toFace(fill, k).translate(at));
      gaps.push(toFace(gap, k).translate(at));
    });
  }
  return Manifold.union(solids).subtract(Manifold.union(gaps));
}
