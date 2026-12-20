// French cleat: a bevelled strip screwed to the panel, and its mate on the wall.
// Sections are drawn in (y, z): y from the centre of the middle row, z = 0 at
// the back of the bases and z = -CLEAT_T at the wall.
import { BOLT_D, CLEAT_T, CLEAT_Y, CLEAT_MAX_LEN } from './constants.js';

const T = CLEAT_T, OVER = 1, GAP = 0.5;
const PANEL = [[28, 0], [11, 0], [0, -T], [28, -T]];
const WALL_STRIP = [[-20, -T], [-0.5, -T], [10.5, 0], [-20, 0]];
const HEAD_D = 6.2, HEAD_Z = -4;
// Each screw into a base goes through a slot along the strip, so the strip can sit up to
// SLOT_TRAVEL / 2 either side of the post's middle.
export const SLOT_TRAVEL = 16;
// Screw heads sink below the front face, which lies flat against the bases.
const WALL_HEAD_D = 10, WALL_HEAD_DEPTH = 5;
const WALL_HOLE_D = 4.5, WALL_HOLE_Y = -10, END_INSET = 15, MAX_PITCH = 100;

/** Runs of bases, each short enough to print in one piece. */
function segments(row, A) {
  const half = row.length * A / 2 - 5;
  const start = row[0].x - A / 2, mid = start + row.length * A / 2;
  const perPiece = Math.floor(CLEAT_MAX_LEN / A);
  const count = 2 * half <= CLEAT_MAX_LEN ? 1 : Math.ceil(row.length / perPiece);
  const out = [];
  for (let i = 0, from = 0; i < count; i++) {
    const n = Math.ceil((row.length - from) / (count - i));
    out.push({
      x0: i === 0 ? mid - half : start + from * A + GAP / 2,
      x1: i === count - 1 ? mid + half : start + (from + n) * A - GAP / 2,
      bases: row.slice(from, from + n),
    });
    from += n;
  }
  return { length: 2 * half, list: out };
}

function wallHoles({ x0, x1 }) {
  if (x1 - x0 < 3 * END_INSET) return [(x0 + x1) / 2];
  const a = x0 + END_INSET, b = x1 - END_INSET, steps = Math.ceil((b - a) / MAX_PITCH);
  return Array.from({ length: steps + 1 }, (_, i) => a + (b - a) * i / steps);
}

// A (y, z) section pushed along x from x0 to x1.
const strip = (wasm, section, x0, x1) =>
  new wasm.CrossSection([section]).extrude(x1 - x0).transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, x0, 0, 0, 1]);

const hole = (wasm, d, x, y, z0, z1) =>
  wasm.Manifold.cylinder(z1 - z0, d / 2, d / 2, 32).translate([x, y, z0]);
const slot = (wasm, d, x, y, z0, z1) =>
  wasm.Manifold.hull([hole(wasm, d, x - SLOT_TRAVEL / 2, y, z0, z1), hole(wasm, d, x + SLOT_TRAVEL / 2, y, z0, z1)]);

function dxfText(list) {
  const entity = (type, pairs) => [[0, type], [8, 'CLEAT'], ...pairs];
  const groups = [[0, 'SECTION'], [2, 'ENTITIES']];
  for (const s of list) {
    const c = [[s.x0, -20], [s.x1, -20], [s.x1, 10.5], [s.x0, 10.5]];
    c.forEach(([x, y], i) => {
      const [x2, y2] = c[(i + 1) % 4];
      groups.push(...entity('LINE', [[10, x], [20, y], [11, x2], [21, y2]]));
    });
    for (const x of wallHoles(s)) groups.push(...entity('CIRCLE', [[10, x], [20, WALL_HOLE_Y], [40, WALL_HOLE_D / 2]]));
  }
  const notes = ['45 DEG BEVEL ON TOP EDGE', `STOCK ${T} MM THICK, FRONT FACE SHOWN, BEVEL SLOPES DOWN TO THE WALL`,
    `COUNTERBORE HOLES ${WALL_HEAD_D} MM X ${WALL_HEAD_DEPTH} MM DEEP FROM THE FRONT`];
  notes.forEach((text, i) => groups.push(...entity('TEXT', [[10, list[0].x0 + 5], [20, 5 - 4 * i], [40, 2.5], [1, text]])));
  groups.push([0, 'ENDSEC'], [0, 'EOF']);
  return groups.map(([code, value]) => `${code}\n${value}\n`).join('');
}

export function buildCleat(wasm, params, lay) {
  const row = lay.bases.filter(b => b.r === 0).sort((a, b) => a.q - b.q);
  // An empty middle (or an outline) can leave gaps in the row: each run of bases gets its own strips.
  const runs = row.reduce((all, b, i) => (i && b.q === row[i - 1].q + 1 ? all.at(-1).push(b) : all.push([b]), all), []);
  const parts = runs.map(run => segments(run, params.hexSize));
  const length = parts.reduce((s, p) => s + p.length, 0), list = parts.flatMap(p => p.list);
  const { Manifold } = wasm;
  const flat = (solid, cuts) => solid.subtract(Manifold.union(cuts)).translate([0, 0, T]);
  const panel = list.map(s => flat(strip(wasm, PANEL, s.x0, s.x1), s.bases.flatMap(b => [
    slot(wasm, BOLT_D, b.x, CLEAT_Y, -T - OVER, OVER),
    slot(wasm, HEAD_D, b.x, CLEAT_Y, -T - OVER, HEAD_Z),
  ])));
  const wall = list.map(s => flat(strip(wasm, WALL_STRIP, s.x0, s.x1),
    wallHoles(s).flatMap(x => [
      hole(wasm, WALL_HOLE_D, x, WALL_HOLE_Y, -T - OVER, OVER),
      hole(wasm, WALL_HEAD_D, x, WALL_HOLE_Y, -WALL_HEAD_DEPTH, OVER),
    ])));
  const wallScrews = list.flatMap(wallHoles).length;
  return { length, panel, wall, wallScrews, dxf: dxfText(list) };
}
