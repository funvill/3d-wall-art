// A ridged horn, sharp along its front, back and sides.
import { lerp } from './math.js';

export default {
  id: 'horn', name: 'Horn, full tile', kind: 'tile',
  closeIn: 0.4, // how far tips may close in when leaning in: a share of the distance to the middle (0: cannot lean in)
  flick: 0.45,
  profile: (s, tip, full) => tip + (1 - tip) * (1 - s) ** lerp(1.9, 0.8, full),
  section: (a, s, ridge) => {
    const p = lerp(2, 1.15, Math.min(1, 1.4 * ridge));
    return (Math.abs(Math.cos(a)) ** p + Math.abs(Math.sin(a)) ** p) ** (-1 / p);
  },
  controls: { ridgeCup: 'Ridges' },
  suggested: { widthRatio: 0.65 },
};
