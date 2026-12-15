// Bodies that fill the whole hexagon and stand over the LED like a lantern: a stack of
// closed rings from the foot to the tip. They are hollow, so the LED lights them from inside.
// Angles are those of the panel; heights start at the top of the foot.
export const HORNS = ['horn', 'sprout', 'tentacle', 'crystal', 'lotus', 'shell', 'flame'];
export const isHorn = shape => HORNS.includes(shape);
/**
 * Leaning in, how far a tip may move toward the middle, as a share of its distance from it: wide shapes less.
 * 0 for shapes that cannot lean in: leaves would meet over the middle, and shells fan out into their neighbours.
 */
export const closeIn = shape => (!isHorn(shape) || shape === 'shell' ? 0 : ({ crystal: 0.25, lotus: 0.15 })[shape] ?? 0.4);

const AROUND = 48, RINGS = 30, CAP = 6; // points per ring (so the hexagon's corners are among them), rings, rings in the rounded tip
const STEEPEST = 0.93;  // sideways per mm up that still prints without supports
const MIN_HEIGHT = 28;  // room for the LED and a roof over it
const SUNK = 0.5;       // how far the body starts inside the foot
const RAD = Math.PI / 180;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a, b, t) => { const s = clamp((t - a) / (b - a), 0, 1); return s * s * (3 - 2 * s); };
const angles = Array.from({ length: AROUND }, (_, i) => 2 * Math.PI * i / AROUND);
/** Distance to the side of a hexagon whose sides are 1 from the middle. */
const hexagon = a => 1 / Math.cos(((a / RAD + 30) % 60 - 30) * RAD);

/**
 * profile: share of the hexagon filled at height s (0 to 1), where `tip` is the share at the end and
 * `full` (0 to 1) says how far up the body stays wide. section: outline at angle a from the lean, at most 1.
 */
const KINDS = {
  // A ridged horn, sharp along its front, back and sides.
  horn: {
    flick: 0.45,
    profile: (s, tip, full) => tip + (1 - tip) * (1 - s) ** lerp(1.9, 0.8, full),
    section: (a, s, ridge) => {
      const p = lerp(2, 1.15, Math.min(1, 1.4 * ridge));
      return (Math.abs(Math.cos(a)) ** p + Math.abs(Math.sin(a)) ** p) ** (-1 / p);
    },
  },
  // A bulb that draws out into a finger with a round end.
  sprout: {
    flick: 0.35,
    profile: (s, tip, full) => lerp(1, tip, smoothstep(0.02, lerp(0.6, 1, full), s)) + 0.2 * tip * smoothstep(0.85, 0.97, s),
    section: () => 1,
  },
  // Three lobes winding up a wavy arm.
  tentacle: {
    flick: 0, wave: 0.05,
    profile: (s, tip, full) => tip + (1 - tip) * (1 - s) ** lerp(1.8, 0.9, full),
    section: (a, s, ridge) => { const g = 0.08 + 0.2 * ridge; return (1 + g * Math.cos(3 * (a - 2.6 * s))) / (1 + g); },
  },
  // A closed lotus bud: five folded petals that meet in a point.
  lotus: {
    flick: 0.3,
    profile: (s, tip, full) => (s < 0.4 ? lerp(1, 0.92, s / 0.4) : lerp(0.92, tip, ((s - 0.4) / 0.6) ** lerp(2.2, 1.2, full))),
    section: (a, s, ridge) => 1 - (0.08 + 0.14 * ridge) * (1 - Math.abs(Math.cos(2.5 * a))),
  },
  // A ribbed fan, flat across the way it leans, with a round top.
  shell: {
    flick: 0.25,
    profile: (s, tip, full) => {
      const edge = lerp(0.5, 0.8, full);
      return s < edge ? 1 : Math.max(tip, Math.sqrt(Math.max(0, 1 - ((s - edge) / (1 - edge)) ** 2)));
    },
    section: (a, s, ridge) => (1 - (0.04 + 0.08 * ridge) * (1 - Math.abs(Math.cos(3.5 * a))))
      / Math.sqrt((Math.cos(a) / 0.5) ** 2 + Math.sin(a) ** 2),
  },
  // A teardrop that turns as it rises and sways like a flame.
  flame: {
    flick: 0.2, wave: 0.07,
    profile: (s, tip, full) => tip + (1 - tip) * (1 - s) ** lerp(1.6, 0.8, full),
    section: (a, s, ridge) => (1 + (0.25 + 0.2 * ridge) * Math.cos(a - Math.PI - 1.8 * s)) / (1.25 + 0.2 * ridge),
  },
  // A six-sided shard with a bevelled point. It stays lined up with its hexagon.
  crystal: {
    flick: 0, flat: true,
    profile: (s, tip, full) => {
      const knee = lerp(0.35, 0.8, full);
      return s < knee ? lerp(1, 0.66, s / knee) : lerp(0.66, tip, (s - knee) / (1 - knee));
    },
  },
};

