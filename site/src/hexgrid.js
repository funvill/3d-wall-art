// Which bases exist, where they sit, how they are numbered and who touches whom.
const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; // through face 0..5
const WALK = [[1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1], [1, 0]]; // clockwise round a ring
const MAX_BASES = 99;

export const faceIsPeg = k => k % 2 === 0;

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
  for (let ring = 0; inside || ring <= params.rings; ring++) {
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
