import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
import { buildPiece, draftPetals } from '../site/src/petal.js';
import { SHAPES } from '../site/src/petalShape.js';

test('a draft petal is where the real one will be', async () => {
  const wasm = await loadKernel();
  for (const shape of SHAPES) {
    const p = { ...defaults(), shape, twist: 30 }, plans = petalPlan(p, layout(p));
    for (const plan of [plans[0], plans[2], plans[5]]) {
      const real = buildPiece(wasm, p, plan).print.trimByPlane([0, 0, 1], 15).boundingBox();
      const draft = wasm.Manifold.union(draftPetals(p, plan).map(d =>
        new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: d.positions, triVerts: d.indices }))))
        .trimByPlane([0, 0, 1], 15).boundingBox();
      for (let k = 0; k < 3; k++)
        assert.ok(Math.abs(draft.max[k] - real.max[k]) < 0.01 && Math.abs(draft.min[k] - real.min[k]) < 0.01, `${shape} ${plan.n} axis ${k}`);
    }
  }
});
for (const shape of ['agave', 'lotus', 'shell', 'flame', 'horn', 'sprout', 'tentacle', 'crystal']) test(`${shape}: a draft of the biggest design is quick`, () => {
  const p = { ...defaults(), rings: 5, shape }, plans = petalPlan(p, layout(p));
  plans.forEach(plan => draftPetals(p, plan)); // warm up
  const start = performance.now();
  plans.forEach(plan => draftPetals(p, plan));
  assert.ok(performance.now() - start < 250, `${performance.now() - start} ms`);
});
