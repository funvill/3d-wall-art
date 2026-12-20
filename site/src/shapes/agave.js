// A spade with a channel folded down the middle, inside a raised rim that closes before the tip.
import { lerp, smoothstep } from './math.js';

export default {
  id: 'agave', name: 'Agave leaf', kind: 'leaf',
  grid: [40, 21],
  cup: 1,
  cupEarly: true, // the channel starts right at the root
  // Spade: swells to the shoulders, then an S-curve runs out into the point.
  outline(t, sharpness, root) {
    const shoulder = 0.58;
    if (t < shoulder) return lerp(root, 1, Math.sin(Math.PI / 2 * t / shoulder) ** 1.3);
    return ((1 + Math.cos(Math.PI * (t - shoulder) / (1 - shoulder))) / 2) ** (0.5 + 0.6 * sharpness);
  },
  section(u, T, rise, crest, k, t) {
    const fold = crest - rise * (1 - Math.abs(u));
    const rim = k * 0.5 * T * smoothstep(0.7, 0.85, Math.abs(u) + 0.85 * smoothstep(0.68, 0.84, t));
    return [fold, fold + T + rim];
  },
  controls: { ridgeCup: 'Channel depth' },
};
