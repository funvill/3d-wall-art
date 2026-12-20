// Which bases exist, where they sit, how they are numbered and who touches whom.
const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; // through face 0..5
const WALK = [[1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1], [1, 0]]; // clockwise round a ring
const MAX_BASES = 99;

function* ringCells(ring) {
  if (ring === 0) { yield [0, 0]; return; }
  let q = 0, r = ring;
  for (const [dq, dr] of WALK)
    for (let i = 0; i < ring; i++) { yield [q, r]; q += dq; r += dr; }
}

export function layout(params) {
  const A = params.hexSize;
  const R = params.diameter / 2 + 1e-9, [w, h] = [params.panelWidth / 2 + 1e-9, params.panelHeight / 2 + 1e-9];
  // Outlines cut from an endless grid keep every base whose middle is inside.
  const inside = { round: (x, y) => Math.hypot(x, y) <= R, rectangle: (x, y) => Math.abs(x) <= w && Math.abs(y) <= h }[params.outline];
  const bases = [];
  const hollow = params.hollow ?? 0; // rings left empty in the middle
  for (let ring = hollow; inside || ring <= params.rings; ring++) {
    const before = bases.length;
    for (const [q, r] of ringCells(ring)) {
      const x = A * (q + r / 2), y = A * (Math.sqrt(3) / 2) * r;
      if (inside && !inside(x, y)) continue;
      bases.push({ n: bases.length + 1, q, r, x, y, ring, neighbours: [] });
    }
    if (bases.length > MAX_BASES)
      return { bases: [], maxRing: 0, error: `Too many bases (max ${MAX_BASES})` };
    if (bases.length === before) break;
  }
  if (!bases.length) return { bases: [], maxRing: 0, error: 'The empty middle takes the whole panel: make it smaller' };
  const numberAt = new Map(bases.map(b => [`${b.q},${b.r}`, b.n]));
  for (const b of bases)
    b.neighbours = DIRS.map(([dq, dr]) => numberAt.get(`${b.q + dq},${b.r + dr}`) ?? null);
  return { bases, maxRing: bases.at(-1).ring, error: null };
}

export function rows(bases) {
  const byR = new Map();
  for (const b of bases) byR.set(b.r, [...(byR.get(b.r) ?? []), b]);
  return [...byR.keys()].sort((a, b) => b - a).map(r => byR.get(r).sort((a, b) => a.q - b.q));
}

const ROW_MAX = 4; // bases in a row piece: 4 x 50 mm fits the bed with room to spare; 5 is the bed's full width
const FLOWER_KEY = ([q, r]) => ((q + 3 * r) % 7 + 7) % 7; // 0 at the middle of a flower of seven; its six neighbours get 1 to 6

/** Splits `items` into `count` runs of as even a length as possible. */
const evenRuns = (items, count) => Array.from({ length: count }, (_, i) =>
  items.slice(Math.round(i * items.length / count), Math.round((i + 1) * items.length / count)));

/** Bases that touch, within `group`, as separate lists. */
function connected(group, byN) {
  const left = new Set(group), parts = [];
  for (const start of group) {
    if (!left.has(start)) continue;
    const part = [], todo = [start];
    left.delete(start);
    while (todo.length) {
      const n = todo.pop();
      part.push(n);
      for (const m of byN.get(n).neighbours) if (m !== null && left.has(m)) { left.delete(m); todo.push(m); }
    }
    parts.push(part.sort((a, b) => a - b));
  }
  return parts;
}

/**
 * How the bases are printed: lists of base numbers, one list per printed piece, in order of their
 * lowest base. `single`: one base each. `rows`: runs of up to 4 along a row. `clusters`: flowers of
 * up to 7 (a base and its ring), tiled across the grid, so every piece fits the bed.
 */
export function basePieces(lay, mode) {
  const byN = new Map(lay.bases.map(b => [b.n, b]));
  let groups;
  if (mode === 'rows') {
    groups = rows(lay.bases).flatMap(row => {
      const runs = [];
      for (const b of row) {
        const run = runs.at(-1);
        if (run && run.at(-1).neighbours[0] === b.n) run.push(b); else runs.push([b]);
      }
      return runs.flatMap(run => evenRuns(run, Math.ceil(run.length / ROW_MAX))).map(run => run.map(b => b.n));
    });
  } else if (mode === 'clusters') {
    const flowers = new Map();
    for (const b of lay.bases) {
      const key = FLOWER_KEY([b.q, b.r]), [dq, dr] = key ? DIRS.find(d => FLOWER_KEY(d) === key) : [0, 0];
      const middle = `${b.q - dq},${b.r - dr}`;
      flowers.set(middle, [...(flowers.get(middle) ?? []), b.n]);
    }
    groups = [...flowers.values()].flatMap(g => connected(g, byN)); // the middle may be outside the outline
  } else groups = lay.bases.map(b => [b.n]);
  return groups.map(g => [...g].sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
}
