// Turns a design into downloadable files.
import { VERSION } from './version.js';
import { platesOf } from './plates.js';
import { blockedJoins, groupInPlace, groupOrder, groupToPrint, petalGroups, solidParts } from './groups.js';
import { zipSync, strToU8 } from '../vendor/fflate.js';
import { toTriangles } from './kernel.js';
import { basePieces, layout, rows } from './hexgrid.js';
import { flowerMap, routeLines, wiringSvg } from './ledRoute.js';
import { buildBase, buildBasePiece, baseToPrint, boltHeights, pieceMiddle, postSpokes } from './base.js';
import { petalPlan, typeName } from './pose.js';
import { isHorn } from './shapes/index.js';
import { buildPieces, typesOf } from './petal.js';
import { findClashes, insertionOrder, joinOrder, thinWallReport } from './checks.js';
import { buildCleat } from './cleat.js';
import { checkPrint, printingLines } from './printcheck.js';
import { toPreset } from './params.js';
import { FOOT_GAP, LED_WELL_D, MARK_Y, NUM_X, PIN_D, PIN_LEN, PIN_LEN_RANGE, PIN_SPOTS, UP_SIZE, UP_X, hexCorner } from './constants.js';

export const two = n => String(n).padStart(2, '0');

export function stlBinary({ positions: v, indices: t }) {
  const count = t.length / 3;
  const bytes = new Uint8Array(84 + 50 * count), view = new DataView(bytes.buffer);
  view.setUint32(80, count, true);
  for (let i = 0, at = 84; i < count; i++, at += 50) {
    const a = 3 * t[3 * i], b = 3 * t[3 * i + 1], c = 3 * t[3 * i + 2];
    const px = v[b] - v[a], py = v[b + 1] - v[a + 1], pz = v[b + 2] - v[a + 2];
    const qx = v[c] - v[a], qy = v[c + 1] - v[a + 1], qz = v[c + 2] - v[a + 2];
    const nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx, len = Math.hypot(nx, ny, nz) || 1;
    view.setFloat32(at, nx / len, true);
    view.setFloat32(at + 4, ny / len, true);
    view.setFloat32(at + 8, nz / len, true);
    for (let k = 0; k < 3; k++) {
      view.setFloat32(at + 12 + 4 * k, v[a + k], true);
      view.setFloat32(at + 24 + 4 * k, v[b + k], true);
      view.setFloat32(at + 36 + 4 * k, v[c + k], true);
    }
  }
  return bytes;
}

export const solidToStl = solid => stlBinary(toTriangles(solid));

/**
 * How the bases are printed: one entry per printed piece, with its bases, its middle and a key that is the
 * same for every piece of the same shape. Single bases give one-base pieces.
 */
export function basePartsOf(params, lay) {
  const byN = new Map(lay.bases.map(b => [b.n, b]));
  return basePieces(lay, params.basePieces).map(ns => {
    const members = ns.map(n => byN.get(n)), [q0, r0] = [members[0].q, members[0].r];
    return { members, middle: pieceMiddle(members), shape: JSON.stringify(members.map(b => [b.q - q0, b.r - r0])) };
  });
}
export const joinedBases = parts => parts.some(p => p.members.length > 1);

/**
 * Everything that is printed besides the petals. `base` is one plain base: numbers only change its recesses.
 * When bases are printed in pieces, `shapes` holds one plain solid per shape of piece, keyed as in basePartsOf.
 */
