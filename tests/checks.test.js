import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
import { buildPiece } from '../site/src/petal.js';
import { pairKind, findClashes, insertionOrder, joinOrder, thinWallReport } from '../site/src/checks.js';

const setup = async over => {
  const wasm = await loadKernel(), p = { ...defaults(), ...over }, lay = layout(p), plans = petalPlan(p, lay);
  return { wasm, p, lay, plans, pieces: plans.map(x => buildPiece(wasm, p, x)) };
};

test('pairKind', async () => {
  const { Manifold } = await loadKernel();
  const a = Manifold.cube([1, 1, 1]), at = x => Manifold.cube([1, 1, 1]).translate([x, 0, 0]);
  assert.equal(pairKind(a, at(0.5)), 'clash');
  assert.equal(pairKind(a, at(1.2)), 'near');
  assert.equal(pairKind(a, at(2)), null);
});
test('insertion order: the lower slab goes in first', async () => {
  const { Manifold } = await loadKernel();
  const slab = z => Manifold.cube([10, 10, 1]).translate([0, 0, z]);
  assert.deepEqual(insertionOrder([{ n: 1, ring: 1, world: slab(5) }, { n: 2, ring: 0, world: slab(0) }]),
    { order: [2, 1], stuck: [] });
});
test('insertion order: free pieces go outside first, then by number', async () => {
  const { Manifold } = await loadKernel();
  const at = x => Manifold.cube([1, 1, 1]).translate([x, 0, 0]);
  const items = [[1, 0], [2, 1], [3, 1]].map(([n, ring]) => ({ n, ring, world: at(5 * n) }));
  assert.deepEqual(insertionOrder(items).order, [2, 3, 1]);
});
test('insertion order: interlocked pieces are reported as stuck', async () => {
  const { Manifold } = await loadKernel();
  // Each long bar is above the other at one end and below it at the other.
  const bar = (y, tilt) => Manifold.cube([40, 4, 1], true).rotate([0, tilt, 0]).translate([0, y, 0]);
  const cross = x => Manifold.cube([1.5, 8, 1], true).translate([x, 2, 0]);
  const a = bar(0, 20).add(cross(-15).translate([0, 0, 5.4])), b = bar(5, -20).add(cross(15).translate([0, 0, 5.4]));
  const free = { n: 3, ring: 0, world: Manifold.cube([1, 1, 1]).translate([100, 0, 0]) };
  const r = insertionOrder([{ n: 1, ring: 1, world: a }, { n: 2, ring: 1, world: b }, free]);
  assert.deepEqual(r, { order: [3], stuck: [1, 2] });
});
test('insertion order: a three-way overlap cycle is stuck', async () => {
  const { Manifold } = await loadKernel();
  // Three planks round a triangle, each with its far end over the next one.
  const plank = k => Manifold.cube([24, 4, 1], true).rotate([0, -12, 0]).translate([0, -6, 0]).rotate([0, 0, 120 * k]);
  const r = insertionOrder([1, 2, 3].map(n => ({ n, ring: 1, world: plank(n - 1) })));
  assert.deepEqual(r, { order: [], stuck: [1, 2, 3] });
});
test('join order: rows first, then row to row', () => {
  assert.deepEqual(joinOrder(layout(defaults())), ['Row 1: 7-2', 'Row 2: 6-1, 1-3', 'Row 3: 5-4',
    'Rows 1-2: 7-6, 7-1, 2-1, 2-3', 'Rows 2-3: 6-5, 1-5, 1-4, 3-4', 'Fit the cleat']);
  assert.deepEqual(joinOrder(layout({ ...defaults(), outline: 'round', diameter: 80, hexSize: 100 })), ['Fit the cleat']);
});
test('thin walls', async () => {
  const { p, plans } = await setup({});
  assert.deepEqual(thinWallReport(p, plans), []);
  assert.ok(thinWallReport({ ...p, minWall: 3 }, plans).length >= 2);
  const short = { ...p, budCount: 1, tiltCentre: 60, shape: 'pinecone' };
  assert.ok(thinWallReport(short, petalPlan(short, layout(short))).includes('Petal 1 is too short or too steep for its pin'));
});
test('clashes name real bases', async () => {
  const { wasm, p, lay, plans, pieces } = await setup({});
  const { pairs, baseHits } = findClashes(wasm, p, lay, plans, pieces);
  const ok = n => n >= 1 && n <= 7;
  assert.ok(pairs.every(x => ok(x.a) && ok(x.b) && x.a < x.b) && baseHits.every(x => ok(x.petal) && ok(x.base)));
});
test('a petal reaching into a base is a base hit', async () => {
  const { wasm, p, lay, plans, pieces } = await setup({});
  const low = wasm.Manifold.cube([4, 4, 4], true).translate([40, 0, 12]); // in the plate of base 3
  const faked = pieces.map((x, i) => (i === 1 ? { world: low } : x));
  assert.deepEqual(findClashes(wasm, p, lay, plans, faked).baseHits, [{ petal: 2, base: 3 }]);
});
test('real petals that are too wide and flat clash', async () => {
  const { wasm, p, lay, plans, pieces } = await setup({ rings: 2, reach: 2.5, widthRatio: 0.8, tiltRim: 15, tiltCentre: 15, thickness: 6 });
  assert.ok(findClashes(wasm, p, lay, plans, pieces).pairs.some(x => x.kind === 'clash'));
});
