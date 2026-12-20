// A teardrop that turns as it rises and sways like a flame.
import { lerp } from './math.js';

export default {
  id: 'flame', name: 'Flame, full tile', kind: 'tile',
  closeIn: 0.4, // how far tips may close in when leaning in: a share of the distance to the middle (0: cannot lean in)
  flick: 0.2, wave: 0.07,
  profile: (s, tip, full) => tip + (1 - tip) * (1 - s) ** lerp(1.6, 0.8, full),
  section: (a, s, ridge) => (1 + (0.25 + 0.2 * ridge) * Math.cos(a - Math.PI - 1.8 * s)) / (1.25 + 0.2 * ridge),
  controls: { ridgeCup: 'Swirl' },
  suggested: { reach: 1.8, widthRatio: 0.5 },
};