export function buildFrame(wasm, params, lay) {
  const base = buildBase(wasm, params, null), cleat = buildCleat(wasm, params, lay), parts = basePartsOf(params, lay);
  const shapes = new Map();
  if (joinedBases(parts)) for (const p of parts) if (!shapes.has(p.shape)) shapes.set(p.shape, buildBasePiece(wasm, params, p.members, { marks: false }));
  const printed = [
    ...(shapes.size ? [...shapes].map(([key, solid]) => [`base piece ${parts.findIndex(p => p.shape === key) + 1}`, baseToPrint(solid, params.depth)])
      : [['bases', baseToPrint(base, params.depth)]]),
    ...cleat.panel.map(s => ['panel cleat', s]), ...cleat.wall.map(s => ['wall cleat', s]),
  ];
  return { base, cleat, parts, shapes, printing: printed.map(([name, solid]) => ({ name, ...checkPrint(solid, params.minWall) })) };
}
/** The print check for a part with petals in it: the insides of full-tile petals may lean further. */
/** `hollow`: the part has full-tile petals, hollow inside. */
export const reportOn = (params, name, solid, hollow = isHorn(params.shape)) => ({ name, ...checkPrint(solid, params.minWall, { hollow }) });
const anyHollow = (params, plans, members) => members.some(i => isHorn(plans[i].shape ?? params.shape));

/**
 * Order to press the petals in: { order, stuck } in petal numbers. With petals joined into groups, also `groups`
 * (plan indices, one list per group), `groupOrder` (group numbers from 1) and `printing`, a report per group.
 */
export function orderOf(wasm, params, lay, plans, pieces) {
  const worlds = pieces.map(p => p.world);
  if (params.printAs === 'solid') return solidOrder(wasm, params, lay, plans, worlds);
  const groups = petalGroups(params, lay, plans, worlds.map(w => w.boundingBox()));
  if (!groups) return insertionOrder(plans.map((p, i) => ({ n: p.n, ring: p.ring, world: worlds[i] })));
  const inPlace = groups.map(members => groupInPlace(wasm, params, lay, plans, worlds, members));
  return {
    ...groupOrder(plans, groups, inPlace), groups,
    printing: groups.map((members, g) => reportOn(params, `petal group ${g + 1}`, groupToPrint(params, plans, inPlace[g], members), anyHollow(params, plans, members))),
  };
}
/** A base piece in place on the wall, as one printed part. */
export const basePieceInPlace = (wasm, params) => bases => {
  const [x, y] = pieceMiddle(bases);
  return buildBasePiece(wasm, params, bases).add(postSpokes(wasm, params, bases)).translate([x, y, 0]); // back on the bed
};
export const solidPartsOf = (wasm, params, lay, plans, worlds) => solidParts(wasm, params, lay, plans, worlds, basePieceInPlace(wasm, params));

/**
 * Petals and bases as one solid: nothing is pressed in, so no order; but each part has to slide in beside the
 * ones bolted before it, under their petals. `parts` lists plan indices per part; `blocked`, parts that cannot.
 */
function solidOrder(wasm, params, lay, plans, worlds) {
  const parts = solidPartsOf(wasm, params, lay, plans, worlds);
  return {
    order: plans.map(p => p.n), stuck: [], solid: true, groups: parts.map(p => p.members), groupOrder: parts.map((_, k) => k + 1),
    blocked: blockedJoins(lay, parts),
    printing: parts.map((p, k) => reportOn(params, `part ${k + 1}`, p.print, anyHollow(params, plans, p.members))),
  };
}

/** Every print report: the petals, then the groups when petals are joined, then the rest. One solid: the parts and the cleat. */
export const allPrinting = (petals, insertion, frame) => (insertion.solid
  ? [...insertion.printing, ...frame.filter(r => r.name.includes('cleat'))]
  : [...petals, ...(insertion.printing ?? []), ...frame]);

/** A whole design in one go. The page does the same steps side by side: see tasks.js. */
export function generate(wasm, settings) {
  const params = { ...settings }; // the model keeps the settings it was made with
  const lay = layout(params);
  if (lay.error) return { error: lay.error, params, lay };
  const plans = petalPlan(params, lay);
  const pieces = buildPieces(wasm, params, plans);
  const { base, cleat, printing } = buildFrame(wasm, params, lay), insertion = orderOf(wasm, params, lay, plans, pieces);
  return {
    error: null, params, lay, plans, pieces, base, cleat,
    checks: {
      clashes: findClashes(wasm, params, lay, plans, pieces),
      insertion,
      thin: thinWallReport(params),
      printing: allPrinting(plans.map((p, i) => reportOn(params, p.n, pieces[i].print, isHorn(p.shape ?? params.shape))), insertion, printing),
    },
  };
}

