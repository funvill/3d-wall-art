// Decides, for every base, how many petals it carries and how each one is
// sized, tilted and turned. Pure numbers: no solids are built here.
import { mulberry32 } from './rng.js';
import { isHorn } from './hornShape.js';

const MIN_TILT = 35, MAX_TILT = 75; // any flatter and a petal cannot clear the LED under it
const HORN_MIN = 45, UPRIGHT = 88;   // horns stand over the LED, so they can be as steep as they like
const SWEEP = 115;                   // degrees: the way the upper half of a sweeping panel leans
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const petalsOn = ({ shape, extraReach, ringCount }, ring, maxRing) => {
  if (shape === 'lotus') return 2; // always a small leaf in front of a big one, with the LED in between
  return !isHorn(shape) && ring <= extraReach && ring < maxRing ? ringCount : 1;
};

/** Leaning in only works for horns: leaves would all meet over the middle. */
const leanOf = params => (params.lean === 'in' && !isHorn(params.shape) ? 'out' : params.lean);

/** Where a tile leans, before any variation, and how far it is along from the small petals to the big ones. */
function leaning(params, { x, y, ring }, reach) {
  const out = ring === 0 ? 0 : Math.atan2(y, x) * 180 / Math.PI, share = v => (reach > 0 ? v / reach : 1);
  if (leanOf(params) !== 'sweep') return { theta: leanOf(params) === 'in' ? out + 180 : out, b: share(Math.hypot(x, y)) };
  // Two halves that lean away from each other, further the further they are from the line between them.
  const along = alongSweep({ x, y });
  return { theta: along < -1e-6 ? SWEEP + 180 : SWEEP, b: share(Math.abs(along)) };
}
const alongSweep = ({ x, y }) => x * Math.cos(SWEEP * Math.PI / 180) + y * Math.sin(SWEEP * Math.PI / 180);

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
  const horn = isHorn(params.shape), lean = leanOf(params), sweep = lean === 'sweep';
  // Leaning in, each ring moves in step with its distance, so the tips close up evenly.
  const tiltMiddle = lean === 'in' ? UPRIGHT : params.tiltCentre;
  const maxDist = Math.max(...lay.bases.map(b => (sweep ? Math.abs(alongSweep(b)) : Math.hypot(b.x, b.y))));

  return lay.bases.map(({ n, x, y, ring }) => {
    const vary = horn ? 0.5 : 1; // horns stand close together, so they differ less
    const [r1, r2, r3] = [rand(), rand(), rand()].map(r => 0.5 + vary * (r - 0.5));
    const { theta, b } = leaning(params, { x, y, ring }, maxDist);
    const length = params.reach * A * lerp(params.blendSize, 1, b) * (1 + 0.16 * (r1 - 0.5))
      * (params.shape === 'pinecone' ? 0.6 : 1);
    let tilt = horn && ring === 0 && !sweep ? UPRIGHT
      : clamp(lerp(tiltMiddle, params.tiltRim, b) + 8 * (r2 - 0.5), horn ? HORN_MIN : MIN_TILT, horn ? UPRIGHT : MAX_TILT);
    if (lean === 'in') { // tips may close up only so far, or they would meet
      const most = (params.shape === 'crystal' ? 0.25 : 0.4) * Math.hypot(x, y) / length;
      if (most < 1) tilt = Math.max(tilt, Math.min(UPRIGHT, Math.acos(most) * 180 / Math.PI));
    }
    const yaw = theta + params.twist + 16 * (r3 - 0.5);
    const count = petalsOn(params, ring, lay.maxRing);
    const width = params.widthRatio * length;

    // Every petal leans outward, away from the middle of the panel. Its root stands behind
    // the LED, so it leans over it like a hood, or with `front` on the far side of it.
    const members = ring === 0 && !horn && lean === 'out' ? cluster(params) : Array.from({ length: count }, (_, i) => {
      if (i === 0) return { length, width, tilt, yaw, front: false };
      const shrink = 0.85 - 0.15 * i; // smaller petals stand in front of the main one
      if (params.shape === 'lotus') return { length: 0.62 * length, width: 0.62 * width, tilt, yaw, front: true };
      const turn = count === 2 ? 25 : 40 * (i === 1 ? 1 : -1);
      return { length: length * shrink, width: width * shrink, tilt, yaw: yaw + turn, front: true };
    });
    return { n, x, y, ring, members };
  });
}
