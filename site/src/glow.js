// How far the light of each LED gets through the petals, and the colours of the LEDs.
// Plain numbers only: lightView.js turns them into a picture.

const LEAF = 8; // triangles per box at the bottom of the tree

/** A tree of boxes round the triangles of one closed surface, for quick ray tests. */
export function boxTree({ positions: p, indices }) {
  const count = indices.length / 3, tri = new Float64Array(9 * count), mid = new Float64Array(3 * count);
  for (let t = 0; t < count; t++)
    for (let c = 0; c < 3; c++)
      for (let k = 0; k < 3; k++) {
        const x = p[3 * indices[3 * t + c] + k];
        tri[9 * t + 3 * c + k] = x;
        mid[3 * t + k] += x / 3;
      }
  const order = Uint32Array.from({ length: count }, (_, t) => t), boxes = [], nodes = [];
  const build = (from, to) => {
    const id = nodes.length, box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = from; i < to; i++)
      for (let v = 0; v < 9; v++) {
        const x = tri[9 * order[i] + v], k = v % 3;
        if (x < box[k]) box[k] = x;
        if (x > box[k + 3]) box[k + 3] = x;
      }
    boxes.push(...box);
    nodes.push([from, to, 0]);
    if (to - from > LEAF) {
      const size = [0, 1, 2].map(k => box[k + 3] - box[k]), axis = size.indexOf(Math.max(...size));
      order.subarray(from, to).sort((a, b) => mid[3 * a + axis] - mid[3 * b + axis]);
      const half = (from + to) >> 1;
      build(from, half);
      nodes[id][2] = nodes.length; // the second child; the first follows its parent
      build(half, to);
    }
    return id;
  };
  if (count) build(0, count);
  return { tri, order, boxes: Float64Array.from(boxes), nodes: Int32Array.from(nodes.flat()) };
}

const stack = new Int32Array(64);

/** How much material, in mm, lies between two points. Either may be inside the solid or on its surface. */
export function thicknessBetween(tree, ax, ay, az, bx, by, bz) {
  const { tri, order, boxes, nodes } = tree;
  if (!nodes.length) return 0;
  const length = Math.hypot(bx - ax, by - ay, bz - az);
  const dx = (bx - ax) / length, dy = (by - ay) / length, dz = (bz - az) / length;
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
  let sum = 0, top = 0;
  stack[top++] = 0;
  while (top) {
    const id = stack[--top], b = 6 * id;
    const x0 = (boxes[b] - ax) * ix, x1 = (boxes[b + 3] - ax) * ix;
    const y0 = (boxes[b + 1] - ay) * iy, y1 = (boxes[b + 4] - ay) * iy;
    const z0 = (boxes[b + 2] - az) * iz, z1 = (boxes[b + 5] - az) * iz;
    const near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0);
    const far = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), length);
    if (near > far + 1e-9) continue;
    const second = nodes[3 * id + 2];
    if (second) { stack[top++] = second; stack[top++] = id + 1; continue; }
    for (let i = nodes[3 * id]; i < nodes[3 * id + 1]; i++) {
      const t = 9 * order[i];
      const ux = tri[t + 3] - tri[t], uy = tri[t + 4] - tri[t + 1], uz = tri[t + 5] - tri[t + 2];
      const vx = tri[t + 6] - tri[t], vy = tri[t + 7] - tri[t + 1], vz = tri[t + 8] - tri[t + 2];
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx;
      const det = ux * px + uy * py + uz * pz;
      if (Math.abs(det) < 1e-12) continue;
      const sx = ax - tri[t], sy = ay - tri[t + 1], sz = az - tri[t + 2];
      const u = (sx * px + sy * py + sz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux;
      const v = (dx * qx + dy * qy + dz * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const s = (vx * qx + vy * qy + vz * qz) / det;
      if (s > 0 && s < length) sum += det < 0 ? s : -s; // out of the material, or into it
    }
  }
  return Math.max(0, sum);
}

const SOAK = 1.1; // mm of white plastic that cuts the light to about a third

/**
 * For each point, the share of each LED's light that arrives: 1 in the open, next to
 * nothing behind a petal, in between where the plastic is thin. `leds` are [x, y, z];
 * `blockers` are { tree, x, y }, all in the frame of the points. Points under `floor` stay dark.
 */
export function* lightArriving({ points, stride, count, leds, range, floor, blockers }) {
  const slots = leds.length, out = new Float32Array(count * slots);
  for (let i = 0; i < count; i++) {
    if (i % 64 === 63) yield; // the caller decides how long to carry on
    const x = points[stride * i], y = points[stride * i + 1], z = points[stride * i + 2];
    if (z < floor) continue;
    for (let k = 0; k < slots; k++) {
      // Aim a hair off centre, so rays do not run exactly along edges of a symmetric shape.
      const lx = leds[k][0] + 0.0137, ly = leds[k][1] + 0.0071, lz = leds[k][2];
      if (Math.hypot(lx - x, ly - y, lz - z) > range) continue;
      let solid = 0;
      for (const { tree, x: ox, y: oy } of blockers) {
        solid += thicknessBetween(tree, x - ox, y - oy, z, lx - ox, ly - oy, lz);
        if (solid > 6 * SOAK) break;
      }
      out[slots * i + k] = Math.exp(-solid / SOAK);
    }
  }
  return out;
}

export const EFFECTS = { 'One colour': 'solid', 'Centre to rim': 'blend', Ripple: 'ripple', Rainbow: 'rainbow', Twinkle: 'twinkle' };
export const isMoving = effect => ['ripple', 'rainbow', 'twinkle'].includes(effect);

const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const hue = h => [0, 1 / 3, 2 / 3].map(o => {
  const d = Math.abs(((h - o) % 1 + 1.5) % 1 - 0.5); // distance round the wheel from red, green or blue
  return Math.max(0, 1 - 3 * d);
});

/** Linear colour of every LED at `time` seconds. `leds` are { x, y }; a and b are the two picked colours. */
export function ledColours(effect, leds, time, a, b) {
  const far = Math.max(1, ...leds.map(l => Math.hypot(l.x, l.y)));
  return leds.map(({ x, y }, i) => {
    const out = Math.hypot(x, y) / far, turn = Math.atan2(y, x) / (2 * Math.PI);
    if (effect === 'blend') return mix(a, b, out);
    if (effect === 'ripple') return mix(b, a, 0.5 + 0.5 * Math.cos(2 * Math.PI * (out - 0.3 * time)));
    if (effect === 'rainbow') return hue(turn + 0.35 * out - 0.06 * time);
    if (effect === 'twinkle') return mix(a, b, 0.5 + 0.5 * Math.sin(time * (0.8 + 0.37 * (i * 7 % 5)) + 2.4 * i));
    return a;
  });
}