/** One plain-English line per problem, as shown on the page and the order sheet. */
export function problemLines({ clashes, insertion, thin, printing }) {
  return [
    ...clashes.pairs.map(p => `petal ${p.a} ${p.kind === 'clash' ? 'hits' : 'nearly touches'} petal ${p.b}`),
    ...clashes.baseHits.map(h => `petal ${h.petal} hits base ${h.base}`),
    ...insertion.stuck.map(n => `petal ${n} cannot be inserted in order`),
    ...(insertion.blocked ?? []).map(([a, b]) => `part ${b} cannot slide in beside part ${a}: their petals are in the way`),
    ...thin,
    ...printingLines(printing).problems,
  ];
}

const mapKey = (numbers, typed, solid, marks) => (solid ? [
  'Where every part goes, seen from the front, 1:1. Each hex is one base with its petal.',
  'Big mark: the petal (its number, or its type letter). Arrow: the way it grows. Base, petal and part print as one.',
  'Part #: the file it is in, part_##.stl. Bolt the parts together; nothing is pressed in.',
] : [
  'Where every petal goes, seen from the front, 1:1. Each hex is one petal foot on its base.',
  ...(typed ? [
    `Big letter: the petal type${marks ? ', also cut under its foot' : ''}. Any copy fits any hex with its letter.`,
    'Arrow: the way it grows. Turn the petal to match; its pins find holes whichever way it turns.',
  ] : [
    `Big number: the petal ID${marks ? ', also cut under its foot' : ''}${numbers ? `${marks ? ' and' : ', also cut'} inside its base` : ''}. Arrow: the way the petal grows.`,
    marks ? `Dashed: the triangle and number under the foot (triangle points up the wall) and its ${PIN_SPOTS.length} pins.`
      : `Dashed: the ${PIN_SPOTS.length} pins under the foot.`,
  ]),
  'Insert #: when the petal goes in. Press them in in that order, or one may block another.',
]);

