// A closed lotus bud: five folded petals that meet in a point.
import { lerp } from './math.js';

export default {
  id: 'lotus', name: 'Lotus bud, full tile', kind: 'tile',
  closeIn: 0.15, // how far tips may close in when leaning in: a share of the distance to the middle (0: cannot lean in)
  flick: 0.3,
  profile: (s, tip, full) => (s < 0.4 ? lerp(1, 0.92, s / 0.4) : lerp(0.92, tip, ((s - 0.4) / 0.6) ** lerp(2.2, 1.2, full))),
  section: (a, s, ridge) => 1 - (0.08 + 0.14 * ridge) * (1 - Math.abs(Math.cos(2.5 * a))),
  controls: { ridgeCup: 'Folds' },
  suggested: { reach: 1.9, widthRatio: 0.42, tipSharpness: 1 },
};
