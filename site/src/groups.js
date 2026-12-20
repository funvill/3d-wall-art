// Petals joined into groups (Plates: Joined): the petals over each base piece print as one part, their
// feet fused edge to edge, and go onto the wall together.
import { BED, FOOT_GAP, FOOT_T, hexCorner } from './constants.js';
import { basePieces } from './hexgrid.js';
import { insertionOrder } from './checks.js';

const EDGE = 5; // mm kept free round the bed, as plates.js keeps
const ROOM = [BED[0] - 2 * EDGE, BED[1] - 2 * EDGE, BED[2]];
const BRIDGE_INTO = 0.5; // mm a bridge runs into each foot
// Bridges run the whole edge, and a plug fills each spot where three feet meet (1.0.17). Until then they stopped
// 3 mm short of each end, which left a Y-shaped slot of air, 0.6 mm wide, where three feet met, and a notch where two
// did: too thin for the slicer to wall, and they spoiled the first layer. Pin holes are 8 mm from any edge.
const PLUG_R = 1.6;      // mm: covers the little triangle between three feet's corners and runs over 1 mm into each

const fits = ([w, h, t]) => t <= ROOM[2] && (w <= ROOM[0] && h <= ROOM[1] || h <= ROOM[0] && w <= ROOM[1]);

/** Box round some solids' bounding boxes: [min, max]. */
function boxOf(boxes) {
  return [0, 1].map(e => [0, 1, 2].map(k => (e ? Math.max : Math.min)(...boxes.map(b => (e ? b.max : b.min)[k]))));
}

/** Members that touch: lists of plan indices, from a list of them. */
function touching(members, plans, lay) {
  const left = new Set(members), parts = [], at = new Map(members.map(i => [plans[i].n, i]));
  for (const start of members) {
    if (!left.has(start)) continue;
    const part = [], todo = [start];
    left.delete(start);
    while (todo.length) {
      const i = todo.pop();
      part.push(i);
      for (const n of lay.bases[plans[i].n - 1].neighbours) if (at.has(n) && left.has(at.get(n))) { left.delete(at.get(n)); todo.push(at.get(n)); }
    }
    parts.push(part.sort((a, b) => a - b));
  }
  return parts;
}

/**
 * Groups of petal pieces (plan indices) that print as one part: one per base piece, or null when petals print
 * one by one or every base is printed on its own. A group too big for the bed is split: the pieces nearest its middle stay, the rest form groups
 * of their own. `boxes[i]` is piece i's bounding box in place on the wall.
 */
export function petalGroups(params, lay, plans, boxes) {
  if (params.printAs !== 'joined') return null;
  const byBase = new Map(plans.map((p, i) => [p.n, i]));
  const out = [];
  const place = members => {
    const [min, max] = boxOf(members.map(i => boxes[i]));
    if (members.length === 1 || fits([0, 1, 2].map(k => max[k] - min[k]))) return out.push(members);
    const mx = members.reduce((s, i) => s + plans[i].x, 0) / members.length, my = members.reduce((s, i) => s + plans[i].y, 0) / members.length;
    const near = [...members].sort((a, b) => Math.hypot(plans[a].x - mx, plans[a].y - my) - Math.hypot(plans[b].x - mx, plans[b].y - my));
    let kept = [near[0]];
    for (const i of near.slice(1)) {
      const trial = [...kept, i], [lo, hi] = boxOf(trial.map(j => boxes[j]));
      if (fits([0, 1, 2].map(k => hi[k] - lo[k])) && touching(trial, plans, lay).length === 1) kept = trial;
    }
    out.push(kept.sort((a, b) => a - b));
    for (const rest of touching(members.filter(i => !kept.includes(i)), plans, lay)) place(rest);
  };
  for (const piece of basePieces(lay, params.basePieces)) place(piece.map(n => byBase.get(n)).filter(i => i !== undefined));
  if (out.every(g => g.length === 1)) return null; // single bases: nothing to join
  return out.sort((a, b) => plans[a[0]].n - plans[b[0]].n);
}

/** The middle of a group, on the wall: where it is printed from, and where it explodes from. */
export const groupMiddle = (plans, members) =>
  [0, 1].map(k => members.reduce((s, i) => s + [plans[i].x, plans[i].y][k], 0) / members.length);

/**
 * A group in place on the wall: its pieces, and a bridge across the gap between each two feet that meet, the
 * full height of the feet, so they are one solid. `worlds[i]` is piece i in place.
 */