/** A 1:1 front view of where every petal's foot goes, each marked by its petal ID. */
export function assemblyMapSvg(params, lay, plans, { order, groups = null, groupOrder = [], solid = false }) {
  const { of, typed } = typesOf(plans), typeOf = new Map(plans.map((p, i) => [p.n, of[i]]));
  const parts = basePartsOf(params, lay), pieceOf = new Map(parts.flatMap((p, i) => p.members.map(b => [b.n, i + 1])));
  const inPieces = joinedBases(parts);
  const groupOf = new Map((groups ?? []).flatMap((members, g) => members.map(i => [plans[i].n, g + 1])));
  const MAP_KEY = mapKey(params.numbers, typed, solid, params.footMarks), R = params.hexSize / Math.sqrt(3), pad = 8, key = 5 * MAP_KEY.length + 6, foot = R - FOOT_GAP * 2 / Math.sqrt(3);
  const xs = lay.bases.map(b => b.x), ys = lay.bases.map(b => -b.y); // SVG y runs down
  const x0 = Math.min(...xs) - params.hexSize / 2 - pad, y0 = Math.min(...ys) - R - pad - key;
  const w = Math.max(Math.max(...xs) + params.hexSize / 2 + pad - x0, 190), h = Math.max(...ys) + R + pad - y0;
  const f = n => n.toFixed(2);
  const hexAt = (x, y, r) => [0, 1, 2, 3, 4, 5].map(k => {
    const [cx, cy] = hexCorner(k, r);
    return `${f(x + cx)},${f(y + cy)}`;
  }).join(' ');
  const byN = new Map(plans.map(p => [p.n, p]));
  const cells = lay.bases.map(b => {
    const x = b.x, y = -b.y, plan = byN.get(b.n), place = groups ? groupOrder.indexOf(groupOf.get(b.n)) : order.indexOf(b.n);
    const label = typed ? typeName(typeOf.get(b.n).type) : b.n;
    const at = (dx, dy) => [x + dx, y - dy]; // foot coordinates (y up) to the page
    const [tx, ty] = at(UP_X, MARK_Y), [nx, ny] = at(NUM_X, MARK_Y), s = UP_SIZE / 2;
    const arrows = (plan?.members ?? []).map(m => {
      const a = m.yaw * Math.PI / 180, c = Math.cos(a), sn = -Math.sin(a), r0 = LED_WELL_D / 2 + 1, r1 = LED_WELL_D / 2 + 8;
      const [ex, ey] = [x + r1 * c, y + r1 * sn];
      return `<path class="grow" d="M${f(x + r0 * c)} ${f(y + r0 * sn)}L${f(ex)} ${f(ey)}`
        + `M${f(ex - 3 * c + 1.8 * sn)} ${f(ey - 3 * sn - 1.8 * c)}L${f(ex)} ${f(ey)}L${f(ex - 3 * c - 1.8 * sn)} ${f(ey - 3 * sn + 1.8 * c)}"/>`;
    }).join('');
    return `<g id="petal-${b.n}"><polygon points="${hexAt(x, y, R)}"/>`
      + `<polygon class="foot" points="${hexAt(x, y, foot)}"/>`
      + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(LED_WELL_D / 2)}"/>`
      // What is under the foot. A type's copies are turned every which way, so its letter on top says it all.
      + (typed || solid ? '' : PIN_SPOTS.map(([px, py]) => { const [cx, cy] = at(px, py); return `<circle class="under" cx="${f(cx)}" cy="${f(cy)}" r="${f(PIN_D / 2)}"/>`; }).join('')
      + (params.footMarks ? `<path class="under" d="M${f(tx - s)} ${f(ty + s)}L${f(tx + s)} ${f(ty + s)}L${f(tx)} ${f(ty - s)}Z"/>`
      + `<text class="under" x="${f(nx)}" y="${f(ny + 2)}" font-size="5">${label}</text>` : ''))
      + arrows
      + `<text x="${f(x)}" y="${f(y - 16.5)}" font-size="9" font-weight="bold">${label}</text>`
      + `<text x="${f(x)}" y="${f(y + 23.3)}" font-size="3">${solid ? `part ${groupOf.get(b.n)}` : `${groups ? `group ${groupOf.get(b.n)}, ` : ''}${place < 0 ? 'blocked' : `insert #${place + 1}`}`}${inPieces && !solid ? `, base piece ${pieceOf.get(b.n)}` : ''}</text></g>`;
  });
  const keyLines = MAP_KEY.map((line, i) =>
    `<text class="key" x="${f(x0 + pad)}" y="${f(y0 + pad + 5 * i)}" font-size="3.5">${line}</text>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}mm" height="${f(h)}mm" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}">\n`
    + `<title>Petal map, seen from the front. Print at 100%. Petal wall generator ${VERSION}.</title>\n`
    + '<style>polygon,path,circle{fill:none;stroke:#222;stroke-width:.4}.foot{stroke-width:.25}'
    + '.under{stroke:#777;stroke-dasharray:1 .8}text.under{fill:#777;stroke:none}.grow{stroke-width:.8}'
    + 'text{font-family:sans-serif;text-anchor:middle;fill:#222}text.key{text-anchor:start}</style>\n'
    + `${keyLines}\n${cells.join('\n')}\n</svg>\n`;
}