/**
 * o: { across (of the foot), z0 (top of the foot), length, width, tilt, yaw, tipSharpness, ridgeCup, tipCurl,
 * thickness, minWall }. Gives the rings of the outside: { z, x, y, r[] }.
 */
export function outsideRings(shape, o) {
  const kind = KINDS[shape], half = o.across / 2 - 0.05, yaw = o.yaw * RAD;
  const high = Math.max(MIN_HEIGHT, o.length * Math.sin(o.tilt * RAD)), lean = o.length * Math.cos(o.tilt * RAD);
  const tipR = Math.max(o.minWall + 0.3, half * lerp(0.24, 0.09, o.tipSharpness)), tip = tipR / half;
  const full = clamp((o.width / o.length - 0.2) / 0.6, 0, 1);
  const along = [Math.cos(yaw), Math.sin(yaw)], across = [-along[1], along[0]];

  // Heights: evenly up to where the tip starts to round off.
  const round = kind.flat ? 0 : tipR * 1.1, levels = [-SUNK];
  for (let j = 0; j <= RINGS; j++) levels.push((high - round) * j / RINGS);
  if (round) for (let j = 1; j <= CAP; j++) levels.push(high - round + round * Math.sin(Math.PI / 2 * j / (CAP + 0.5)));

  const rings = levels.map(h => {
    const s = clamp(h / high, 0, 1), fill = half * kind.profile(s, tip, full);
    const out = smoothstep(0, 0.35, s), cap = h > high - round ? Math.sqrt(Math.max(0, 1 - ((h - high + round) / round) ** 2)) : 1;
    return {
      z: o.z0 + h, x: 0, y: 0,
      r: angles.map(a => cap * (kind.flat ? hexagon(a) * fill
        : Math.min(lerp(hexagon(a) * half, fill * kind.section(a - yaw + 2 * Math.PI, s, o.ridgeCup), out), hexagon(a) * half))),
    };
  });

  // The middle line starts upright, leans, and flicks up (or droops) toward the tip.
  const bend = clamp(o.tipCurl + kind.flick, -0.8, 0.95);
  const slope = s => smoothstep(0, 0.3, s) * (1 - bend * smoothstep(0.4, 1, s));
  let sum = 0;
  for (let i = 0; i < 100; i++) sum += slope((i + 0.5) / 100) / 100;
  const wave = s => (kind.wave ?? 0) * high * Math.sin(2 * Math.PI * s) * smoothstep(0, 0.4, s);
  for (let j = 2; j < rings.length; j++) {
    const a = rings[j - 1], b = rings[j], dz = b.z - a.z, s0 = (a.z - o.z0) / high, s1 = (b.z - o.z0) / high;
    let go = lean * slope((s0 + s1) / 2) / sum * (s1 - s0), side = wave(s1) - wave(s0);
    const most = Math.max(0, STEEPEST * dz - Math.max(0, ...b.r.map((r, i) => r - a.r[i]))), want = Math.hypot(go, side);
    if (want > most) { go *= most / want; side *= most / want; }
    b.x = a.x + go * along[0] + side * across[0];
    b.y = a.y + go * along[1] + side * across[1];
  }
  return rings;
}

/** The outside and the hollow. The hollow takes most of the time, and a draft does not need it. */
export function hornRings(shape, o) {
  const outside = outsideRings(shape, o);
  return { outside, hollow: hollowOf(outside.slice(1), o) };
}

/** Points round a ring, with extra ones between its corners. */
function pointsOf(g, extra) {
  const at = angles.map((a, i) => [g.x + g.r[i] * Math.cos(a), g.y + g.r[i] * Math.sin(a)]);
  return at.flatMap((p, i) => {
    const q = at[(i + 1) % AROUND];
    return Array.from({ length: extra }, (_, k) => [lerp(p[0], q[0], k / extra), lerp(p[1], q[1], k / extra)]);
  });
}

