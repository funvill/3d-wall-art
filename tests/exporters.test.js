import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { loadKernel, toTriangles } from '../site/src/kernel.js';
import { defaults, fromPreset } from '../site/src/params.js';
import { stlBinary, generate, buildFiles, zipFiles } from '../site/src/exporters.js';

const run = async over => {
  const wasm = await loadKernel(), p = { ...defaults(), ...over }, model = generate(wasm, p);
  return { p, model, files: buildFiles(wasm, p, model) };
};
const numbered = (stem, n) => Array.from({ length: n }, (_, i) => `${stem}_${String(i + 1).padStart(2, '0')}.stl`);
const expected = model => [
  ...numbered('petal', 7),
  ...[...new Set(model.plans.map(x => x.lift))].map(l => `pin_L${String(l).padStart(2, '0')}.stl`),
  'cleat_panel.stl', 'cleat_wall.stl', 'cleat_wall.dxf', 'assembly_map.svg', 'assembly_order.txt', 'preset.json',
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
test('default file set', async () => {
  const { p, model, files } = await run({});
  assert.deepEqual([...files.keys()].sort(), [...numbered('base', 7), ...expected(model)].sort());
  const svg = files.get('assembly_map.svg');
  assert.equal(svg.match(/<polygon/g).length, 7); assert.ok(svg.includes('>7<'));
  const order = files.get('assembly_order.txt');
  assert.ok(order.includes('Row 2: 6-1, 1-3')); assert.match(order, /^Pins:/m);
  assert.deepEqual(fromPreset(files.get('preset.json')), p);
  const zip = zipFiles(files);
  assert.deepEqual([...zip.slice(0, 2)], [0x50, 0x4B]);
  assert.deepEqual(Object.keys(unzipSync(zip)).sort(), [...files.keys()].sort());
});
test('numbers off gives one plain base', async () => {
  const { model, files } = await run({ numbers: false });
  assert.deepEqual([...files.keys()].sort(), ['base.stl', ...expected(model)].sort());
});
test('long cleats are numbered', async () => {
  const { files } = await run({ rings: 3, numbers: false });
  for (const f of ['cleat_panel_1.stl', 'cleat_panel_2.stl', 'cleat_wall_1.stl', 'cleat_wall_2.stl']) assert.ok(files.has(f), f);
  assert.equal(files.has('cleat_panel.stl'), false);
});
test('problems are written on the order sheet', async () => {
  const { model, files } = await run({ reach: 2.5, widthRatio: 0.8, tiltRim: 15 });
  const { pairs } = model.checks.clashes;
  assert.ok(pairs.length > 0);
  assert.ok(files.get('assembly_order.txt').includes(`petal ${pairs[0].a} hits petal ${pairs[0].b}`));
});
test('too many bases builds nothing', async () => {
  const { model, files } = await run({ outline: 'round', diameter: 480 });
  assert.equal(model.error, 'Too many bases (max 99)'); assert.equal(files.size, 0);
});
