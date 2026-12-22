// Decides, for every base, how many petals it carries and how each one is
// sized, tilted and turned. Pure numbers: no solids are built here.
import { mulberry32 } from './rng.js';
import { closeIn, isHorn, sizeScale } from './shapes/index.js';

const MIN_TILT = 35, MAX_TILT = 75; // any flatter and a petal cannot clear the LED under it
const HORN_MIN = 45, UPRIGHT = 88;   // horns stand over the LED, so they can be as steep as they like
const SWEEP = 115;                   // degrees: the way the upper half of a sweeping panel leans
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const petalsOn = ({ shape, extraReach, ringCount }, ring, maxRing) => {
  return !isHorn(shape) && ring <= extraReach && ring < maxRing ? ringCount : 1;
};

/** The shape of the petals on ring `ring`: its own, or the main shape. */
export const shapeAt = (params, ring) => {
  const own = params[`shapeRing${ring}`];
  return own && own !== 'same' ? own : params.shape;
};
/** The settings as they apply on ring `ring`: the same object when the ring has the main shape. */
const onRing = (params, ring) => {
  const shape = shapeAt(params, ring);
  return shape === params.shape ? params : { ...params, shape };
};

/** Shapes that cannot lean in lean out instead. */
const leanOf = params => (params.lean === 'in' && !closeIn(params.shape) ? 'out' : params.lean);

/** Where a tile leans, before any variation, and how far it is along from the small petals to the big ones. */
function leaning(params, { x, y, ring }, reach) {
  const out = ring === 0 ? 0 : Math.atan2(y, x) * 180 / Math.PI, share = v => (reach > 0 ? v / reach : 1);
  if (leanOf(params) !== 'sweep') return { theta: leanOf(params) === 'in' ? out + 180 : out, b: share(Math.hypot(x, y)) };
  // Two halves that lean away from each other, further the further they are from the line between them.
  const along = alongSweep({ x, y });
  return { theta: along < -1e-6 ? SWEEP + 180 : SWEEP, b: share(Math.abs(along)) };
}
const sweep = params => params.lean === 'sweep';
const alongSweep = ({ x, y }) => x * Math.cos(SWEEP * Math.PI / 180) + y * Math.sin(SWEEP * Math.PI / 180);

/** The centre tile: a ring of six petals round the LED, one leaning out over each edge of the hexagon. */
function cluster(params) {
  const rand = mulberry32(params.seed + 1000003); // its own numbers, so the other petals keep theirs
  const size = 0.7 * params.reach * params.hexSize * params.blendSize * sizeScale(params.shape);
  const v = params.variation;
  return Array.from({ length: 6 }, (_, edge) => {
    const length = size * (1 + 0.1 * v * params.varyLength * (rand() - 0.5));
    const tilt = clamp(params.tiltCentre + 4 * v * params.varyTilt * (rand() - 0.5), MIN_TILT, MAX_TILT);
    // Side by side without touching above the root: a sixth of the circle at the widest point.
    const room = 0.2 * params.hexSize + 0.55 * length * Math.cos(tilt * Math.PI / 180);
    return { length, width: Math.min(params.widthRatio * length, 1.1 * room), tilt, yaw: params.turn ? 60 * edge + params.turn : 60 * edge, front: true };
  });
}