/** Where a line from (x, y) at each angle meets discs of radius `size` round the points: first way in, last way out. */
function pastDiscs(x, y, points, size, visit) {
  angles.forEach((a, i) => {
    const c = Math.cos(a), s = Math.sin(a);
    for (const [px, py] of points) {
      const along = (px - x) * c + (py - y) * s, off = (px - x) * s - (py - y) * c;
      if (Math.abs(off) < size) visit(i, along, Math.sqrt(size * size - off * off));
    }
  });
}

/** The hollow: at least a wall's thickness from the outside, with a roof that never hangs out too far to print. */
function hollowOf(rings, { thickness, minWall }) {
  const wall = Math.max(minWall + 0.1, 0.7 * thickness), SUB = 4;
  // The outside as thin layers of points, close enough together to measure the wall from.
  const layers = rings.slice(0, -1).flatMap((g, j) => Array.from({ length: SUB }, (_, k) => {
    const n = rings[j + 1], t = k / SUB, mix = key => lerp(g[key], n[key], t);
    return { z: mix('z'), points: pointsOf({ x: mix('x'), y: mix('y'), r: g.r.map((r, i) => lerp(r, n.r[i], t)) }, 2) };
  }));
  const inner = [];
  rings.forEach((o, j) => {
    const before = inner[j - 1] ?? { x: o.x, y: o.y, z: o.z };
    const want = Math.hypot(o.x - before.x, o.y - before.y), f = want ? Math.min(1, 0.6 * (o.z - before.z) / want) : 0;
    const x = lerp(before.x, o.x, f), y = lerp(before.y, o.y, f), r = o.r.map(R => Math.max(0, R - wall));
    for (const { z, points } of layers) {
      const up = Math.abs(z - o.z);
      if (up < wall) pastDiscs(x, y, points, Math.sqrt(wall * wall - up * up), (i, along, deep) => {
        if (along > 0) r[i] = Math.min(r[i], Math.max(0, along - deep));
        else if (along + deep > 0) r[i] = 0; // the middle itself is inside the wall
      });
    }
    inner.push({ x, y, z: o.z, r });
  });
  for (let j = inner.length - 2; j >= 0; j--) { // nothing may start further in than the layer above it can reach
    const a = inner[j], b = inner[j + 1], reach = angles.map(() => 0);
    pastDiscs(a.x, a.y, pointsOf(b, 3), STEEPEST * (b.z - a.z), (i, along, deep) => { reach[i] = Math.max(reach[i], along + deep); });
    a.r = a.r.map((r, i) => Math.max(0.02, Math.min(r, reach[i])));
  }
  const end = inner.findIndex(g => Math.max(...g.r) < 0.8);
  return end < 0 ? inner : inner.slice(0, end);
}

/** A closed surface round a stack of rings, with a flat bottom and, if `point` is set, a pointed top. */
function skin(rings, point) {
  const N = rings.length, v = new Float32Array(3 * (N * AROUND + 2)), tris = [];
  rings.forEach((g, j) => angles.forEach((a, i) =>
    v.set([g.x + g.r[i] * Math.cos(a), g.y + g.r[i] * Math.sin(a), g.z], 3 * (j * AROUND + i))));
  const low = N * AROUND, high = low + 1, top = rings[N - 1];
  v.set([rings[0].x, rings[0].y, rings[0].z], 3 * low);
  v.set([top.x, top.y, top.z + (point ? Math.max(...top.r) / STEEPEST : 0)], 3 * high);
  for (let i = 0; i < AROUND; i++) {
    const n = (i + 1) % AROUND, last = (N - 1) * AROUND;
    tris.push(low, n, i, high, last + i, last + n);
    for (let j = 0; j < N - 1; j++) {
      const [a, b, c, d] = [j * AROUND + i, j * AROUND + n, (j + 1) * AROUND + i, (j + 1) * AROUND + n];
      tris.push(a, b, d, a, d, c);
    }
  }
  return { positions: v, indices: new Uint32Array(tris) };
}

export const hornMesh = (shape, o) => skin(outsideRings(shape, o), false);

export function buildHorn(wasm, shape, o) {
  const { outside, hollow } = hornRings(shape, o);
  const solid = ({ positions, indices }) => new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: positions, triVerts: indices }));
  return { body: solid(skin(outside, false)), hollow: solid(skin(hollow, true)) };
}
