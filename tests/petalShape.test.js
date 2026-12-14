import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid } from '../site/src/kernel.js';
import { SHAPES, buildPetalBody } from '../site/src/petalShape.js';

const std = { length: 64, width: 38, rootHalf: 9, rootT: 7, sink: 5, tipSharpness: 0.6, ridgeCup: 0.35, tipCurl: 0, thickness: 2.5, minWall: 1.2 };
const widthAt = (wasm, solid, x) => {
  const { min, max } = solid.intersect(wasm.Manifold.cube([0.5, 200, 200], true).translate([x, 0, 0])).boundingBox();
  return max[1] - min[1];
};

for (const shape of SHAPES) {
  test(`${shape}: standard body`, async () => {
    const wasm = await loadKernel();
    const c = checkSolid(buildPetalBody(wasm, shape, std));
    assert.equal(c.ok, true); assert.equal(c.genus, 0);
    assert.ok(Math.abs(c.min[0] + 5) < 0.01 && Math.abs(c.max[0] - 64) < 0.01);
    assert.ok(c.max[1] <= 19.01 && c.max[1] > 15, `half width ${c.max[1]}`);
  });
  test(`${shape}: slider extremes`, async () => {
    const wasm = await loadKernel();
    for (const x of [{ thickness: 1.2, tipSharpness: 1, ridgeCup: 1, tipCurl: 1 }, { thickness: 6, tipSharpness: 0, ridgeCup: 0, tipCurl: -1 }]) {
      const c = checkSolid(buildPetalBody(wasm, shape, { ...std, ...x }));
      assert.equal(c.ok, true); assert.equal(c.genus, 0);
    }
  });
}
test('agave has a narrow root, wide shoulders and an S-curved tip', async () => {
  const wasm = await loadKernel(), s = buildPetalBody(wasm, 'agave', std);
  const [root, shoulder, neck, tip] = [8, 37, 55, 62].map(x => widthAt(wasm, s, x));
  assert.ok(root < 0.75 * shoulder && shoulder > 36);
  assert.ok(neck < 0.5 * shoulder && tip < 0.15 * shoulder, `${neck} ${tip}`);
});
test('agave is hollowed along the middle of its front', async () => {
  const wasm = await loadKernel(), s = buildPetalBody(wasm, 'agave', std);
  const topAt = y => s.intersect(wasm.Manifold.cube([1, 1, 200], true).translate([35, y, 0])).boundingBox().max[2];
  assert.ok(topAt(17.5) - topAt(0) > 4);
});
