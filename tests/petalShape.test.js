import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid, toTriangles } from '../site/src/kernel.js';
import { SHAPES, buildPetalBody } from '../site/src/petalShape.js';

const std = { length: 64, width: 27, rootLen: 20, tipSharpness: 0.6, ridgeCup: 0.35, tipCurl: 0, thickness: 2.5, minWall: 1.2 };
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

for (const shape of SHAPES) {
  test(`${shape}: standard body`, async () => {
    const wasm = await loadKernel();
    const solid = buildPetalBody(wasm, shape, std), c = checkSolid(solid);
    assert.equal(c.ok, true); assert.equal(c.genus, 0);
    near(c.min[0], 1.28, 0.01); near(c.max[0], 62.72, 0.01);
    assert.ok(c.max[1] <= 13.51 && c.min[1] >= -13.51);
    near(c.min[2], 0, 0.001); assert.ok(c.max[2] >= 6.999);
    if (['agave', 'quill'].includes(shape)) return;
    const { positions } = toTriangles(solid);
    const z = positions.filter((_, i) => i % 3 === 2);
    assert.ok(z.every(v => v >= 0));
    assert.ok(z.filter(v => v < 0.001).length >= (shape === 'faceted' ? 6 * 3 : 24 * 9));
  });
  test(`${shape}: slider extremes`, async () => {
    const wasm = await loadKernel();
    for (const x of [{ thickness: 1.2, tipSharpness: 1, ridgeCup: 1, tipCurl: 1 }, { thickness: 6, tipSharpness: 0, ridgeCup: 0, tipCurl: -1 }]) {
      const c = checkSolid(buildPetalBody(wasm, shape, { ...std, ...x }));
      assert.equal(c.ok, true); assert.equal(c.genus, 0);
    }
  });
}
