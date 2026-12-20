// A plain teardrop, thicker down the middle.
import { lerp, roundOutline } from './math.js';

export default {
  id: 'teardrop', name: 'Teardrop', kind: 'leaf',
  outline: (t, sharpness) => roundOutline(t, sharpness),
  section: (u, T, k) => [0, T * lerp(1, 0.35 + 0.65 * (1 - u * u), k)],
  controls: { ridgeCup: null },
};
