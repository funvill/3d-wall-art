// The six petal bodies: one grid mesh with a different outline and section per shape.
// x runs from the root (0) to the tip (length), y across, z toward the viewer.
// The body carries on below x = 0 by `sink`, to be buried in the petal's foot.
export const SHAPES = ['agave', 'echeveria', 'quill', 'teardrop', 'faceted', 'pinecone'];

const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, t) => {
  const s = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
};
const MIN_HALF_WIDTH = 0.6; // blunt tip
const FLARE = 2.5, FLARE_LEN = 9; // fillet where the petal leaves its foot

/** Half width along the petal, as a share of the widest point; `root` is that share at the foot. */
function outline(shape, t, sharpness, root) {
  if (shape === 'pinecone') return 1 - Math.abs(2 * t - 1) ** 1.5;
  if (shape !== 'agave') return Math.sin(Math.PI * t ** 0.7) ** (0.5 + sharpness);
  // Spade: swells to the shoulders, then an S-curve runs out into the point.
  const shoulder = 0.58;
  if (t < shoulder) return lerp(root, 1, Math.sin(Math.PI / 2 * t / shoulder) ** 1.3);
  return ((1 + Math.cos(Math.PI * (t - shoulder) / (1 - shoulder))) / 2) ** (0.5 + 0.6 * sharpness);
}

/** Back and front heights across the petal; u runs from -1 to 1. */
const SECTIONS = {
  teardrop: (u, T, k) => [0, T * lerp(1, 0.35 + 0.65 * (1 - u * u), k)],
  echeveria: (u, T, k, d) => [0, T * lerp(1, 1 - 0.5 * d * (1 - u * u), k)],
  pinecone: (u, T, k) => [0, T * lerp(1, 2 * (1 - 0.6 * Math.abs(u)), k)],
  faceted: (u, T, k) => [0, T * lerp(1, 0.4 + 0.6 * (1 - Math.abs(u)), k)],
  quill: (u, T, k, d, hw) => { const h = k * 1.2 * d * hw * u * u; return [h, h + T]; },
  // A channel folded down the middle, inside a raised rim that closes before the tip.
  agave: (u, T, k, d, hw, t) => {
    const fold = -k * d * hw * (1 - Math.abs(u));
    const rim = k * 0.5 * T * smoothstep(0.7, 0.85, Math.abs(u) + 0.85 * smoothstep(0.68, 0.84, t));
    return [fold, fold + T + rim];
  },
};

export function buildPetalBody(wasm, shape, o) {
  const [N, M] = { faceted: [8, 3], agave: [40, 21] }[shape] ?? [32, 9];
  const { length: L, sink, rootHalf, minWall } = o;

  const verts = new Float32Array(N * M * 2 * 3);
  const top = (j, i) => j * M + i, bottom = (j, i) => N * M + j * M + i;
  for (let j = 0; j < N; j++) {
    const x = lerp(-sink, L, j / (N - 1)), t = Math.max(0, x / L);
    const flare = shape === 'faceted' ? 0 : FLARE * Math.max(0, 1 - Math.max(0, x) / FLARE_LEN) ** 2;
    const free = (o.width / 2) * outline(shape, Math.min(t, 1), o.tipSharpness, Math.min(1, 2 * rootHalf / o.width));
    const hw = Math.max(free, rootHalf * (1 - smoothstep(0.2, 0.8, t)), MIN_HALF_WIDTH) + flare;
    const k = smoothstep(0, 0.35, t), cup = shape === 'agave' ? smoothstep(-0.1, 0.2, t) : k;
    const T = Math.max(minWall, lerp(o.rootT, o.thickness, k) * (1 - 0.6 * t ** 3));
    const curl = o.tipCurl * 0.25 * L * Math.max(0, (t - 0.5) / 0.5) ** 2;
    for (let i = 0; i < M; i++) {
      const u = -1 + 2 * i / (M - 1);
      const [back, front] = SECTIONS[shape](u, T, cup, o.ridgeCup, hw, t);
      verts.set([x, u * hw, curl + Math.max(back + minWall, front) + flare], 3 * top(j, i));
      verts.set([x, u * hw, curl + back - flare], 3 * bottom(j, i));
    }
  }

  const tris = [];
  for (let j = 0; j < N - 1; j++)
    for (let i = 0; i < M - 1; i++) {
      tris.push(top(j, i), top(j + 1, i), top(j + 1, i + 1), top(j, i), top(j + 1, i + 1), top(j, i + 1));
      tris.push(bottom(j, i), bottom(j + 1, i + 1), bottom(j + 1, i), bottom(j, i), bottom(j, i + 1), bottom(j + 1, i + 1));
    }
  const rim = []; // counter-clockwise seen from the front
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
