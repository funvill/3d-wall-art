// A six-sided shard with a bevelled point. It stays lined up with its hexagon.
import { lerp } from './math.js';

export default {
  id: 'crystal', name: 'Crystal, full tile', kind: 'tile',
  closeIn: 0.25, // how far tips may close in when leaning in: a share of the distance to the middle (0: cannot lean in)
  flick: 0, flat: true,
  profile: (s, tip, full) => {
    const knee = lerp(0.35, 0.8, full);
    return s < knee ? lerp(1, 0.66, s / knee) : lerp(0.66, tip, (s - knee) / (1 - knee));
  },
  controls: { ridgeCup: null, sway: null, bladeTwist: null },
  suggested: {},
};
