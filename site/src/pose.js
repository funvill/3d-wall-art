// Decides, for every base, how many petals it carries and how each one is
// sized, tilted and turned. Pure numbers: no solids are built here.
import { mulberry32 } from './rng.js';

const MIN_TILT = 35, MAX_TILT = 75; // any flatter and a petal cannot clear the LED under it
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const petalsOn = (params, ring, maxRing) => (ring <= params.extraReach && ring < maxRing ? params.ringCount : 1);

/** The centre tile: a ring of six petals round the LED, one leaning out over each edge of the hexagon. */
function cluster(params) {
  const rand = mulberry32(params.seed + 1000003); // its own numbers, so the other petals keep theirs
  const size = 0.7 * params.reach * params.hexSize * params.blendSize * (params.shape === 'pinecone' ? 0.6 : 1);
  return Array.from({ length: 6 }, (_, edge) => {
    const length = size * (1 + 0.1 * (rand() - 0.5));
    const tilt = clamp(params.tiltCentre + 4 * (rand() - 0.5), MIN_TILT, MAX_TILT);
    // Side by side without touching above the root: a sixth of the circle at the widest point.
    const room = 0.2 * params.hexSize + 0.55 * length * Math.cos(tilt * Math.PI / 180);
    return { length, width: Math.min(params.widthRatio * length, 1.1 * room), tilt, yaw: 60 * edge, front: true };
  });
}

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

    // Every petal leans outward, away from the middle of the panel. Its root stands behind
    // the LED, so it leans over it like a hood, or with `front` on the far side of it.
    const members = ring === 0 ? cluster(params) : Array.from({ length: count }, (_, i) => {
      if (i === 0) return { length, width, tilt, yaw, front: false };
      const shrink = 0.85 - 0.15 * i; // smaller petals stand in front of the main one
      const turn = count === 2 ? 25 : 40 * (i === 1 ? 1 : -1);
      return { length: length * shrink, width: width * shrink, tilt, yaw: yaw + turn, front: true };
    });
    return { n, x, y, ring, members };
  });
}