/** The order sheet when petals and bases print as one solid: nothing to pin, glue or press in. */
function solidOrderText({ params, lay, plans, checks, cleat }) {
  const { groups } = checks.insertion, partOf = new Map(groups.flatMap((members, k) => members.map(i => [plans[i].n, k])));
  const bolted = (a, b) => partOf.get(a) !== partOf.get(b);
  const joints = lay.bases.reduce((n, b) => n + b.neighbours.filter(x => x > b.n && bolted(b.n, x)).length, 0);
  const bolts = joints * boltHeights(params.depth).length, problems = problemLines(checks);
  const grid = rows(lay.bases), middle = grid.findIndex(row => row[0].r === 0), { supports } = printingLines(checks.printing);
  return [
    'ASSEMBLY ORDER', `Made with the petal wall generator, version ${VERSION}.`, '',
    'PRINT',
    `   ${groups.length} part${groups.length > 1 ? 's' : ''}, each the base${params.basePieces === 'single' ? '' : 's'} and the petals over them as one solid, and the cleat:`,
    ...groups.map((members, k) => `   part_${two(k + 1)}.stl: base${members.length > 1 ? 's' : ''} ${members.map(i => plans[i].n).join(', ')}`),
    '   Print each with the open back of its base on the bed. The plate is then a roof over the',
    "   LED's space, so turn on supports from the bed only: they come out through the open back.",
    ...(supports.length ? ['   The print check flags:', ...supports.map(l => `   ${l}`)] : []), '',
    'BUY',
    `   ${lay.bases.length} x LED: 12 mm pixel in a 22 x 20 x 10 mm box, on a three-wire string`,
    ...(bolts ? [`   ${bolts} x M3 x 8 mm socket-head screw and ${bolts} x M3 nut, to join the parts`,
      '   (turn them with a 2.5 mm ball-end hex key)'] : []),
    `   ${grid[middle].length} x M3 x 10 mm self-tapping screw, for the cleat on the panel`,
    `   ${cleat.wallScrews} x wood screw, 4 mm, head up to 9 mm wide and 4 mm tall, for the cleat on the wall`, '',
    'BUILD',
    ...(groups.length > 1 ? [
      '1. Bolt the parts together, working from behind, sliding each in beside the ones before it.',
      '   assembly_map.svg shows where each part goes. Finish each row first, then join row to row.',
      '   Row 1 is the top row. Each list runs left to right, seen from the front.',
      ...joinOrder(lay, bolted).slice(0, -1).map(l => `   ${l}`), '',
    ] : ['1. The whole wall is one part, so there is nothing to bolt.', '']),
    '2. Push an LED into every base from behind until its tabs snap through the hole in the plate.',
    '   Its box goes inside the cup, with the wires to the left and right and the ears up and down.',
    '   The arrow on the box shows which way the signal runs. Lay the wires in the gaps in the walls;',
    '   every joint has one.', ...routeLines(lay), '',
    `3. Fit the cleat: screw the panel strip to the top post of each base in row ${middle + 1}.`,
    '   Each screw goes through a slot, so the strip can sit a little to either side.',
    '   Its sloped edge faces down and its wider face faces the wall.',
    '   Screw the other strip to the wall, sloped edge up, wider face toward the room.', '',
    ...(problems.length ? ['PROBLEMS IN THIS DESIGN', ...problems.map(l => `   ${l}`), ''] : []),
  ].join('\n');
}

