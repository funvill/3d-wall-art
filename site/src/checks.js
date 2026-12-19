// Design checks. They only report: nothing here changes the design.
import { WALL, PLATE, NUT_DEPTH, CONE_H, RECESS } from './constants.js';
import { baseEnvelope } from './base.js';
import { rows } from './hexgrid.js';
import { ledInPlace } from './led.js';
import { toTriangles } from './kernel.js';
import { boxTree, surfaceBelow } from './rays.js';

const TOUCH_VOLUME = 0.01; // mm³, ignores numerical dust
const NEAR_GAP = 0.4;      // mm
const SAMPLE_SPACING = 3;  // mm, for the insertion-order rays
const MAX_SAMPLES = 300;

const boxesWithin = (a, b, gap, axes = [0, 1, 2]) =>
  axes.every(i => a.min[i] - gap <= b.max[i] && b.min[i] - gap <= a.max[i]);

const overlaps = (a, b) => // boxes that only touch, like a foot on its base, cannot overlap
  boxesWithin(a.boundingBox(), b.boundingBox(), -1e-4) && a.intersect(b).volume() > TOUCH_VOLUME;

export function pairKind(a, b) {
  if (!boxesWithin(a.boundingBox(), b.boundingBox(), NEAR_GAP)) return null;
  if (a.minGap(b, NEAR_GAP) >= NEAR_GAP) return null; // much the quickest answer, and the usual one
  return overlaps(a, b) ? 'clash' : 'near';
}

export function findClashes(wasm, params, lay, plans, pieces) {
  const pairs = [], baseHits = [];
  const envelope = baseEnvelope(wasm, params), led = ledInPlace(wasm).translate([0, 0, params.depth]);
  const bases = lay.bases.map(b => [envelope, led].map(s => s.translate([b.x, b.y, 0])));
  plans.forEach((p, i) => {
    const { world } = pieces[i];
    for (let j = i + 1; j < plans.length; j++) {
      const kind = pairKind(world, pieces[j].world);
      if (kind) pairs.push({ a: p.n, b: plans[j].n, kind });
    }
    lay.bases.forEach((b, j) => {
      if (bases[j].some(part => overlaps(world, part))) baseHits.push({ petal: p.n, base: b.n });
    });
  });
  return { pairs, baseHits };
}

/** Points spread over a surface, closer than SAMPLE_SPACING, at most MAX_SAMPLES of them. */
function samplePoints({ positions: v, indices }) {
  const all = [], corner = (t, c) => 3 * indices[t + c];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [corner(t, 0), corner(t, 1), corner(t, 2)];
    const side = (p, q) => Math.hypot(v[p] - v[q], v[p + 1] - v[q + 1], v[p + 2] - v[q + 2]);
    const n = Math.ceil(Math.max(side(a, b), side(b, c), side(c, a)) / SAMPLE_SPACING);
    for (let i = 0; i < n; i++)
      for (let j = 0; i + j < n; j++) {
        const s = (i + 1 / 3) / n, r = (j + 1 / 3) / n, q = 1 - s - r;
        all.push([0, 1, 2].map(k => q * v[a + k] + s * v[b + k] + r * v[c + k]));
      }
  }
  const stride = Math.max(1, all.length / MAX_SAMPLES), out = [];
  for (let s = 0; s < all.length; s += stride) out.push(all[Math.floor(s)]);
  return out;
}

/**
 * Order in which petals can be pushed straight down onto their bases.
 * items: { n, ring, world }[]. Petals that block each other come back in `stuck`.
 */
export function insertionOrder(items) {
  const info = items.map(it => {
    const mesh = toTriangles(it.world);
    return { ...it, box: it.world.boundingBox(), tree: boxTree(mesh), points: samplePoints(mesh) };
  });
  const isOver = (x, y) => boxesWithin(x.box, y.box, 0, [0, 1]) && x.points.some(p => surfaceBelow(y.tree, ...p));

  const stuck = new Set();
  const waitsFor = new Map(info.map(x => [x.n, new Set()]));
  for (let i = 0; i < info.length; i++)
    for (let j = i + 1; j < info.length; j++) {
      const x = info[i], y = info[j], xOver = isOver(x, y), yOver = isOver(y, x);
      if (xOver && yOver) { stuck.add(x.n); stuck.add(y.n); }
      else if (xOver) waitsFor.get(x.n).add(y.n);
      else if (yOver) waitsFor.get(y.n).add(x.n);
    }

  const order = [];
  let left = info.filter(x => !stuck.has(x.n)).sort((a, b) => b.ring - a.ring || a.n - b.n);
  while (left.length) {
    const next = left.find(x => !left.some(y => waitsFor.get(x.n).has(y.n)));
    if (!next) break;
    order.push(next.n);
    left = left.filter(x => x !== next);
  }
  for (const x of left) stuck.add(x.n);
  return { order, stuck: [...stuck].sort((a, b) => a - b) };
}

/** Bolt each row, then bolt row to row: the cones allow no other order. */
/** Joints to bolt, row by row. `bolted(a, b)` says which joints need it: not those inside a printed piece. */
export function joinOrder(lay, bolted = () => true) {
  const grid = rows(lay.bases), all = lay.bases.every(b => b.neighbours.every(n => n === null || bolted(b.n, n)));
  const lines = [];
  if (lay.bases.length > 1) {
    grid.forEach((row, i) => {
      const joints = row.filter(b => b.neighbours[0] !== null && bolted(b.n, b.neighbours[0])).map(b => `${b.n}-${b.neighbours[0]}`);
      if (joints.length || all) lines.push(`Row ${i + 1}: ${joints.join(', ') || `${row[0].n} on its own`}`);
    });
    grid.slice(0, -1).forEach((row, i) => {
      const joints = row.flatMap(b => [4, 5].filter(k => b.neighbours[k] !== null && bolted(b.n, b.neighbours[k])).map(k => `${b.n}-${b.neighbours[k]}`));
      if (joints.length || all) lines.push(`Rows ${i + 1}-${i + 2}: ${joints.join(', ')}`);
    });
  }
  return [...lines, 'Fit the cleat'];
}

export function thinWallReport(params) {
  const { minWall } = params;
  const named = [
    ['Petal thickness', params.thickness],
    ['Base wall behind the nut trap', WALL - NUT_DEPTH],
    ['Base wall behind the cone socket', WALL - CONE_H - params.clearance],
    ['Top plate behind the number', PLATE - RECESS],
  ];
  return named.filter(([, t]) => t < minWall - 1e-9)
    .map(([what, t]) => `${what} is ${t.toFixed(2)} mm, under the ${minWall} mm minimum`);
}
