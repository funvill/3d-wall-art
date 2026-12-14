// Turns a design into downloadable files.
import { zipSync, strToU8 } from 'fflate';
import { toTriangles } from './kernel.js';
import { layout, rows } from './hexgrid.js';
import { buildBase, baseToPrint, boltHeights } from './base.js';
import { petalPlan } from './pose.js';
import { buildPiece } from './petal.js';
import { buildPin } from './pin.js';
import { findClashes, insertionOrder, joinOrder, thinWallReport } from './checks.js';
import { buildCleat } from './cleat.js';
import { checkPrint, printingLines } from './printcheck.js';
import { toPreset } from './params.js';

export const two = n => String(n).padStart(2, '0');

export function stlBinary({ positions: v, indices: t }) {
  const count = t.length / 3;
  const bytes = new Uint8Array(84 + 50 * count), view = new DataView(bytes.buffer);
  view.setUint32(80, count, true);
  for (let i = 0; i < count; i++) {
    const [a, b, c] = [0, 1, 2].map(k => v.subarray(3 * t[3 * i + k], 3 * t[3 * i + k] + 3));
    const p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const len = Math.hypot(...n) || 1;
    [...n.map(x => x / len), ...a, ...b, ...c].forEach((x, k) => view.setFloat32(84 + 50 * i + 4 * k, x, true));
  }
  return bytes;
}

export const solidToStl = solid => stlBinary(toTriangles(solid));

/** Everything the page shows. `base` is one plain base: numbers only change its recesses. */
export function generate(wasm, settings) {
  const params = { ...settings }; // the model keeps the settings it was made with
  const lay = layout(params);
  if (lay.error) return { error: lay.error, params, lay };
  const plans = petalPlan(params, lay);
  const pieces = plans.map(p => buildPiece(wasm, params, p));
  const base = buildBase(wasm, params, null), pin = buildPin(wasm), cleat = buildCleat(wasm, params, lay);
  const printed = [
    ...plans.map((p, i) => [p.n, pieces[i].print]),
    ['bases', baseToPrint(base, params.depth)], ['pins', pin],
    ...cleat.panel.map(s => ['panel cleat', s]), ...cleat.wall.map(s => ['wall cleat', s]),
  ];
  return {
    error: null, params, lay, plans, pieces, base, pin, cleat,
    checks: {
      clashes: findClashes(wasm, params, lay, plans, pieces),
      insertion: insertionOrder(plans.map((p, i) => ({ n: p.n, ring: p.ring, world: pieces[i].world }))),
      thin: thinWallReport(params),
      printing: printed.map(([name, solid]) => ({ name, ...checkPrint(solid, params.minWall) })),
    },
  };
}

/** One plain-English line per problem, as shown on the page and the order sheet. */
export function problemLines({ clashes, insertion, thin, printing }) {
  return [
    ...clashes.pairs.map(p => `petal ${p.a} ${p.kind === 'clash' ? 'hits' : 'nearly touches'} petal ${p.b}`),
    ...clashes.baseHits.map(h => `petal ${h.petal} hits base ${h.base}`),
    ...insertion.stuck.map(n => `petal ${n} cannot be inserted in order`),
    ...thin,
    ...printingLines(printing).problems,
  ];
}

