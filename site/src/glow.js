// How far the light of each LED gets through the petals, and the colours of the LEDs.
// Plain numbers only: lightView.js turns them into a picture.
import { thicknessBetween } from './rays.js';

// mm of plastic that cuts the light to about a third: white, and translucent (or natural) filament.
export const FILAMENTS = { White: 1.1, 'Translucent or natural': 4.5 };

/**
 * For each point, the share of each LED's light that arrives: 1 in the open, next to
 * nothing behind a petal, in between where the plastic is thin. `leds` are [x, y, z];
 * `blockers` are { tree, x, y }, all in the frame of the points. Points under `floor` stay dark.
 */
export function lightArriving({ points, stride, count, leds, range, floor, blockers, soak = FILAMENTS.White }) {
  const slots = leds.length, out = new Float32Array(count * slots);
  for (let i = 0; i < count; i++) {
    const x = points[stride * i], y = points[stride * i + 1], z = points[stride * i + 2];
    if (z < floor) continue;
    for (let k = 0; k < slots; k++) {
      // Aim a hair off centre, so rays do not run exactly along edges of a symmetric shape.
      const lx = leds[k][0] + 0.0137, ly = leds[k][1] + 0.0071, lz = leds[k][2];
      if (Math.hypot(lx - x, ly - y, lz - z) > range) continue;
      let solid = 0;
      for (const { tree, x: ox, y: oy } of blockers) {
        solid += thicknessBetween(tree, x - ox, y - oy, z, lx - ox, ly - oy, lz);
        if (solid > 6 * soak) break;
      }
      out[slots * i + k] = Math.exp(-solid / soak);
    }
  }
  return out;
}

// The firmware in firmware/ has the same effects, in the same order: keep them in step.
export const EFFECTS = {
  'One colour': 'solid', 'Centre to rim': 'blend', Ripple: 'ripple', Rainbow: 'rainbow', Twinkle: 'twinkle',
  'Rainbow wash': 'wash', 'Rainbow rings': 'rings', 'Rainbow burst': 'burst', 'Two-colour burst': 'burst2', Spin: 'spin',
  Heartbeat: 'heartbeat', Breathe: 'breathe', Sparkle: 'sparkle', Fire: 'fire', Fireflies: 'fireflies',
};
/** Which of the two picked colours each effect uses. */
export const COLOURS_USED = {
  solid: 'a', blend: 'ab', ripple: 'ab', rainbow: '', twinkle: 'ab', wash: '', rings: '', burst: '', burst2: 'ab',
  spin: 'ab', heartbeat: 'a', breathe: 'a', sparkle: 'b', fire: '', fireflies: '',
};
export const isMoving = effect => !['solid', 'blend'].includes(effect);

const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const dim = (c, k) => c.map(x => x * k);
const hue = h => [0, 1 / 3, 2 / 3].map(o => {
  const d = Math.abs(((h - o) % 1 + 1.5) % 1 - 0.5); // distance round the wheel from red, green or blue
  return Math.max(0, 1 - 3 * d);
});

// Light spreads from flower to flower through the petals, softening every difference, so the moving effects dip
// nearly to dark and the second colour of Centre to rim is turned down (the first wall, Dec 21, 2026).
const RIM = 0.55, RIPPLE_LOW = 0.06, TWINKLE_LOW = 0.05;
const EPS = 1e-4; // keeps whole steps of time the same here and in the firmware's single-precision maths
const frac = x => x - Math.floor(x);
/** A bright ring leaving the middle: `u` from 0 to 1 over one burst. */
const burstRing = (out, u) => Math.exp(-(((out - (1.5 * u - 0.25)) / 0.22) ** 2)) * (1 - 0.6 * u);
/** A number from 0 to 2^32 - 1 for a step of time and a base, the same in the firmware. */
const mash = (step, n) => {
  let x = (Math.imul(step, 73856093) ^ Math.imul(n, 19349663)) >>> 0;
  x = (x ^ x >>> 13) >>> 0; x = Math.imul(x, 0x5bd1e995) >>> 0;
  return (x ^ x >>> 15) >>> 0;
};

