// Can each part be printed? Looks at the finished solid, standing on the bed as exported (z = 0).
import { toTriangles } from './kernel.js';
import { BED, MAX_OVERHANG } from './constants.js';

const ANGLE_TOLERANCE = 1;  // degrees, so cones drawn at exactly 45 pass
const MIN_AREA = 20;        // mm²; smaller steep patches print fine
const BRIDGE = 10;          // mm a printer can span between two sides
const ON_BED = 0.05;        // mm
const BALANCE_MARGIN = 1;   // mm the weight must stay inside the footprint
const MAX_RAYS = 400;       // thickness samples per part
const THIN_SHARE = 0.01;    // ignore the thinnest 1%: every sharp edge runs out to nothing

const DEG = 180 / Math.PI;

/** Triangles with shared corners joined up, plus each one's normal, area and neighbours. */
function readMesh(solid) {
  const { positions: p, indices } = toTriangles(solid);
  const ids = new Map(), at = [], corner = new Uint32Array(indices.length);
  indices.forEach((v, i) => {
    const point = [p[3 * v], p[3 * v + 1], p[3 * v + 2]];
    const key = point.map(x => Math.round(x * 1e4)).join();
    if (!ids.has(key)) { ids.set(key, at.length); at.push(point); }
    corner[i] = ids.get(key);
  });
  const count = corner.length / 3;
  const normal = [], area = new Float64Array(count), edges = new Map();
  for (let t = 0; t < count; t++) {
    const [a, b, c] = [0, 1, 2].map(k => at[corner[3 * t + k]]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n);
    area[t] = len / 2;
    normal.push(n.map(x => x / (len || 1)));
    for (let k = 0; k < 3; k++) edges.set(`${corner[3 * t + k]},${corner[3 * t + (k + 1) % 3]}`, t);
  }
  return { at, corner, count, normal, area, edges };
}

const cornersOf = (m, t) => [0, 1, 2].map(k => m.at[m.corner[3 * t + k]]);
const onBed = (m, t) => cornersOf(m, t).every(c => c[2] < ON_BED);

/** Groups of touching triangles that lean out past the limit, bridges left out. */
function overhangs(m) {
  const lean = t => Math.asin(Math.min(1, Math.max(-1, -m.normal[t][2]))) * DEG;
  const steep = new Set();
  for (let t = 0; t < m.count; t++) if (m.area[t] > 1e-6 && lean(t) > MAX_OVERHANG + ANGLE_TOLERANCE && !onBed(m, t)) steep.add(t);

  const regions = [], seen = new Set();
  for (const start of steep) {
    if (seen.has(start)) continue;
    const region = [start];
    seen.add(start);
    let open = 0, held = 0; // rim length with nothing under it, and with a wall under it
    for (let i = 0; i < region.length; i++) {
      const t = region[i];
      for (let k = 0; k < 3; k++) {
        const a = m.corner[3 * t + k], b = m.corner[3 * t + (k + 1) % 3];
        const next = m.edges.get(`${b},${a}`);
        if (next === undefined) continue;
        if (steep.has(next)) { if (!seen.has(next)) { seen.add(next); region.push(next); } continue; }
        const [p, q] = [m.at[a], m.at[b]], length = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        const middle = cornersOf(m, next).reduce((z, c) => z + c[2] / 3, 0);
        if (middle < (p[2] + q[2]) / 2 - 1e-4) held += length; else open += length;
      }
    }
    const area = region.reduce((sum, t) => sum + m.area[t], 0);
    if (area < MIN_AREA) continue;
    const points = region.flatMap(t => cornersOf(m, t));
    const span = [0, 1].map(k => Math.max(...points.map(c => c[k])) - Math.min(...points.map(c => c[k])));
    const flat = region.every(t => m.normal[t][2] < -0.98);
    if (flat && held > open && Math.min(...span) <= BRIDGE) continue;
    regions.push({ area, steepest: Math.max(...region.map(lean)), points });
  }
  return regions;
}

/** Places above the bed where a new piece of material begins with nothing beneath it. */
function midAirStarts(m) {
  const lower = new Uint8Array(m.at.length), facing = new Float64Array(m.at.length);
  const level = m.at.map((_, i) => i), root = i => { while (level[i] !== i) i = level[i] = level[level[i]]; return i; };
  for (let t = 0; t < m.count; t++)
    for (let k = 0; k < 3; k++) {
      const a = m.corner[3 * t + k], b = m.corner[3 * t + (k + 1) % 3], rise = m.at[b][2] - m.at[a][2];
      if (rise > 1e-4) lower[b] = 1; else if (rise < -1e-4) lower[a] = 1; else level[root(a)] = root(b);
      facing[a] += m.normal[t][2];
    }
  const groups = new Map();
  m.at.forEach((p, i) => {
    const g = groups.get(root(i)) ?? { lower: false, facing: 0, p };
    g.lower ||= lower[i] === 1; g.facing += facing[i];
    groups.set(root(i), g);
  });
  return [...groups.values()].filter(g => !g.lower && g.facing < 0 && g.p[2] > ON_BED
    // a ripple in a surface is held up by the material right next to it
    && !m.at.some(q => q[2] < g.p[2] - 1e-3 && Math.hypot(q[0] - g.p[0], q[1] - g.p[1], q[2] - g.p[2]) < 1.5)).length;
}

