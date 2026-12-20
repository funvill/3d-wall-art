// A short, thick scale, widest in the middle.
import { lerp } from './math.js';

export default {
  id: 'pinecone', name: 'Pinecone scale', kind: 'leaf',
  sizeScale: 0.6, // scales are short
  outline: t => 1 - Math.abs(2 * t - 1) ** 1.5,
  section: (u, T, k) => [0, T * lerp(1, 2 * (1 - 0.6 * Math.abs(u)), k)],
  controls: { ridgeCup: null, tipSharpness: null },
};
