// Decides, for every base, how many petals it carries and how each one is
// sized, tilted and turned. Pure numbers: no solids are built here.
import { mulberry32 } from './rng.js';

const GOLDEN = 137.508;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const rad = deg => deg * Math.PI / 180;

const petalsOn = (params, ring, maxRing) => {
  if (ring === 0) return params.budCount;
  return ring <= params.extraReach && ring < maxRing ? params.ringCount : 1;
};

export function petalPlan(params, lay) {
  const rand = mulberry32(params.seed);
  const A = params.hexSize;
  const maxDist = Math.max(...lay.bases.map(b => Math.hypot(b.x, b.y)));

  return lay.bases.map(({ n, x, y, ring }) => {
    const [r1, r2, r3] = [rand(), rand(), rand()];
    const b = maxDist > 0 ? Math.hypot(x, y) / maxDist : 1;
    const theta = ring === 0 ? 0 : Math.atan2(y, x) * 180 / Math.PI;
    const length = params.reach * A * lerp(params.blendSize, 1, b) * (1 + 0.16 * (r1 - 0.5))
      * (params.shape === 'pinecone' ? 0.6 : 1);
    const tilt = clamp(lerp(params.tiltCentre, params.tiltRim, b) + 8 * (r2 - 0.5), 15, 60);
    const yaw = theta + params.twist + 16 * (r3 - 0.5);
    const count = petalsOn(params, ring, lay.maxRing);
    const at = { n, x, y, ring, cluster: count > 1 };

    if (count === 1) {
      const half = 4.15 / Math.cos(rad(tilt)); // pin socket's reach along the sloped root
      const xs = Math.max(0.22 * length, half + 7.5);
      const lift = 2 * Math.ceil((xs * Math.sin(rad(tilt)) + 1.5) / 2);
      const rootLen = xs + half + 1.5;
      return { ...at, lift, members: [{ length, width: params.widthRatio * length, tilt, yaw, rootLen, xs }] };
    }
    const members = Array.from({ length: count }, (_, i) => {
      const f = i / (count - 1);
      const m = ring === 0
        ? { yaw: GOLDEN * i, tilt: lerp(60, 45, f), length: A * lerp(0.45, 0.85, f) }
        : { yaw: yaw + 40 * (i - (count - 1) / 2), tilt: Math.min(60, tilt + 12 * i), length: length * (1 - 0.2 * i) };
      return { ...m, width: 0.5 * m.length, rootLen: 0.25 * m.length, xs: 3 };
    });
    return { ...at, lift: 2, members };
  });
}
