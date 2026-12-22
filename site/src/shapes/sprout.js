// A bulb that draws out into a finger with a round end.
import { lerp, smoothstep } from './math.js';

export default {
  id: 'sprout', name: 'Sprout, full tile', kind: 'tile',
  closeIn: 0.4, // how far tips may close in when leaning in: a share of the distance to the middle (0: cannot lean in)
  flick: 0.35,
  profile: (s, tip, full) => lerp(1, tip, smoothstep(0.02, lerp(0.6, 1, full), s)) + 0.2 * tip * smoothstep(0.85, 0.97, s),
  section: () => 1,
  controls: { ridgeCup: null, bladeTwist: null }, // round all the way: nothing to turn
  suggested: {},
};
