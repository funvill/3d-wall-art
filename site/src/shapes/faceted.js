// A blade of a few flat faces, with no fillet at the root.
import { lerp, roundOutline } from './math.js';

export default {
  id: 'faceted', name: 'Faceted blade', kind: 'leaf',
  grid: [8, 3],
  flare: false,
  outline: (t, sharpness) => roundOutline(t, sharpness),
  section: (u, T, k) => [0, T * lerp(1, 0.4 + 0.6 * (1 - Math.abs(u)), k)],
  controls: { ridgeCup: null, ruffle: null, ruffleWaves: null },
};