/** Distance from a face straight through to the other side, ignoring the sharpest edges. */
function thinnestWall(m) {
  const tri = new Float64Array(9 * m.count);
  for (let t = 0; t < m.count; t++) tri.set(cornersOf(m, t).flat(), 9 * t);
  const through = (o, d, from) => {
    let best = Infinity;
    for (let t = 0, i = 0; t < m.count; t++, i += 9) {
      const n = m.normal[t], facing = n[0] * d[0] + n[1] * d[1] + n[2] * d[2];
      if (t === from || facing < 0.7) continue; // only a roughly parallel far side makes a wall
      const s = ((tri[i] - o[0]) * n[0] + (tri[i + 1] - o[1]) * n[1] + (tri[i + 2] - o[2]) * n[2]) / facing;
      if (s <= 1e-4 || s >= best) continue;
      const x = o[0] + s * d[0], y = o[1] + s * d[1], z = o[2] + s * d[2];
      let inside = true;
      for (let k = 0; k < 9 && inside; k += 3) {
        const a = i + k, b = i + (k + 3) % 9;
        const ex = tri[b] - tri[a], ey = tri[b + 1] - tri[a + 1], ez = tri[b + 2] - tri[a + 2];
        const px = x - tri[a], py = y - tri[a + 1], pz = z - tri[a + 2];
        inside = n[0] * (ey * pz - ez * py) + n[1] * (ez * px - ex * pz) + n[2] * (ex * py - ey * px) >= -1e-9;
      }
      if (inside) best = s;
    }
    return best;
  };
  // Evenly spread by area, so big faces count more than slivers.
  const total = m.area.reduce((a, b) => a + b, 0), step = total / MAX_RAYS, found = [];
  let due = step / 2, sum = 0;
  for (let t = 0; t < m.count; t++) {
    sum += m.area[t];
    if (sum < due) continue;
    const hits = Math.floor((sum - due) / step) + 1;
    due += hits * step;
    const c = cornersOf(m, t), middle = [0, 1, 2].map(k => (c[0][k] + c[1][k] + c[2][k]) / 3);
    const d = through(middle, m.normal[t].map(x => -x), t);
    for (let h = 0; h < hits; h++) found.push(d);
  }
  found.sort((a, b) => a - b);
  return found[Math.floor(THIN_SHARE * found.length)] ?? Infinity;
}

/** Would it fall over? True when its weight is not over the area touching the bed. */
function topples(m) {
  let volume = 0, cx = 0, cy = 0;
  for (let t = 0; t < m.count; t++) {
    const [a, b, c] = cornersOf(m, t), n = m.normal[t];
    const v = (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) * m.area[t] / 3;
    volume += v; cx += v * (a[0] + b[0] + c[0]) / 4; cy += v * (a[1] + b[1] + c[1]) / 4;
  }
  const x = cx / volume, y = cy / volume;
  const feet = m.at.filter(p => p[2] < ON_BED);
  for (let deg = 0; deg < 360; deg += 5) {
    const dx = Math.cos(deg / DEG), dy = Math.sin(deg / DEG);
    let edge = -Infinity;
    for (const p of feet) edge = Math.max(edge, p[0] * dx + p[1] * dy);
    if (edge - (x * dx + y * dy) < BALANCE_MARGIN) return true;
  }
  return false;
}

/**
 * overhang: mm² leaning out past MAX_OVERHANG; steepest: its worst angle from upright;
 * faces: those triangles as loose corners, for showing; midAir: places that start on nothing;
 * thinnest: mm; topples, fits: booleans.
 */
export function checkPrint(solid, minWall) {
  const m = readMesh(solid), { min, max } = solid.boundingBox();
  const regions = overhangs(m);
  const [long, short] = [max[0] - min[0], max[1] - min[1]].sort((a, b) => b - a);
  return {
    overhang: regions.reduce((sum, r) => sum + r.area, 0),
    steepest: Math.max(0, ...regions.map(r => r.steepest)),
    faces: new Float32Array(regions.flatMap(r => r.points.flat())),
    midAir: midAirStarts(m),
    thinnest: thinnestWall(m), minWall,
    topples: topples(m),
    fits: long <= BED[0] && short <= BED[1] && max[2] - min[2] <= BED[2],
  };
}

/** Plain-English lines. reports: { name, ...checkPrint() }[], where petals are named by number. */
export function printingLines(reports) {
  const names = list => {
    const petals = list.filter(r => typeof r.name === 'number').map(r => r.name);
    const others = list.filter(r => typeof r.name !== 'number').map(r => r.name);
    return [...(petals.length ? [`petal${petals.length > 1 ? 's' : ''} ${petals.join(', ')}`] : []), ...others].join(', ');
  };
  const line = (test, text) => {
    const list = reports.filter(test);
    return list.length ? [`${names(list)}${text(list)}`] : [];
  };
  return {
    supports: [
      ...line(r => r.overhang > 0, l => `: surfaces lean up to ${Math.round(Math.max(...l.map(r => r.steepest)))}° from upright`),
      ...line(r => r.midAir > 0, () => ': part of it starts in mid-air'),
    ],
    problems: [
      ...line(r => !r.fits, () => `: too big for a ${BED.join(' x ')} mm printer`),
      ...line(r => r.topples, () => ': leans too far and may fall over while printing'),
      ...line(r => r.thinnest < r.minWall - 0.05, l =>
        `: as thin as ${Math.min(...l.map(r => r.thinnest)).toFixed(1)} mm, under the ${l[0].minWall} mm minimum`),
    ],
  };
}
