import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { buildBase, baseToPrint, baseEnvelope } from '../site/src/base.js';
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);

test('default base 1', async () => {
  const wasm = await loadKernel(); const p = defaults();
  const c = checkSolid(buildBase(wasm, p, layout(p).bases[0]));
  assert.equal(c.ok, true);
  assert.equal(c.genus, 7); // six bolt holes and the pin socket
  assert.ok(c.volume > 6000 && c.volume < 8500, `volume ${c.volume}`);
  near(c.max[0], 21.5, 0.05); near(c.min[0], -20, 0.05); near(c.max[1], 23.094, 0.05);
  near(c.min[2], 0, 0.01); near(c.max[2], 12, 0.01);
});
test('two bolts per face from 20 mm depth', async () => {
  const wasm = await loadKernel(); const p = { ...defaults(), depth: 20 };
  const c = checkSolid(buildBase(wasm, p, layout(p).bases[0]));
  assert.equal(c.ok, true); assert.equal(c.genus, 13); near(c.max[2], 20, 0.01);
});
test('labels and numbers only remove material', async () => {
  const wasm = await loadKernel(); const p = defaults(); const { bases } = layout(p);
  const vol = b => checkSolid(buildBase(wasm, p, b)).volume;
  const plain = checkSolid(buildBase(wasm, p, null));
  assert.equal(plain.ok, true); assert.equal(plain.genus, 7);
  assert.ok(plain.volume > vol(bases[1]) && vol(bases[1]) > vol(bases[0]));
  near(checkSolid(buildBase(wasm, { ...p, numbers: false }, bases[0])).volume, plain.volume, 0.01);
});
test('neighbouring bases mate without overlapping', async () => {
  const wasm = await loadKernel(); const p = defaults(); const { bases } = layout(p);
  const at = b => buildBase(wasm, p, b).translate([b.x, b.y, 0]);
  const centre = at(bases[0]);
  for (const b of bases.slice(1)) near(centre.intersect(at(b)).volume(), 0, 0.01, `base ${b.n}`);
});
test('a bolt passes straight through both walls of a joint', async () => {
  const wasm = await loadKernel(); const p = defaults(); const { bases } = layout(p);
  const pair = buildBase(wasm, p, bases[0]).add(buildBase(wasm, p, bases[2]).translate([40, 0, 0]));
  const bolt = wasm.Manifold.cylinder(10, 1.5, 1.5, 32, true).rotate([0, 90, 0]).translate([20, 0, 4]);
  near(pair.intersect(bolt).volume(), 0, 0.001);
});
test('print orientation puts the plate on the bed', async () => {
  const wasm = await loadKernel(); const p = defaults();
  const s = buildBase(wasm, p, null), c = checkSolid(baseToPrint(s, p.depth));
  near(c.min[2], 0, 0.01); near(c.max[2], 12, 0.01); near(c.volume, s.volume(), 0.01);
});
test('envelope', async () => {
  near((baseEnvelope(await loadKernel(), defaults())).volume(), 16627.7, 2);
});