export function assemblyMapSvg(params, lay, plans, order) {
  const R = params.hexSize / Math.sqrt(3), pad = 8;
  const xs = lay.bases.map(b => b.x), ys = lay.bases.map(b => -b.y); // SVG y runs down
  const x0 = Math.min(...xs) - params.hexSize / 2 - pad, y0 = Math.min(...ys) - R - pad;
  const w = Math.max(...xs) + params.hexSize / 2 + pad - x0, h = Math.max(...ys) + R + pad - y0;
  const f = n => n.toFixed(2);
  const cells = lay.bases.map(b => {
    const x = b.x, y = -b.y;
    const corners = [0, 1, 2, 3, 4, 5].map(i => {
      const a = (30 + 60 * i) * Math.PI / 180;
      return `${f(x + R * Math.cos(a))},${f(y + R * Math.sin(a))}`;
    }).join(' ');
    const place = order.indexOf(b.n);
    return `<g><polygon points="${corners}"/>`
      + `<path d="M${f(x)} ${f(y - 8)}v-7m-2.5 3l2.5-3l2.5 3"/>`
      + `<text x="${f(x)}" y="${f(y + 4)}" font-size="11">${b.n}</text>`
      + `<text x="${f(x)}" y="${f(y + 12)}" font-size="3.5">${place < 0 ? 'petal is blocked' : `petal goes in: ${place + 1}`}</text></g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}mm" height="${f(h)}mm" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}">\n`
    + '<title>Assembly map, seen from the front. Print at 100%.</title>\n'
    + '<style>polygon,path{fill:none;stroke:#222;stroke-width:.4}text{font-family:sans-serif;text-anchor:middle;fill:#222}</style>\n'
    + `${cells.join('\n')}\n</svg>\n`;
}

export function orderText({ params, lay, plans, checks, cleat }) {
  const { supports } = printingLines(checks.printing);
  const joints = lay.bases.reduce((n, b) => n + b.neighbours.filter(x => x > b.n).length, 0);
  const bolts = joints * boltHeights(params.depth).length;
  const grid = rows(lay.bases), middle = grid.findIndex(row => row[0].r === 0);
  const { order, stuck } = checks.insertion;
  const problems = problemLines(checks);
  return [
    'ASSEMBLY ORDER', '',
    'PRINT',
    `   ${lay.bases.length} bases, ${plans.length} petal pieces, ${2 * plans.length} pins (pin.stl) and the cleat.`,
    '   Petals print standing on their hex foot, the way the files are turned.',
    ...(supports.length ? ['   Turn on supports for:', ...supports.map(l => `   ${l}`)] : ['   Nothing needs supports.']),
    '   Leave supports off for the bases and cleat, even if the slicer suggests them: their small holes',
    '   print fine without, and supports inside the nut pockets are hard to remove.', '',
    'BUY',
    `   ${lay.bases.length} x LED: 12 mm pixel in a 22 x 20 x 10 mm box, on a three-wire string`,
    ...(bolts ? [`   ${bolts} x M3 x 10 mm socket-head screw and ${bolts} x M3 nut, to join the bases`,
      '   (turn them with a 2.5 mm ball-end hex key)'] : []),
    `   ${grid[middle].length} x M3 x 10 mm self-tapping screw, for the cleat on the panel`,
    `   ${cleat.wallScrews} x wood screw, 4 mm, head up to 9 mm wide and 4 mm tall, for the cleat on the wall`, '',
    'BUILD',
    '1. Bolt the bases together, working from behind, with every triangle mark pointing up.',
    '   Numbers are base numbers. Finish each row first, then join row to row.',
    '   Row 1 is the top row. Each list runs left to right, seen from the front.',
    ...joinOrder(lay).slice(0, -1).map(l => `   ${l}`), '',
    '2. Push an LED into every base from behind until its tabs snap through the hole in the plate.',
    '   Its box goes inside the cup, with the wires to the left and right and the ears up and down.',
    '   The arrow on the box shows which way the signal runs. Lay the wires in the gaps in the walls;',
    '   every joint has one.', '',
    `3. Fit the cleat: screw the panel strip to the post of each base in row ${middle + 1}.`,
    '   Its sloped edge faces down and its wider face faces the wall.',
    '   Screw the other strip to the wall, sloped edge up, wider face toward the room.', '',
    '4. Glue two pins into each petal, then press the petals in, in this order.',
    '   The petal number and triangle under each foot match those inside its base.',
    '   A drop of glue between foot and base holds it for good.',
    ...order.map((n, i) => `   ${i + 1}. petal ${n}`),
    ...(stuck.length ? ['   These block each other, so no order works:', ...stuck.map(n => `   - petal ${n}`)] : []), '',
    ...(problems.length ? ['PROBLEMS IN THIS DESIGN', ...problems.map(l => `   ${l}`), ''] : []),
  ].join('\n');
}

export function buildFiles(wasm, model) {
  const files = new Map();
  if (model.error) return files;
  const { params, lay, plans, pieces, pin, cleat, checks } = model;
  const base = b => solidToStl(baseToPrint(buildBase(wasm, params, b), params.depth));
  if (params.numbers) for (const b of lay.bases) files.set(`base_${two(b.n)}.stl`, base(b));
  else files.set('base.stl', base(null));
  plans.forEach((p, i) => files.set(`petal_${two(p.n)}.stl`, solidToStl(pieces[i].print)));
  files.set('pin.stl', solidToStl(pin));
  for (const part of ['panel', 'wall'])
    cleat[part].forEach((s, i, all) => files.set(`cleat_${part}${all.length > 1 ? `_${i + 1}` : ''}.stl`, solidToStl(s)));
  files.set('cleat_wall.dxf', cleat.dxf);
  files.set('assembly_map.svg', assemblyMapSvg(params, lay, plans, checks.insertion.order));
  files.set('assembly_order.txt', orderText(model));
  files.set('preset.json', toPreset(params));
  return files;
}

export const zipFiles = files => zipSync(Object.fromEntries(
  [...files].map(([name, data]) => [name, typeof data === 'string' ? strToU8(data) : data])));