export function orderText(model) {
  if (model.checks.insertion.solid) return solidOrderText(model);
  const { params, lay, plans, checks, cleat } = model;
  const pins = PIN_SPOTS.length * plans.length, { types, of, typed } = typesOf(plans);
  const parts = basePartsOf(params, lay), inPieces = joinedBases(parts);
  const pieceOf = new Map(parts.flatMap((p, i) => p.members.map(b => [b.n, i])));
  const bolted = (a, b) => pieceOf.get(a) !== pieceOf.get(b);
  const onePiece = parts.length === 1 && lay.bases.length > 1;
  const baseWords = !inPieces ? `${lay.bases.length} bases` : onePiece ? `${lay.bases.length} bases in one piece` : `${lay.bases.length} bases in ${parts.length} pieces`;
  const typeAt = new Map(plans.map((p, i) => [p.n, typeName(of[i].type)]));
  const { supports } = printingLines(checks.printing);
  const joints = lay.bases.reduce((n, b) => n + b.neighbours.filter(x => x > b.n && bolted(b.n, x)).length, 0);
  const bolts = joints * boltHeights(params.depth).length;
  const grid = rows(lay.bases), middle = grid.findIndex(row => row[0].r === 0);
  const { order, stuck, groups = null, groupOrder = [] } = checks.insertion;
  const petalsIn = g => groups[g - 1].map(i => plans[i].n).join(', ');
  const problems = problemLines(checks);
  return [
    'ASSEMBLY ORDER', `Made with the petal wall generator, version ${VERSION}.`, '',
    'PRINT',
    ...(groups ? [
      `   ${baseWords}, ${plans.length} petals in ${groups.length} groups and the cleat. No pins: they are cut from filament.`,
      '   Each group is one part: the petals over a base piece, their feet joined edge to edge. Print:',
      ...groups.map((_, g) => `   petal_group_${two(g + 1)}.stl: petals ${petalsIn(g + 1)}`),
      `   The ${typed ? 'petal_A.stl, petal_b.stl, …' : 'petal_##.stl'} files are single petals, to reprint one that breaks.`,
      '   The plates folder has the groups laid out, ready to print.',
    ] : typed ? [
      `   ${baseWords}, ${plans.length} petals of ${types.length} types and the cleat. No pins: they are cut from filament.`,
      '   Copies of a type are the same part, so each type has one file. Print each this many times:',
      ...types.map((t, k) => `   petal_${typeName(k)}.stl x ${t.count}`),
    ] : [`   ${baseWords}, ${plans.length} petal pieces and the cleat. No pins: they are cut from filament.`]),
    ...(groups ? [] : [
      '   The plates folder has them laid out, ready to print. Print petals several at a time: a lone',
      '   one takes about twice as long, because each thin layer has to cool before the next.']),
    '   Petals print standing on their hex foot, the way the files are turned.',
    ...(supports.length ? ['   Turn on supports for:', ...supports.map(l => `   ${l}`)] : ['   Nothing needs supports.']),
    '   Leave supports off for the bases and cleat, even if the slicer suggests them: their small holes',
    '   print fine without, and supports inside the nut pockets are hard to remove.', '',
    'BUY',
    `   ${lay.bases.length} x LED: 12 mm pixel in a 22 x 20 x 10 mm box, on a three-wire string`,
    ...(bolts ? [`   ${bolts} x M3 x 8 mm socket-head screw and ${bolts} x M3 nut, to join the bases`,
      '   (turn them with a 2.5 mm ball-end hex key)'] : []),
    `   ${grid[middle].length} x M3 x 10 mm self-tapping screw, for the cleat on the panel`,
    `   About ${Math.ceil(pins * PIN_LEN / 100) / 10} m of ${PIN_D} mm filament, for ${pins} pins (PLA or PETG; any you print with)`,
    `   ${cleat.wallScrews} x wood screw, 4 mm, head up to 9 mm wide and 4 mm tall, for the cleat on the wall`, '',
    'BUILD',
    ...(onePiece ? [
      '1. The bases are one piece, already joined, so there is nothing to bolt.',
      '   Every base still has a screw post in its top and bottom corner, for the cleat.', '',
    ] : inPieces ? [
      `1. The bases come in ${parts.length} pieces; inside a piece they are already joined. The bases in each:`,
      ...parts.map((p, i) => `   base_piece_${two(i + 1)}: bases ${p.members.map(b => b.n).join(', ')}`),
      '   The petal map shows which piece each petal sits on. Bolt the pieces together, working from behind.',
      '   Each piece goes in one place, with a screw post in the top and bottom corner of every base.',
    ] : [
    '1. Bolt the bases together, working from behind. Any side of a base fits any side of another,',
    ...(params.numbers ? [
      '   so turn each one by the numbers inside it: its own number is under the LED hole, its triangle',
      '   points up (which puts a screw post in the top corner), and the number by each side is the base',
      '   that side meets.',
    ] : ['   and a plain base can go anywhere, turned any way. In row ' + (middle + 1) + ', turn each so one of its',
      '   two screw posts is in the top corner, for the cleat.']),
    ]),
    ...(onePiece ? [] : [
      '   Finish each row first, then join row to row.',
      '   Row 1 is the top row. Each list runs left to right, seen from the front.',
      ...joinOrder(lay, bolted).slice(0, -1).map(l => `   ${l}`), '']),
    '2. Push an LED into every base from behind until its tabs snap through the hole in the plate.',
    '   Its box goes inside the cup, with the wires to the left and right and the ears up and down.',
    '   The arrow on the box shows which way the signal runs. Lay the wires in the gaps in the walls;',
    '   every joint has one.', ...routeLines(lay), '',
    `3. Fit the cleat: screw the panel strip to the top post of each base in row ${middle + 1}.`,
    '   Each screw goes through a slot, so the strip can sit a little to either side.',
    '   Its sloped edge faces down and its wider face faces the wall.',
    '   Screw the other strip to the wall, sloped edge up, wider face toward the room.', '',
    `4. Cut ${PIN_D} mm filament into ${pins} pins, ${PIN_LEN} mm long (anything from ${PIN_LEN_RANGE[0]} to ${PIN_LEN_RANGE[1]} mm works),`,
    `   and glue ${PIN_SPOTS.length} into the holes under each petal's foot. Then press the petals in, in this order.`,
    ...(groups ? [
      '   assembly_map.svg shows, at full size, which group every petal is in and which way it grows;',
      '   print it at 100%. Turn each group so its petals grow the way the arrows point.',
    ] : typed ? [
      '   assembly_map.svg shows, at full size, the type of petal that goes in every hex and which way',
      '   it grows; print it at 100% and lay the feet on it. Any copy of the type will do: turn it to grow',
      '   the way the arrow points, and its pins find holes (every corner of a base has one).',
      ...(params.footMarks ? [] : ['   Nothing is cut under the feet, so keep the prints of each type together until they go in.']),
    ] : params.footMarks ? [
      '   A petal fits its base turned six ways: the triangle under its foot points up the wall,',
      '   and the petal number beside it matches the base. assembly_map.svg shows, at full size,',
      '   where every petal goes and which way it grows; print it at 100% and lay the feet on it.',
    ] : [
      '   Nothing is cut under the feet, so keep each petal with its file name (petal_##.stl is petal ##)',
      '   until it is in. assembly_map.svg shows, at full size, where every petal goes and which way it',
      '   grows; print it at 100%, lay the feet on it and turn each petal to grow the way its arrow points.',
    ]),
    '   A drop of glue between foot and base holds it for good.',
    ...(groups ? [
      '   Each group goes on as one part: glue the pins into all its feet, then press it in.',
      ...groupOrder.map((g, i) => `   ${i + 1}. group ${g}: petals ${petalsIn(g)}`),
    ] : order.map((n, i) => `   ${i + 1}. ${typed ? `type ${typeAt.get(n)}` : `petal ${n}`}`)),
    ...(stuck.length ? ['   These block each other, so no order works:', ...stuck.map(n => `   - petal ${n}`)] : []), '',
    ...(problems.length ? ['PROBLEMS IN THIS DESIGN', ...problems.map(l => `   ${l}`), ''] : []),
  ].join('\n');
}