export function petalPlan(params, lay) {
  const rand = mulberry32(params.seed);
  const A = params.hexSize;
  const maxDist = Math.max(...lay.bases.map(b => (sweep(params) ? Math.abs(alongSweep(b)) : Math.hypot(b.x, b.y))));

  return lay.bases.map(({ n, x, y, ring }) => {
    // Everything that depends on the shape is the shape of this ring's petals.
    const here = onRing(params, ring), horn = isHorn(here.shape), lean = leanOf(here);
    // Leaning in, each ring moves in step with its distance, so the tips close up evenly.
    const tiltMiddle = lean === 'in' ? UPRIGHT : params.tiltCentre;
    // Each petal differs a little from the next, by `variation`; horns stand close together, so they differ less.
    const vary = (horn ? 0.5 : 1) * params.variation;
    const [r1, r2, r3] = [rand(), rand(), rand()].map(r => 0.5 + vary * (r - 0.5));
    const { theta, b } = leaning(here, { x, y, ring }, maxDist);
    const length = params.reach * A * lerp(params.blendSize, params.rimSize, b) * (1 + 0.16 * params.varyLength * (r1 - 0.5))
      * sizeScale(here.shape);
    let tilt = horn && ring === 0 && !sweep(params) ? UPRIGHT
      : clamp(lerp(tiltMiddle, params.tiltRim, params.tiltCurve === 1 ? b : b ** params.tiltCurve) + 8 * params.varyTilt * (r2 - 0.5), horn ? HORN_MIN : MIN_TILT, horn ? UPRIGHT : MAX_TILT);
    if (lean === 'in') { // tips may close up only so far, or they would meet
      const most = closeIn(here.shape) * Math.hypot(x, y) / length;
      if (most < 1) tilt = Math.max(tilt, Math.min(UPRIGHT, Math.acos(most) * 180 / Math.PI));
    }
    const spin = 16 * params.varyTurn * (r3 - 0.5);
    const yaw = params.turn ? theta + params.twist + params.turn + spin : theta + params.twist + spin;
    const count = petalsOn(here, ring, lay.maxRing);
    const width = params.widthRatio * length;

    // Every petal leans outward, away from the middle of the panel. Its root stands behind
    // the LED, so it leans over it like a hood, or with `front` on the far side of it.
    const members = ring === 0 && !horn && lean === 'out' ? cluster(here) : Array.from({ length: count }, (_, i) => {
      if (i === 0) return { length, width, tilt, yaw, front: false };
      const shrink = 0.85 - 0.15 * i; // smaller petals stand in front of the main one
      const turn = count === 2 ? 25 : 40 * (i === 1 ? 1 : -1);
      return { length: length * shrink, width: width * shrink, tilt, yaw: yaw + turn, front: true };
    });
    return { n, x, y, ring, shape: here.shape, members };
  });
}

const SAME = 1e-6; // mm and degrees: closer than this, two petals are the same
const sameTurn = (a, b, turn) => Math.abs(a - b - turn) < SAME;

/**
 * Petal pieces that are one part, turned by a multiple of 60° (the foot is a hexagon, and the base has a pin hole in
 * every corner). Returns { types: { first, count }[], of: { type, turn }[] }: `first` is the index of the plan whose
 * piece is the type's part as printed, `turn` how far a plan's piece is turned from it, in degrees.
 */
export function petalTypes(plans) {
  const types = [], of = plans.map((plan, i) => {
    for (const [type, t] of types.entries()) {
      const first = plans[t.first].members, mine = plan.members;
      if (first.length !== mine.length || plans[t.first].shape !== plan.shape) continue; // never one part for two shapes
      const turn = 60 * Math.round((mine[0].yaw - first[0].yaw) / 60);
      const same = mine.every((m, k) => {
        const f = first[k];
        return m.front === f.front && sameTurn(m.yaw, f.yaw, turn)
          && ['length', 'width', 'tilt'].every(key => Math.abs(m[key] - f[key]) < SAME);
      });
      if (same) { t.count++; return { type, turn }; }
    }
    types.push({ first: i, count: 1 });
    return { type: types.length - 1, turn: 0 };
  });
  return { types, of };
}

// Letters seven segments can show without looking like a digit, or like one another turned upside down
// (a type's foot goes on turned any way): so no P, which is d turned round.
export const LETTERS = 'AbCdEFHJLnortUy';
/** A type's name, as cut under its foot: A, b, C, … then two letters. */
export const typeName = i => (i < LETTERS.length ? LETTERS[i] : LETTERS[Math.floor(i / LETTERS.length) - 1] + LETTERS[i % LETTERS.length]);
