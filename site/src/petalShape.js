// The engine for leaf-like petal bodies: one grid mesh, with the outline and section of the shape (see shapes/).
// Shapes that fill the whole hexagon are in hornShape.js.
// x runs from the root (0) to the tip (length), y across, z toward the viewer.
// The body carries on below x = 0 by `sink`, to be buried in the petal's foot.
import { LEAVES, SHAPES, shapeOf } from './shapes/index.js';
import { lerp, smoothstep } from './shapes/math.js';

export { LEAVES, SHAPES };

const MIN_HALF_WIDTH = 0.6; // blunt tip
const FLARE = 2.5, FLARE_LEN = 9; // fillet where the petal leaves its foot
const RUFFLE = 0.12;   // edge ruffle at 1: up and down by this share of the half width
const SIDE_BEND = 0.25; // sideways bend at 1: the tip moves this share of the length
const ARCH = 0.15;      // arch at 1: the middle bows out by this share of the length
const WAIST = 0.65;     // narrow stem at 1: the root is this much narrower
const TWIST = Math.PI / 2; // twist along the length at 1: the tip is turned this far

/** Where a leaf is widest: `widest` 0.5 keeps the shape's own outline, lower moves it toward the root, higher toward
 * the tip. The ends stay where they are. */
export const outlineAt = (t, widest = 0.5) => (widest === 0.5 ? t : t ** (3 ** (2 * widest - 1)));

/** The closed surface of a petal, as corner positions and triangles. */
export function petalMesh(shape, o) {
  const leaf = shapeOf(shape), [N, M] = leaf.grid ?? [32, 9];
  const { length: L, sink, rootHalf, minWall } = o, ruffle = o.ruffle ?? 0, bend = o.sideBend ?? 0;
  const arch = o.arch ?? 0, twist = o.twist ?? 0, waist = o.waist ?? 0;

  const CUP = leaf.cup ?? 0;
  let crest = 0;
  const verts = new Float32Array(N * M * 2 * 3);
  const top = (j, i) => j * M + i, bottom = (j, i) => N * M + j * M + i;
  for (let j = 0; j < N; j++) {
    const x = lerp(-sink, L, j / (N - 1)), t = Math.max(0, x / L);
    const flare = leaf.flare === false ? 0 : FLARE * Math.max(0, 1 - Math.max(0, x) / FLARE_LEN) ** 2;
    const free = (o.width / 2) * leaf.outline(outlineAt(Math.min(t, 1), o.widest), o.tipSharpness, Math.min(1, 2 * rootHalf / o.width));
    let hw = Math.max(free, rootHalf * (1 - smoothstep(0.2, 0.8, t)), MIN_HALF_WIDTH);
    if (waist) hw = Math.max(1.2, hw * (1 - WAIST * waist * (1 - smoothstep(0.05, 0.45, t)))); // after the root's own width, or that would hide it
    hw += flare;
    const k = smoothstep(0, 0.35, t), cup = leaf.cupEarly ? smoothstep(-0.1, 0.2, t) : k;
    const T = Math.max(minWall, lerp(o.rootT, o.thickness, k) * (1 - 0.6 * t ** 3));
    const rise = cup * CUP * o.ridgeCup * hw;
    crest = Math.max(crest, rise);
    // Arch and twist start flat at the root (t = 0), which is buried in the foot.
    const curl = o.tipCurl * 0.25 * L * Math.max(0, (t - 0.5) / 0.5) ** 2 + (arch ? arch * ARCH * L * Math.sin(Math.PI * t) ** 2 : 0);
    const turn = twist ? twist * TWIST * t * t : 0, [ct, st] = [Math.cos(turn), Math.sin(turn)];
    const side = bend ? bend * SIDE_BEND * L * t * t : 0; // the whole section moves sideways
    const waves = ruffle ? ruffle * RUFFLE * hw * Math.sin(2 * Math.PI * (o.ruffleWaves ?? 4) * t) * smoothstep(0.15, 0.4, t) : 0;
    for (let i = 0; i < M; i++) {
      const u = -1 + 2 * i / (M - 1);
      const [back, front] = CUP ? leaf.section(u, T, rise, crest, cup, t) : leaf.section(u, T, k, o.ridgeCup);
      const y = side ? u * hw + side : u * hw, lift = waves ? curl + waves * u * u : curl; // the edges rise and fall, the middle does not
      const high = Math.max(back + minWall, front) + flare, low = back - flare;
      if (turn) { // the section turns about the middle line, as a ribbon twists
        const w = u * hw, ripple = lift - curl;
        verts.set([x, side + w * ct - (high + ripple) * st, curl + w * st + (high + ripple) * ct], 3 * top(j, i));
        verts.set([x, side + w * ct - (low + ripple) * st, curl + w * st + (low + ripple) * ct], 3 * bottom(j, i));
        continue;
      }
      verts.set([x, y, lift + high], 3 * top(j, i));
      verts.set([x, y, lift + low], 3 * bottom(j, i));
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
  return { positions: verts, indices: new Uint32Array(tris) };
}

export function buildPetalBody(wasm, shape, o) {
  const { positions, indices } = petalMesh(shape, o);
  return new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: positions, triVerts: indices }));
}
