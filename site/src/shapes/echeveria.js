// A spoon, hollowed down the middle.
import { lerp, roundOutline } from './math.js';

export default {
  id: 'echeveria', name: 'Echeveria spoon', kind: 'leaf',
  outline: (t, sharpness) => roundOutline(t, sharpness),
  section: (u, T, k, d) => [0, T * lerp(1, 1 - 0.5 * d * (1 - u * u), k)],
  controls: { ridgeCup: 'Spoon depth' },
};
