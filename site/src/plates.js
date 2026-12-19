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

/** Break-off tabs that hold the parts of a joined plate together, on the bed: mm wide, tall, and how far each runs into a part. */
export const TAB = { w: 3, h: 0.6, into: 1 };

const signedArea = poly => poly.reduce((s, [x, y], i) => { const [u, v] = poly[(i + 1) % poly.length]; return s + x * v - u * y; }, 0) / 2;

/**
 * Plates on which the parts are one object: each part is joined to the next in its row, and each row's first
 * part to the row before, by a thin tab on the bed that snaps off after printing. A tab only meets a part at the
 * edge of its footprint, so it never bridges a hole under a part. `solids` stand on z = 0, as they print.
 * Returns one solid per plate.
 */
export function joinedPlates(wasm, solids, about) {
  const { Manifold, CrossSection } = wasm;
  const boxes = solids.map(s => s.boundingBox());
  return arrange(boxes.map(({ min, max }) => [max[0] - min[0], max[1] - min[1]]), about).map(plate => {
    const placed = plate.map(({ index, x, y }) => {
      const { min } = boxes[index];
      return { solid: solids[index].translate([x - min[0], y - min[1], -min[2]]), row: y };
    });
    const feet = placed.map(({ solid }) => {
      const outer = solid.slice(TAB.h / 2).toPolygons().filter(poly => signedArea(poly) > 0); // holes filled
      const foot = new CrossSection(outer), { min, max } = foot.bounds();
      return { inside: foot.offset(-TAB.into, 'Miter'), middle: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2] };
    });
    const links = [];
    placed.forEach((p, i) => {
      if (i === 0) return;
      const sameRow = p.row === placed[i - 1].row;
      const other = sameRow ? i - 1 : placed.findIndex(q => q.row === placed.findLast((r, k) => k < i && r.row !== p.row).row);
      links.push([other, i]);
    });
    const bars = links.map(([a, b]) => {
      const [[x0, y0], [x1, y1]] = [feet[a].middle, feet[b].middle], length = Math.hypot(x1 - x0, y1 - y0);
      return CrossSection.square([length, TAB.w]).translate([0, -TAB.w / 2])
        .rotate(Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI).translate([x0, y0]);
    });
    if (!bars.length) return placed[0].solid;
    const tabs = CrossSection.union(bars).subtract(CrossSection.union(feet.map(f => f.inside))).extrude(TAB.h);
    return Manifold.union([...placed.map(p => p.solid), tabs]);
  });
}
