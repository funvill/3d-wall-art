// Design checks. They only report: nothing here changes the design.
import { WALL, PLATE, NUT_DEPTH, CONE_H, RECESS } from './constants.js';
import { baseEnvelope } from './base.js';
import { rows } from './hexgrid.js';
import { toTriangles } from './kernel.js';

const TOUCH_VOLUME = 0.01; // mm³, ignores numerical dust
const NEAR_GAP = 0.4;      // mm
const SAMPLE_SPACING = 3;  // mm, for the insertion-order rays
const MAX_SAMPLES = 300;

const boxesWithin = (a, b, gap, axes = [0, 1, 2]) =>
  axes.every(i => a.min[i] - gap <= b.max[i] && b.min[i] - gap <= a.max[i]);

const overlaps = (a, b) =>
  boxesWithin(a.boundingBox(), b.boundingBox(), 0) && a.intersect(b).volume() > TOUCH_VOLUME;

export function pairKind(a, b) {
  if (!boxesWithin(a.boundingBox(), b.boundingBox(), NEAR_GAP)) return null;
  if (overlaps(a, b)) return 'clash';
  return a.minGap(b, NEAR_GAP) < NEAR_GAP ? 'near' : null;
}

export function findClashes(wasm, params, lay, plans, pieces) {
  const pairs = [], baseHits = [];
  const envelope = baseEnvelope(wasm, params);
  const bases = lay.bases.map(b => envelope.translate([b.x, b.y, 0]));
  plans.forEach((p, i) => {
    const { world } = pieces[i];
    for (let j = i + 1; j < plans.length; j++) {
      const kind = pairKind(world, pieces[j].world);
      if (kind) pairs.push({ a: p.n, b: plans[j].n, kind });
    }
    lay.bases.forEach((b, j) => {
      if (overlaps(world, bases[j])) baseHits.push({ petal: p.n, base: b.n });
    });
  });
  return { pairs, baseHits };
}

function samplePoints(solid) {
  const { positions: v } = toTriangles(solid.refineToLength(SAMPLE_SPACING));
  const count = v.length / 3, stride = Math.max(1, count / MAX_SAMPLES);
  const out = [];
  for (let s = 0; s < count; s += stride) out.push(v.subarray(3 * Math.floor(s), 3 * Math.floor(s) + 3));
  return out;
}

/** Is there surface of `tri` straight below this point? */
function surfaceBelow([px, py, pz], { positions: v, indices: t }) {
  for (let i = 0; i < t.length; i += 3) {
    const a = 3 * t[i], b = 3 * t[i + 1], c = 3 * t[i + 2];
    const ax = v[a] - px, ay = v[a + 1] - py, bx = v[b] - px, by = v[b + 1] - py, cx = v[c] - px, cy = v[c + 1] - py;
    const wa = bx * cy - by * cx, wb = cx * ay - cy * ax, wc = ax * by - ay * bx;
    if (!((wa >= 0 && wb >= 0 && wc >= 0) || (wa <= 0 && wb <= 0 && wc <= 0))) continue;
    const sum = wa + wb + wc;
    if (Math.abs(sum) < 1e-9) continue; // triangle seen edge-on
    if ((wa * v[a + 2] + wb * v[b + 2] + wc * v[c + 2]) / sum < pz - 1e-4) return true;
  }
  return false;
}

/**
 * Order in which petals can be pushed straight down onto their bases.
 * items: { n, ring, world }[]. Petals that block each other come back in `stuck`.
 */
export function insertionOrder(items) {
  const info = items.map(it => ({
    ...it, box: it.world.boundingBox(), tri: toTriangles(it.world), points: samplePoints(it.world),
  }));
  const isOver = (x, y) => boxesWithin(x.box, y.box, 0, [0, 1]) && x.points.some(p => surfaceBelow(p, y.tri));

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
export function joinOrder(lay) {
  const grid = rows(lay.bases);
  const lines = [];
  if (lay.bases.length > 1) {
    grid.forEach((row, i) => {
      const joints = row.filter(b => b.neighbours[0] !== null).map(b => `${b.n}-${b.neighbours[0]}`);
      lines.push(`Row ${i + 1}: ${joints.join(', ') || `${row[0].n} on its own`}`);
    });
    grid.slice(0, -1).forEach((row, i) => {
      const joints = row.flatMap(b => [4, 5].filter(k => b.neighbours[k] !== null).map(k => `${b.n}-${b.neighbours[k]}`));
      lines.push(`Rows ${i + 1}-${i + 2}: ${joints.join(', ')}`);
    });
  }
  return [...lines, 'Fit the cleat'];
}

export function thinWallReport(params, plans) {
  const { minWall } = params;
  const named = [
    ['Petal thickness', params.thickness],
    ['Base wall behind the nut trap', WALL - NUT_DEPTH],
    ['Base wall behind the cone socket', WALL - CONE_H - params.clearance],
    ['Top plate behind the number', PLATE - RECESS],
  ];
  const lines = named.filter(([, t]) => t < minWall - 1e-9)
    .map(([what, t]) => `${what} is ${t.toFixed(2)} mm, under the ${minWall} mm minimum`);
  for (const p of plans)
    if (!p.cluster && p.members[0].rootLen > 0.6 * p.members[0].length)
      lines.push(`Petal ${p.n} is too short or too steep for its pin`);
  return lines;
}
