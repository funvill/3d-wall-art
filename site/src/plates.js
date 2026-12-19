// Lays parts side by side on the printer's bed. Petals are thin, so a lone one prints
// slowly: every layer must cool first. Printed together, one cools while the next prints.
import { BED } from './constants.js';

const EDGE = 5; // mm kept free round the bed
const GAP = 5;  // mm between parts
const HEAD = 84, FACE = 50; // bytes of an STL header and of one triangle

function boundsOf(stl) {
  const view = new DataView(stl.buffer, stl.byteOffset), min = [Infinity, Infinity], max = [-Infinity, -Infinity];
  for (let at = HEAD; at < stl.byteLength; at += FACE)
    for (let c = 12; c < 48; c += 12)
      for (let k = 0; k < 2; k++) {
        const x = view.getFloat32(at + c + 4 * k, true);
        if (x < min[k]) min[k] = x;
        if (x > max[k]) max[k] = x;
      }
  return { min, size: [max[0] - min[0], max[1] - min[1]] };
}

/**
 * Places of parts in rows, in the order given: a list of plates, each { index, x, y }[].
 * With `about` set, plates get about that many parts each, shared out evenly so that none is left alone.
 */
export function arrange(sizes, about = Infinity) {
  const [width, depth] = [BED[0] - 2 * EDGE, BED[1] - 2 * EDGE], plates = [];
  const shares = Math.max(1, Math.round(sizes.length / about));
  let plate = null, share = 0, x = 0, y = 0, row = 0;
  sizes.forEach(([w, h], index) => {
    if (w > width || h > depth) return; // too big for the bed: the printing check has said so
    const mine = Math.floor(index * shares / sizes.length);
    if (mine !== share) { share = mine; plate = null; x = y = row = 0; }
    if (x + w > width) { x = 0; y += row + GAP; row = 0; }
    if (!plate || y + h > depth) { plates.push(plate = []); x = y = row = 0; }
    plate.push({ index, x: x + EDGE, y: y + EDGE });
    x += w + GAP;
    row = Math.max(row, h);
  });
  return plates;
}

/** One STL per plate, holding copies of the given STLs. */
export function platesOf(stls, about) {
  const known = new Map(stls.map(stl => [stl, null]));
  for (const stl of known.keys()) known.set(stl, boundsOf(stl));
  return arrange(stls.map(stl => known.get(stl).size), about).map(plate => {
    const out = new Uint8Array(HEAD + plate.reduce((sum, { index }) => sum + stls[index].byteLength - HEAD, 0));
    const view = new DataView(out.buffer);
    let start = HEAD;
    for (const { index, x, y } of plate) {
      const stl = stls[index], { min } = known.get(stl), by = [x - min[0], y - min[1]];
      out.set(stl.subarray(HEAD), start);
      const end = start + stl.byteLength - HEAD;
      for (; start < end; start += FACE)
        for (let c = 12; c < 48; c += 12)
          for (let k = 0; k < 2; k++) {
            const at = start + c + 4 * k;
            view.setFloat32(at, view.getFloat32(at, true) + by[k], true);
          }
    }
    view.setUint32(80, (out.length - HEAD) / FACE, true);
    return out;
  });
}
