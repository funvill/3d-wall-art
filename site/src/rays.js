// A tree of boxes round the triangles of a closed surface, and quick questions to ask it.
const LEAF = 8; // triangles per box at the bottom of the tree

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
  };
  if (count) build(0, count);
  return { tri, order, boxes: Float64Array.from(boxes), nodes: Int32Array.from(nodes.flat()) };
}

const stack = new Int32Array(64);

/** Calls visit(t, s, leaving) for each triangle t that a line meets, s along it, up to `length`. */
export function eachHit(tree, ax, ay, az, dx, dy, dz, length, visit) {
  const { tri, order, boxes, nodes } = tree;
  if (!nodes.length) return;
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
  let top = 0;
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
      if (s > 0 && s < length) visit(order[i], s, det < 0);
    }
  }
}

/** How much material, in mm, lies between two points. Either may be inside the solid or on its surface. */
export function thicknessBetween(tree, ax, ay, az, bx, by, bz) {
  const length = Math.hypot(bx - ax, by - ay, bz - az);
  let sum = 0;
  eachHit(tree, ax, ay, az, (bx - ax) / length, (by - ay) / length, (bz - az) / length, length,
    (t, s, leaving) => { sum += leaving ? s : -s; });
  return Math.max(0, sum);
}

/** Is there surface straight below this point? */
export function surfaceBelow({ tri, order, boxes, nodes }, px, py, pz) {
  if (!nodes.length) return false;
  let top = 0;
  stack[top++] = 0;
  while (top) {
    const id = stack[--top], b = 6 * id;
    if (px < boxes[b] || px > boxes[b + 3] || py < boxes[b + 1] || py > boxes[b + 4] || boxes[b + 2] >= pz) continue;
    const second = nodes[3 * id + 2];
    if (second) { stack[top++] = second; stack[top++] = id + 1; continue; }
    for (let i = nodes[3 * id]; i < nodes[3 * id + 1]; i++) {
      const t = 9 * order[i];
      const ax = tri[t] - px, ay = tri[t + 1] - py, bx = tri[t + 3] - px, by = tri[t + 4] - py, cx = tri[t + 6] - px, cy = tri[t + 7] - py;
      const wa = bx * cy - by * cx, wb = cx * ay - cy * ax, wc = ax * by - ay * bx;
      if (!((wa >= 0 && wb >= 0 && wc >= 0) || (wa <= 0 && wb <= 0 && wc <= 0))) continue;
      const sum = wa + wb + wc;
      if (Math.abs(sum) < 1e-9) continue; // triangle seen edge-on
      if ((wa * tri[t + 2] + wb * tri[t + 5] + wc * tri[t + 8]) / sum < pz - 1e-4) return true;
    }
  }
  return false;
}
