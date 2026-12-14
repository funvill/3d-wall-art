// The six petal bodies: one grid mesh with a different cross-section per shape.
import { ROOT_T } from './constants.js';

export const SHAPES = ['agave', 'echeveria', 'quill', 'teardrop', 'faceted', 'pinecone'];

const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, t) => {
  const s = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
};
const MIN_HALF_WIDTH = 0.6;   // blunt tip
const ROOT_HALF_WIDTH = 5.4;  // room for the pin socket

/** Bottom and top heights across the petal; u runs from -1 to 1. */
const SECTIONS = {
  teardrop: (u, T, k) => [0, T * lerp(1, 0.35 + 0.65 * (1 - u * u), k)],
  echeveria: (u, T, k, d) => [0, T * lerp(1, 1 - 0.5 * d * (1 - u * u), k)],
  pinecone: (u, T, k) => [0, T * lerp(1, 2 * (1 - 0.6 * Math.abs(u)), k)],
  faceted: (u, T, k) => [0, T * lerp(1, 0.4 + 0.6 * (1 - Math.abs(u)), k)],
  agave: (u, T, k, d, hw) => { const h = k * d * hw * (1 - Math.abs(u)); return [h, h + T]; },
  quill: (u, T, k, d, hw) => { const h = k * 1.2 * d * hw * u * u; return [h, h + T]; },
};

export function buildPetalBody(wasm, shape, o) {
  const [N, M] = shape === 'faceted' ? [6, 3] : [24, 9];
  const { length: L, rootLen, minWall } = o;
  const section = SECTIONS[shape];

  const halfWidth = t => {
    const free = shape === 'pinecone'
      ? 1 - Math.abs(2 * t - 1) ** 1.5
      : Math.sin(Math.PI * t ** 0.7) ** (0.5 + o.tipSharpness);
    return Math.max((o.width / 2) * free, t * L <= rootLen ? ROOT_HALF_WIDTH : MIN_HALF_WIDTH);
  };

  const verts = new Float32Array(N * M * 2 * 3);
  const top = (j, i) => j * M + i, bottom = (j, i) => N * M + j * M + i;
  for (let j = 0; j < N; j++) {
    const t = 0.02 + 0.96 * j / (N - 1);
    const hw = halfWidth(t);
    const k = smoothstep(rootLen / L, rootLen / L + 0.2, t);
    const T = Math.max(minWall, lerp(ROOT_T, o.thickness, k) * (1 - 0.6 * t ** 3));
    const curl = o.tipCurl * 0.25 * L * Math.max(0, (t - 0.5) / 0.5) ** 2;
    for (let i = 0; i < M; i++) {
      const u = -1 + 2 * i / (M - 1);
      const [zb, zt] = section(u, T, k, o.ridgeCup, hw);
      verts.set([t * L, u * hw, curl + Math.max(zb + minWall, zt)], 3 * top(j, i));
      verts.set([t * L, u * hw, curl + zb], 3 * bottom(j, i));
    }
  }

  const tris = [];
  for (let j = 0; j < N - 1; j++)
    for (let i = 0; i < M - 1; i++) {
      tris.push(top(j, i), top(j + 1, i), top(j + 1, i + 1), top(j, i), top(j + 1, i + 1), top(j, i + 1));
      tris.push(bottom(j, i), bottom(j + 1, i + 1), bottom(j + 1, i), bottom(j, i), bottom(j, i + 1), bottom(j + 1, i + 1));
    }
  const rim = []; // counter-clockwise seen from above
  for (let j = 0; j < N - 1; j++) rim.push([j, 0]);
  for (let i = 0; i < M - 1; i++) rim.push([N - 1, i]);
  for (let j = N - 1; j > 0; j--) rim.push([j, M - 1]);
  for (let i = M - 1; i > 0; i--) rim.push([0, i]);
  rim.forEach((p, n) => {
    const q = rim[(n + 1) % rim.length];
    tris.push(bottom(...p), bottom(...q), top(...q), bottom(...p), top(...q), top(...p));
  });
  return new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: verts, triVerts: new Uint32Array(tris) }));
}
