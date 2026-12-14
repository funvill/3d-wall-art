import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid, toTriangles } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
import { buildPin, pinInPlace } from '../site/src/pin.js';
import { buildPiece } from '../site/src/petal.js';
import { buildBase } from '../site/src/base.js';
import { SHAPES } from '../site/src/petalShape.js';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);
const setup = async over => {
  const wasm = await loadKernel(), p = { ...defaults(), ...over };
  return { wasm, p, plans: petalPlan(p, layout(p)) };
};
const atHeight = (solid, h, xMax = Infinity) => {
  const { positions: v } = toTriangles(solid); let n = 0;
  for (let i = 0; i < v.length; i += 3) if (Math.abs(v[i + 2] - h) < 0.001 && v[i] < xMax) n++;
  return n;
};

test('pin', async () => {
  const c = checkSolid(buildPin(await loadKernel(), 8));
  assert.equal(c.ok, true); assert.equal(c.genus, 0);
  assert.ok(c.volume > 790 && c.volume < 830, `volume ${c.volume}`);
  near(c.min[2], 0, 0.001); near(Math.max(...c.max.map((m, i) => m - c.min[i])), 16.7, 0.01);
});
for (const shape of SHAPES) {
  test(`${shape}: the socket never breaks through, at any tilt`, async () => {
    for (const tilt of [15, 40, 60]) {
      const { wasm, p, plans } = await setup({ shape, budCount: 1, tiltCentre: tilt, tiltRim: tilt });
      for (const plan of plans) {
        const c = checkSolid(buildPiece(wasm, p, plan).print);
        assert.equal(c.ok, true);
        const [m] = plan.members; // shorter petals cannot hold the pin; thinWallReport names them
        if (m.rootLen <= 0.6 * m.length) assert.equal(c.genus, 0, `petal ${plan.n} at ${tilt}`);
        near(c.min[2], 0, 0.01);
      }
    }
  });
  test(`${shape}: slider extremes stay valid`, async () => {
    for (const x of [{ thickness: 1.2, reach: 0.8, blendSize: 0.3 }, { thickness: 6, reach: 2.5, depth: 40 }]) {
      const { wasm, p, plans } = await setup({ shape, ...x });
      for (const plan of plans) assert.equal(checkSolid(buildPiece(wasm, p, plan).print).ok, true);
    }
  });
}
test('the bud cluster', async () => {
  const { wasm, p, plans } = await setup({});
  const { world, print } = buildPiece(wasm, p, plans[0]);
  assert.equal(checkSolid(world).ok, true);
  near(checkSolid(print).min[2], 0, 0.01);
  assert.equal(atHeight(print, 0.6), 8); // the digit 1 and its underline: two bars
});
test('petals carry a number under the root', async () => {
  const { wasm, p, plans } = await setup({ shape: 'teardrop' });
  assert.ok(atHeight(buildPiece(wasm, p, plans[2]).print, 0.6, plans[2].members[0].xs) >= 8);
});
test('pin, petal and base fit together without overlap', async () => {
  const { wasm, p, plans } = await setup({});
  const { bases } = layout(p);
  for (const plan of plans) {
    const pin = pinInPlace(wasm, plan.lift).translate([plan.x, plan.y, p.depth]);
    const { world } = buildPiece(wasm, p, plan);
    near(pin.intersect(world).volume(), 0, 0.01, `pin/petal ${plan.n}`);
    const base = buildBase(wasm, p, bases[plan.n - 1]).translate([plan.x, plan.y, 0]);
    near(pin.intersect(base).volume(), 0, 0.01, `pin/base ${plan.n}`);
    near(world.intersect(base).volume(), 0, 0.01, `petal/base ${plan.n}`);
  }
});