const PETALS_PER_PLATE = 6; // about; more saves no more time, and a failed print would cost more

export function buildFiles(wasm, model) {
  const files = new Map();
  if (model.error) return files;
  const { params, lay, plans, pieces, cleat, checks } = model;
  const solidOf = i => pieces[i].print ?? new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: pieces[i].mesh.positions, triVerts: pieces[i].mesh.indices }));
  if (checks.insertion.solid) {
    const worlds = plans.map((p, i) => solidOf(i).translate([p.x, p.y, params.depth]));
    solidPartsOf(wasm, params, lay, plans, worlds).forEach((p, k) => files.set(`part_${two(k + 1)}.stl`, solidToStl(p.print)));
    platesOf([...files.values()], Infinity).forEach((plate, i) => files.set(`plates/parts_${two(i + 1)}.stl`, plate));
    addCleat(files, cleat);
    return addSheets(files, model);
  }
  const parts = basePartsOf(params, lay), inPieces = joinedBases(parts);
  const keep = (name, solid) => files.set(name, solidToStl(solid));
  const toBed = solid => baseToPrint(solid, params.depth);
  if (inPieces) {
    const plain = new Map(); // with numbers off, pieces of one shape are the same part
    parts.forEach((p, i) => keep(`base_piece_${two(i + 1)}.stl`, params.numbers ? toBed(buildBasePiece(wasm, params, p.members))
      : plain.get(p.shape) ?? plain.set(p.shape, toBed(buildBasePiece(wasm, params, p.members, { marks: false }))).get(p.shape)));
  } else if (params.numbers) for (const b of lay.bases) keep(`base_${two(b.n)}.stl`, toBed(buildBase(wasm, params, b)));
  else keep('base.stl', toBed(buildBase(wasm, params, null)));
  const stlOf = i => stlBinary(pieces[i].mesh ?? toTriangles(pieces[i].print));
  const { types, typed } = typesOf(plans);
  // A type's file is its first piece, which is not turned.
  if (typed) types.forEach((t, k) => files.set(`petal_${typeName(k)}.stl`, stlOf(t.first)));
  else plans.forEach((p, i) => files.set(`petal_${two(p.n)}.stl`, stlOf(i)));
  const { groups } = checks.insertion;
  if (groups) {
    const worlds = plans.map((p, i) => solidOf(i).translate([p.x, p.y, params.depth]));
    groups.forEach((members, g) => files.set(`petal_group_${two(g + 1)}.stl`,
      solidToStl(groupToPrint(params, plans, groupInPlace(wasm, params, lay, plans, worlds, members), members))));
  }
  addCleat(files, cleat);
  const names = start => [...files.keys()].filter(name => name.startsWith(start));
  const times = (n, name) => Array(n).fill(name);
  const addPlates = (name, list, about) =>
    platesOf(list.map(n => files.get(n)), about).forEach((plate, i) => files.set(`plates/${name}_${two(i + 1)}.stl`, plate));
  addPlates('petals', groups ? names('petal_group_') : typed ? types.flatMap((t, k) => times(t.count, `petal_${typeName(k)}.stl`))
    : names('petal_'), groups ? Infinity : PETALS_PER_PLATE); // groups: as many as fit
  addPlates('bases', inPieces || params.numbers ? names('base_') : times(lay.bases.length, 'base.stl'));
  return addSheets(files, model);
}

function addCleat(files, cleat) {
  for (const part of ['panel', 'wall'])
    cleat[part].forEach((s, i, all) => files.set(`cleat_${part}${all.length > 1 ? `_${i + 1}` : ''}.stl`, solidToStl(s)));
  files.set('cleat_wall.dxf', cleat.dxf);
}
function addSheets(files, model) {
  const { params, lay, plans, checks } = model;
  files.set('assembly_map.svg', assemblyMapSvg(params, lay, plans, checks.insertion));
  files.set('assembly_order.txt', orderText(model));
  files.set('preset.json', toPreset(params));
  files.set('firmware/flower_map.h', flowerMap(params, lay));
  files.set('firmware/wiring.svg', wiringSvg(params, lay));
  return files;
}

export const zipFiles = files => zipSync(Object.fromEntries(
  [...files].map(([name, data]) => [name, typeof data === 'string' ? strToU8(data) : data])), { level: 3 });
