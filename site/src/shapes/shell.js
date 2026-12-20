// A ribbed fan, flat across the way it leans, with a round top.
import { lerp } from './math.js';

export default {
  id: 'shell', name: 'Scallop shell, full tile', kind: 'tile',
  closeIn: 0, // how far tips may close in when leaning in: a share of the distance to the middle (0: cannot lean in)
  flick: 0.25,
  profile: (s, tip, full) => {
    const edge = lerp(0.5, 0.8, full);
    return s < edge ? 1 : Math.max(tip, Math.sqrt(Math.max(0, 1 - ((s - edge) / (1 - edge)) ** 2)));
  },
  section: (a, s, ridge) => (1 - (0.04 + 0.08 * ridge) * (1 - Math.abs(Math.cos(3.5 * a))))
    / Math.sqrt((Math.cos(a) / 0.5) ** 2 + Math.sin(a) ** 2),
  controls: { ridgeCup: 'Ribs' },
  suggested: { reach: 1.2, widthRatio: 0.75 },
};
