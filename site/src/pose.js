// Decides, for every base, how many petals it carries and how each one is
// sized, tilted and turned. Pure numbers: no solids are built here.
import { mulberry32 } from './rng.js';

const GOLDEN = 137.508;
const MIN_TILT = 15, MAX_TILT = 75;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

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
    const tilt = clamp(lerp(params.tiltCentre, params.tiltRim, b) + 8 * (r2 - 0.5), MIN_TILT, MAX_TILT);
    const yaw = theta + params.twist + 16 * (r3 - 0.5);
    const count = petalsOn(params, ring, lay.maxRing);
    const width = params.widthRatio * length;

    // `offset` is how far from the middle of the foot, along its yaw, a petal grows.
    const members = Array.from({ length: count }, (_, i) => {
      if (count === 1) return { length, width, tilt, yaw, offset: 0 };
      if (ring === 0) { // the bud: a small golden-angle spiral, steepest in the middle
        const f = i / (count - 1), len = A * lerp(0.45, 0.85, f);
        return { length: len, width: 0.6 * len, tilt: lerp(MAX_TILT, 55, f), yaw: GOLDEN * i, offset: A * lerp(0.06, 0.2, f) };
      }
      const turn = i === 0 ? 0 : 35 * (i % 2 ? 1 : -1); // smaller petals stand behind the main one
      const shrink = 1 - 0.25 * i;
      return {
        length: length * shrink, width: width * shrink, tilt: Math.min(MAX_TILT, tilt + 12 * i),
        yaw: yaw + turn, offset: A * (0.12 - 0.17 * i),
      };
    });
    return { n, x, y, ring, members };
  });
}
