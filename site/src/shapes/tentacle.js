// Three lobes winding up a wavy arm.
import { lerp } from './math.js';

export default {
  id: 'tentacle', name: 'Tentacle, full tile', kind: 'tile',
  closeIn: 0.4, // how far tips may close in when leaning in: a share of the distance to the middle (0: cannot lean in)
  flick: 0, wave: 0.05,
  profile: (s, tip, full) => tip + (1 - tip) * (1 - s) ** lerp(1.8, 0.9, full),
  section: (a, s, ridge) => { const g = 0.08 + 0.2 * ridge; return (1 + g * Math.cos(3 * (a - 2.6 * s))) / (1 + g); },
  controls: { ridgeCup: 'Lobes' },
  suggested: { reach: 1.9 },
};
