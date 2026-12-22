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

export const EFFECTS = { 'One colour': 'solid', 'Centre to rim': 'blend', Ripple: 'ripple', Rainbow: 'rainbow', Twinkle: 'twinkle' };
export const isMoving = effect => ['ripple', 'rainbow', 'twinkle'].includes(effect);

const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const dim = (c, k) => c.map(x => x * k);
const hue = h => [0, 1 / 3, 2 / 3].map(o => {
  const d = Math.abs(((h - o) % 1 + 1.5) % 1 - 0.5); // distance round the wheel from red, green or blue
  return Math.max(0, 1 - 3 * d);
});

// Light spreads from flower to flower through the petals, softening every difference, so the moving effects dip
// nearly to dark and the second colour of Centre to rim is turned down (the first wall, Dec 21, 2026).
const RIM = 0.55, RIPPLE_LOW = 0.06, TWINKLE_LOW = 0.05;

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
    return a;
  });
}