// Fireflies: a few LEDs glow at a time, each for FLY_MS in one colour, starting evenly spaced so no two peak together.
// Every LED has one turn in each round, in a new order: the odd bases, then the even ones, so none is called again
// while it still glows.
const FLY_MS = 8000, FLY_ROUNDS = 16;
function firefly(base, time, count) {
  const flies = Math.min(Math.max(3, Math.floor(count / 8)), Math.floor(count / 2) + 1), step = Math.floor(FLY_MS / flies);
  const glow = step * flies, period = FLY_ROUNDS * count * step, ms = time * 1000 % period, now = Math.floor(ms / (count * step));
  for (const back of [0, 1]) { // a glow can run on into the next round
    const round = (now + FLY_ROUNDS - back) % FLY_ROUNDS, mine = mash(round, base);
    let turn = base % 2 ? 0 : Math.ceil(count / 2);
    for (let n = base % 2 ? 1 : 2; n <= count; n += 2) {
      const other = mash(round, n);
      if (other < mine || other === mine && n < base) turn++;
    }
    const start = round * count + turn, age = (ms + period - start * step) % period;
    if (age < glow) return dim(hue(frac(0.618034 * start + 0.25 * mash(start, 0) / 4294967296)), Math.sin(Math.PI * age / glow) ** 2);
  }
  return [0, 0, 0];
}

/** Linear colour of every LED at `time` seconds. `leds` are { x, y }; a and b are the two picked colours. */
export function ledColours(effect, leds, time, a, b) {
  const far = Math.max(1, ...leds.map(l => Math.hypot(l.x, l.y)));
  return leds.map(({ x, y }, i) => {
    const out = Math.hypot(x, y) / far, turn = Math.atan2(y, x) / (2 * Math.PI);
    if (effect === 'blend') return mix(a, dim(b, RIM), out * out);
    if (effect === 'ripple') {
      const wave = 0.5 + 0.5 * Math.cos(2 * Math.PI * (out - 0.3 * time));
      return dim(mix(b, a, wave), RIPPLE_LOW + (1 - RIPPLE_LOW) * wave * wave);
    }
    if (effect === 'rainbow') return hue(turn + 0.35 * out - 0.06 * time);
    if (effect === 'twinkle') {
      const phase = time * (0.8 + 0.37 * (i * 7 % 5)) + 2.4 * i, glow = 0.5 + 0.5 * Math.sin(phase + 2.1);
      return dim(mix(a, b, 0.5 + 0.5 * Math.sin(phase)), TWINKLE_LOW + (1 - TWINKLE_LOW) * glow * glow);
    }
    if (effect === 'wash') return hue(time / 24);
    if (effect === 'rings') return hue(0.7 * out - time / 6);
    if (effect === 'burst') {
      const step = time / 2.5 + EPS;
      return dim(hue((Math.floor(step) % 6) / 6), burstRing(out, frac(step)));
    }
    if (effect === 'burst2') {
      const step = time / 2.5 + EPS;
      return dim(Math.floor(step) % 2 ? b : a, burstRing(out, frac(step)));
    }
    if (effect === 'spin') return mix(dim(b, 0.08), a, Math.max(0, Math.cos(2 * Math.PI * (turn - time / 4))) ** 6);
    if (effect === 'heartbeat') {
      const beat = frac((time - 0.3 * out) / 1.4);
      return dim(a, Math.min(1, 0.04 + Math.exp(-(((beat - 0.08) / 0.05) ** 2)) + 0.6 * Math.exp(-(((beat - 0.3) / 0.06) ** 2))));
    }
    if (effect === 'breathe') return dim(a, 0.04 + 0.96 * (0.5 - 0.5 * Math.cos(2 * Math.PI * time / 6)) ** 2);
    if (effect === 'sparkle') {
      const step = time * 3 + EPS, flash = mash(Math.floor(step) % 180, i + 1) % 6 === 0 ? (1 - frac(step)) ** 2 : 0;
      return mix(dim(b, 0.12), [1, 1, 1], flash);
    }
    if (effect === 'fireflies') return firefly(i + 1, time, leds.length);
    if (effect === 'fire') {
      const step = time * 5 + EPS, s = Math.floor(step) % 300, e = frac(step) ** 2 * (3 - 2 * frac(step));
      const v0 = mash(s, i + 1) / 4294967296, v = v0 + (mash((s + 1) % 300, i + 1) / 4294967296 - v0) * e;
      return dim([1, 0.12 + 0.5 * v, 0.02 + 0.06 * v], 0.3 + 0.7 * v);
    }
    return a;
  });
}
