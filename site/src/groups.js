// Petals joined into groups (Plates: Joined): the petals over each base piece print as one part, their
// feet fused edge to edge, and go onto the wall together.
import { BED, FOOT_GAP, FOOT_T } from './constants.js';
import { basePieces } from './hexgrid.js';
import { insertionOrder } from './checks.js';

const EDGE = 5; // mm kept free round the bed, as plates.js keeps
const ROOM = [BED[0] - 2 * EDGE, BED[1] - 2 * EDGE, BED[2]];
const BRIDGE_INTO = 0.5; // mm a bridge runs into each foot
const BRIDGE_END = 3;    // mm a bridge stops short of each end of the edge, clear of the feet's chamfers and pin holes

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
  const bridge = Manifold.cube([wide, edge - 2 * BRIDGE_END, FOOT_T]).translate([A / 2 - wide / 2, -(edge - 2 * BRIDGE_END) / 2, 0]);
  const bridges = [];
  for (const i of members) {
    const b = lay.bases[plans[i].n - 1];
    b.neighbours.forEach((n, k) => {
      if (n !== null && n > b.n && mine.has(n)) bridges.push(bridge.rotate([0, 0, 60 * k]).translate([b.x, b.y, params.depth]));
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