export function groupInPlace(wasm, params, lay, plans, worlds, members) {
  const { Manifold } = wasm, A = params.hexSize, mine = new Map(members.map(i => [plans[i].n, i]));
  const across = A - 2 * FOOT_GAP, edge = across / Math.sqrt(3), wide = 2 * FOOT_GAP + 2 * BRIDGE_INTO;
  const bridge = Manifold.cube([wide, edge, FOOT_T]).translate([A / 2 - wide / 2, -edge / 2, 0]);
  const plug = Manifold.cylinder(FOOT_T, PLUG_R, PLUG_R, 24);
  const bridges = [];
  for (const i of members) {
    const b = lay.bases[plans[i].n - 1], ours = n => n !== null && mine.has(n);
    b.neighbours.forEach((n, k) => {
      if (ours(n) && n > b.n) bridges.push(bridge.rotate([0, 0, 60 * k]).translate([b.x, b.y, params.depth]));
      // corner k of a base is shared with neighbours k and k + 1; plug it once, from the lowest-numbered base
      const m = b.neighbours[(k + 1) % 6];
      if (ours(n) && ours(m) && b.n < n && b.n < m) {
        const [x, y] = hexCorner(k, A / Math.sqrt(3));
        bridges.push(plug.translate([b.x + x, b.y + y, params.depth]));
      }
    });
  }
  return Manifold.union([...members.map(i => worlds[i]), ...bridges]);
}

/** A group as printed: standing on its feet, centred, turned a quarter if that is what fits the bed. */
export function groupToPrint(params, plans, inPlace, members) {
  const [mx, my] = groupMiddle(plans, members), solid = inPlace.translate([-mx, -my, -params.depth]);
  const { min, max } = solid.boundingBox(), [w, h] = [max[0] - min[0], max[1] - min[1]];
  return w > ROOM[0] || h > ROOM[1] ? solid.rotate([0, 0, 90]) : solid;
}

/** Order to push the groups in, each as one part; petal numbers in the order, as insertionOrder gives them. */
export function groupOrder(plans, groups, inPlace) {
  const { order, stuck } = insertionOrder(groups.map((members, g) => ({
    n: g + 1, ring: Math.min(...members.map(i => plans[i].ring)), world: inPlace[g],
  })));
  const petals = g => groups[g - 1].map(i => plans[i].n);
  return { order: order.flatMap(petals), stuck: stuck.flatMap(petals).sort((a, b) => a - b), groupOrder: order };
}

// ---------- Petals and bases as one solid (Combine: one solid) ----------

/** The solid with any air sealed inside it filled: the pin holes and the marks under a foot, closed off by the base. */
function filled(wasm, solid) {
  const { min, max } = solid.boundingBox(), { Manifold } = wasm;
  const box = Manifold.cube([0, 1, 2].map(k => max[k] - min[k] + 2)).translate(min.map(v => v - 1));
  const air = box.subtract(solid).decompose();
  if (air.length < 2) return solid;
  const outside = air.reduce((a, b) => (a.volume() > b.volume() ? a : b));
  return Manifold.union([solid, ...air.filter(a => a !== outside)]);
}

/**
 * The parts of a design printed as one solid each: a base piece (one base, or a row or cluster, by Model mode)
 * with the petals over it. `baseInPlace(members)` gives the base piece in place. Each: { members (plan indices),
 * middle, inPlace, print }; printed with the open back of the bases on the bed.
 */
export function solidParts(wasm, params, lay, plans, worlds, baseInPlace) {
  const byBase = new Map(plans.map((p, i) => [p.n, i]));
  return basePieces(lay, params.basePieces).map(ns => {
    const bases = ns.map(n => lay.bases[n - 1]), members = ns.map(n => byBase.get(n));
    const middle = [0, 1].map(k => bases.reduce((s, b) => s + [b.x, b.y][k], 0) / bases.length);
    const inPlace = filled(wasm, wasm.Manifold.union([baseInPlace(bases), ...members.map(i => worlds[i])]));
    let print = inPlace.translate([-middle[0], -middle[1], 0]);
    const { min, max } = print.boundingBox();
    if (max[0] - min[0] > ROOM[0] || max[1] - min[1] > ROOM[1]) print = print.rotate([0, 0, 90]);
    return { members, bases, middle, inPlace, print };
  });
}

const SLIDE = [3, 8, 15, 25]; // mm back along the way a part slides in, where it must not touch its neighbour

/**
 * Parts that cannot slide in beside a neighbour: moved back the way it comes in (along the joints between
 * them), part b would cut through part a. Returns [a, b] part numbers, from 1.
 */
export function blockedJoins(lay, parts) {
  const partOf = new Map(parts.flatMap((p, k) => p.bases.map(b => [b.n, k])));
  const blocked = [];
  for (let a = 0; a < parts.length; a++)
    for (let b = a + 1; b < parts.length; b++) {
      const joints = parts[a].bases.flatMap(base => base.neighbours.filter(n => n !== null && partOf.get(n) === b)
        .map(n => [lay.bases[n - 1].x - base.x, lay.bases[n - 1].y - base.y]));
      if (!joints.length) continue;
      const dx = joints.reduce((s, j) => s + j[0], 0), dy = joints.reduce((s, j) => s + j[1], 0), len = Math.hypot(dx, dy);
      const away = [dx / len, dy / len], A = parts[a].inPlace, B = parts[b].inPlace;
      if (SLIDE.some(d => A.intersect(B.translate([away[0] * d, away[1] * d, 0])).volume() > 0.5)) blocked.push([a + 1, b + 1]); // mm³: more than a graze
    }
  return blocked;
}
