import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, toTriangles, checkSolid } from '../site/src/kernel.js';

test('cube minus cylinder is a valid solid with one hole', async () => {
  const wasm = await loadKernel();
  const { Manifold } = wasm;
  const s = Manifold.cube([10, 10, 10], true).subtract(Manifold.cylinder(20, 2, 2, 32, true));
  const c = checkSolid(s);
  assert.equal(c.ok, true);
  assert.equal(c.genus, 1);
  assert.ok(Math.abs(c.volume - 875.14) < 0.5);
  assert.deepEqual(c.min, [-5, -5, -5]);
  const t = toTriangles(s);
  assert.equal(t.positions.length % 3, 0);
  assert.equal(t.indices.length % 3, 0);
});
