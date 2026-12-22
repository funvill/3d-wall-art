import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { loadKernel, toTriangles } from '../site/src/kernel.js';
import { defaults, fromPreset } from '../site/src/params.js';
import { stlBinary, generate, buildFiles, zipFiles, problemLines, solidPartsOf } from '../site/src/exporters.js';

const run = async over => {
  const wasm = await loadKernel(), p = { ...defaults(), ...over }, model = generate(wasm, p);
  return { p, model, files: buildFiles(wasm, model) };
};
const numbered = (stem, n) => Array.from({ length: n }, (_, i) => `${stem}_${String(i + 1).padStart(2, '0')}.stl`);
const expected = () => [
  ...numbered('petal', 7),
  'plates/petals_01.stl', 'plates/bases_01.stl',
  'cleat_panel.stl', 'cleat_wall.stl', 'cleat_wall.dxf', 'assembly_map.svg', 'assembly_order.txt', 'preset.json', 'firmware/flower_map.h', 'firmware/wiring.svg',
];

test('binary STL of a cube', async () => {
  const { Manifold } = await loadKernel();
  const bytes = stlBinary(toTriangles(Manifold.cube([1, 1, 1])));
  assert.equal(bytes.length, 84 + 50 * 12);
  const view = new DataView(bytes.buffer);
  assert.equal(view.getUint32(80, true), 12);
  for (let t = 0; t < 12; t++) {
    const [x, y, z] = [0, 4, 8].map(o => view.getFloat32(84 + 50 * t + o, true));
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-6);
  }
});
test('every petal its own: the file set', async () => {
  const { p, files } = await run({ variation: 1, numbers: true }); // numbered bases: one file each
  assert.deepEqual([...files.keys()].sort(), [...numbered('base', 7), ...expected()].sort());
  const svg = files.get('assembly_map.svg');
  assert.equal(svg.match(/<polygon/g).length, 14); assert.ok(svg.includes('>7<')); // a base and a foot per spot
  for (let n = 1; n <= 7; n++) assert.ok(svg.includes(`id="petal-${n}"`), `petal ${n} is on the map`);
  assert.equal(svg.match(/class="grow"/g).length, 12); // the centre cluster has six petals, every other base one
  assert.equal(svg.match(/insert #\d</g).length, 7);
  assert.match(svg, /width="190\.00mm"/); // 1:1, never narrower than its key
  const order = files.get('assembly_order.txt');
  assert.ok(order.includes('Row 2: 6-1, 1-3')); assert.match(order, /21 pins, 9 mm long/); assert.match(order, /1\.75 mm filament/);
  assert.deepEqual(fromPreset(files.get('preset.json')), p);
  const zip = zipFiles(files);
  assert.deepEqual([...zip.slice(0, 2)], [0x50, 0x4B]);
  assert.deepEqual(Object.keys(unzipSync(zip)).sort(), [...files.keys()].sort());
});
test('numbers off gives one plain base', async () => {
  const { files } = await run({ numbers: false, variation: 1 });
  assert.deepEqual([...files.keys()].sort(), ['base.stl', ...expected()].sort());
});
test('long cleats are numbered', async () => {
  const { files } = await run({ rings: 3, numbers: false });
  for (const f of ['cleat_panel_1.stl', 'cleat_panel_2.stl', 'cleat_wall_1.stl', 'cleat_wall_2.stl']) assert.ok(files.has(f), f);
  assert.equal(files.has('cleat_panel.stl'), false);
});
test('problems are written on the order sheet', async () => {
  const { model, files } = await run({ rings: 2, reach: 2.5, widthRatio: 0.8, twist: 90 });
  const { pairs } = model.checks.clashes;
  assert.ok(pairs.length > 0);
  assert.ok(files.get('assembly_order.txt').includes(`petal ${pairs[0].a} hits petal ${pairs[0].b}`));
});
test('too many bases builds nothing', async () => {
  const { model, files } = await run({ outline: 'round', diameter: 480, hexSize: 40 });
  assert.equal(model.error, 'Too many bases (max 99)'); assert.equal(files.size, 0);
});
test('files come from the settings the model was made with', async () => {
  const wasm = await loadKernel(), p = { ...defaults(), numbers: false }, model = generate(wasm, p);
  const before = buildFiles(wasm, model);
  Object.assign(p, { hexSize: 60, seed: 9, numbers: true }); // the page edits its settings in place
  const after = buildFiles(wasm, model);
  assert.deepEqual([...after.keys()], [...before.keys()]);
  for (const [name, data] of before) assert.deepEqual(after.get(name), data, name);
});
test('order sheet lists fasteners and how to hang it', async () => {
  const sheet = async over => (await run(over)).files.get('assembly_order.txt');
  const one = await sheet({});
  assert.match(one, /12 x M3 x 8 mm socket-head screw/); assert.match(one, /12 x M3 nut/);
  assert.match(one, /3 x M3 x 10 mm self-tapping screw/); assert.match(one, /3 x wood screw/);
  assert.match(one, /7 x LED/); assert.match(one, /Push an LED into every base/);
  assert.match(one, /screw the panel strip to the top post of each base in row 2/);
  assert.match(await sheet({ depth: 26 }), /24 x M3 x 8 mm socket-head screw/);
});
test('default design has no clashes and no problems', async () => {
  const { model } = await run({});
  assert.deepEqual(problemLines(model.checks), []);
});

test('variation 0: one file per petal type, printed as many times as it is used', async () => {
  const { files } = await run({ rings: 2, variation: 0 });
  const petals = [...files.keys()].filter(n => n.startsWith('petal_'));
  assert.deepEqual(petals, ['petal_A.stl', 'petal_b.stl', 'petal_C.stl', 'petal_d.stl']);
  const order = files.get('assembly_order.txt');
  assert.match(order, /19 petals of 4 types/);
  for (const [name, n] of [['A', 1], ['b', 6], ['C', 6], ['d', 6]]) assert.ok(order.includes(`petal_${name}.stl x ${n}`), name);
  assert.equal(order.match(/^ {3}\d+\. type [AbCd]$/gm).length, 19);
  const plated = [...files].filter(([n]) => n.startsWith('plates/petals_')).reduce((sum, [, stl]) => sum + new DataView(stl.buffer, stl.byteOffset).getUint32(80, true), 0);
  const one = name => new DataView(files.get(name).buffer, files.get(name).byteOffset).getUint32(80, true);
  assert.equal(plated, one('petal_A.stl') + 6 * (one('petal_b.stl') + one('petal_C.stl') + one('petal_d.stl')));
  const svg = files.get('assembly_map.svg');
  assert.equal(svg.match(/font-weight="bold">[AbCd]</g).length, 19);
  assert.ok(!svg.includes('class="under"'));
});

test('Variation 0, the default: the plain design prints two petal types', async () => {
  const { files } = await run({});
  assert.deepEqual([...files.keys()].filter(n => n.startsWith('petal_')), ['petal_A.stl', 'petal_b.stl']);
});
test('bases in clusters: one file per piece, fewer bolts, and the map and sheet say which piece is which', async () => {
  const { files } = await run({ rings: 2, basePieces: 'clusters' });
  assert.deepEqual([...files.keys()].filter(n => n.startsWith('base')), numbered('base_piece', 7));
  const order = files.get('assembly_order.txt');
  assert.match(order, /19 bases in 7 pieces/);
  assert.match(order, /base_piece_01: bases 1, 2, 3, 4, 5, 6, 7/);
  assert.match(order, /24 x M3 x 8 mm socket-head screw/); // 42 joints less the 18 inside pieces
  const joints = order.split('\n').filter(l => /^ {3}Rows? [\d-]+: /.test(l)).flatMap(l => l.split(': ')[1].split(', ').map(j => j.split('-').map(Number)));
  assert.equal(joints.length, 24);
  assert.ok(joints.every(([a, b]) => !(a <= 7 && b <= 7)), 'no bolts inside the middle piece');
  const svg = files.get('assembly_map.svg');
  assert.equal(svg.match(/base piece \d+</g).length, 19);
  const plated = (start) => [...files].filter(([n]) => n.startsWith(start)).reduce((s, [, stl]) => s + (stl.length - 84) / 50, 0);
  assert.equal(plated('plates/bases_'), plated('base_piece_'));
});
test('joined petals: one part per base piece, pressed in as one, and the map and sheet name the groups', async () => {
  const wasm = await loadKernel(), p = { ...defaults(), rings: 2, printAs: 'joined', basePieces: 'clusters', numbers: false }, model = generate(wasm, p);
  const { groups, groupOrder, stuck, order, printing } = model.checks.insertion;
  assert.deepEqual(groups.map(g => g.length), [7, 2, 2, 2, 2, 2, 2]);
  assert.deepEqual([...groupOrder].sort(), [1, 2, 3, 4, 5, 6, 7]); assert.deepEqual(stuck, []);
  assert.deepEqual([...order].sort((a, b) => a - b), model.plans.map(pl => pl.n)); // every petal, group by group
  assert.equal(printing.length, 7); assert.ok(printing.every(r => r.fits && !r.midAir && !r.topples), 'every group prints');
  const files = buildFiles(wasm, model);
  const solidOf = stl => { // STL soup back to a solid: weld matching corners
    const view = new DataView(stl.buffer, stl.byteOffset), count = view.getUint32(80, true), ids = new Map(), pos = [], tri = [];
    for (let t = 0; t < count; t++) for (let c = 0; c < 3; c++) {
      const xyz = [0, 1, 2].map(k => view.getFloat32(84 + 50 * t + 12 + 12 * c + 4 * k, true)), key = xyz.map(v => v.toFixed(4)).join();
      if (!ids.has(key)) { ids.set(key, pos.length / 3); pos.push(...xyz); }
      tri.push(ids.get(key));
    }
    return new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(pos), triVerts: new Uint32Array(tri) }));
  };
  const groupFiles = [...files.keys()].filter(n => n.startsWith('petal_group_'));
  assert.equal(groupFiles.length, 7);
  let joined = 0;
  for (const n of groupFiles) { const s = solidOf(files.get(n)); assert.equal(s.decompose().length, 1, `${n} is one part`); joined += s.volume(); }
  const single = model.pieces.reduce((s, piece) => s + piece.print.volume(), 0);
  assert.ok(joined > single && joined < single * 1.02, 'every petal is in a group, plus a little for the bridges between feet');
  const plated = start => [...files].filter(([n]) => n.startsWith(start)).reduce((s, [, stl]) => s + (stl.length - 84) / 50, 0);
  assert.equal(plated('plates/petals_'), plated('petal_group_'));
  const sheet = files.get('assembly_order.txt');
  assert.match(sheet, /petal_group_01\.stl: petals 1, 2, 3, 4, 5, 6, 7/); assert.match(sheet, /\d\. group \d: petals/);
  assert.ok(!/ x \d+$|Any copy of the type|turned six ways/m.test(sheet), 'no single-petal print counts or placing');
  assert.equal(files.get('assembly_map.svg').match(/group \d+, insert #\d/g).length, 19);
});
test('one solid: each base piece and its petals are one sealed part, with no pins in the sheet', async () => {
  const wasm = await loadKernel(), p = { ...defaults(), rings: 2, printAs: 'solid', basePieces: 'rows', numbers: false }, model = generate(wasm, p);
  const { groups, solid, blocked, printing } = model.checks.insertion;
  assert.ok(solid); assert.deepEqual(blocked, []);
  assert.equal(groups.flat().length, model.plans.length, 'every petal is in a part');
  assert.equal(printing.length, groups.length); assert.ok(printing.every(r => r.fits && !r.topples));
  const files = buildFiles(wasm, model), parts = [...files.keys()].filter(n => /^part_\d+\.stl$/.test(n));
  assert.equal(parts.length, groups.length);
  assert.ok(![...files.keys()].some(n => n.startsWith('petal') || n.startsWith('base')), 'no separate petals or bases');
  const sheet = files.get('assembly_order.txt');
  assert.match(sheet, /part_01\.stl: bases/); assert.match(sheet, /supports from the bed/);
  assert.ok(!/pins?\b|filament|glue/i.test(sheet), 'nothing to pin or glue');
  assert.equal(files.get('assembly_map.svg').match(/>part \d+</g).length, 19);
  assert.ok(!/pins|Insert #|Press them/.test(files.get('assembly_map.svg')), 'the map key has nothing to press in');
  const one = solidPartsOf(wasm, p, model.lay, model.plans, model.plans.map((pl, i) => model.pieces[i].print.translate([pl.x, pl.y, p.depth])));
  assert.ok(one.every(part => part.print.decompose().length === 1), 'one piece each');
  assert.ok(one.every(part => part.print.boundingBox().min[2] > -0.01 && part.print.boundingBox().min[2] < 0.01), 'back on the bed');
});
test('one solid with single bases: one part per base', async () => {
  const wasm = await loadKernel(), model = generate(wasm, { ...defaults(), printAs: 'solid' });
  assert.equal(model.checks.insertion.groups.length, 7);
});
test('joined petals with single bases: nothing to join', async () => {
  const wasm = await loadKernel(), model = generate(wasm, { ...defaults(), printAs: 'joined' });
  assert.equal(model.checks.insertion.groups, undefined);
  assert.ok(![...buildFiles(wasm, model).keys()].some(n => n.startsWith('petal_group_')));
});
test('one cluster: the order sheet has nothing to bolt', async () => {
  const { files } = await run({ basePieces: 'clusters' });
  const order = files.get('assembly_order.txt');
  assert.match(order, /7 bases in one piece/); assert.match(order, /nothing to bolt/);
  assert.ok(!/socket-head|Row 1:|pieces/.test(order), 'no bolts, joints or pieces');
  assert.deepEqual([...files.keys()].filter(n => n.startsWith('base')), ['base_piece_01.stl']);
});
