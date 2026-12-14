import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid, toTriangles } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { buildBase, baseToPrint, baseEnvelope } from '../site/src/base.js';
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);

test('default base 1', async () => {
  const wasm = await loadKernel(); const p = defaults();
  const c = checkSolid(buildBase(wasm, p, layout(p).bases[0]));
  assert.equal(c.ok, true);
  assert.equal(c.genus, 9); // six bolt holes, two pin sockets and the LED hole
  assert.ok(c.volume > 10000 && c.volume < 12500, `volume ${c.volume}`);
  near(c.max[0], 26.5, 0.05); near(c.min[0], -25, 0.05); near(c.max[1], 28.868, 0.05);
  near(c.min[2], 0, 0.01); near(c.max[2], 16, 0.01);
});
test('two bolts per face from 20 mm depth', async () => {
  const wasm = await loadKernel(); const p = { ...defaults(), depth: 20 };
  const c = checkSolid(buildBase(wasm, p, layout(p).bases[0]));
  assert.equal(c.ok, true); assert.equal(c.genus, 15); near(c.max[2], 20, 0.01);
});
test('labels and numbers only remove material', async () => {
  const wasm = await loadKernel(); const p = defaults(); const { bases } = layout(p);
  const vol = b => checkSolid(buildBase(wasm, p, b)).volume;
  const plain = checkSolid(buildBase(wasm, p, null));
  assert.equal(plain.ok, true); assert.equal(plain.genus, 9);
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
  const pair = buildBase(wasm, p, bases[0]).add(buildBase(wasm, p, bases[2]).translate([50, 0, 0]));
  const bolt = wasm.Manifold.cylinder(10, 1.5, 1.5, 32, true).rotate([0, 90, 0]).translate([25, 0, 4]);
  near(pair.intersect(bolt).volume(), 0, 0.001);
});
test('print orientation puts the plate on the bed', async () => {
  const wasm = await loadKernel(); const p = defaults();
  const s = buildBase(wasm, p, null), c = checkSolid(baseToPrint(s, p.depth));
  near(c.min[2], 0, 0.01); near(c.max[2], 16, 0.01); near(c.volume, s.volume(), 0.01);
});
test('envelope', async () => {
  near((baseEnvelope(await loadKernel(), defaults())).volume(), 34641, 2);
});
test('a 6 x 6 mm wire gap runs through every wall, and lines up across every joint', async () => {
  const wasm = await loadKernel(), p = defaults(), { bases } = layout(p);
  const at = b => buildBase(wasm, p, b).translate([b.x, b.y, 0]);
  const bar = (k, size) => wasm.Manifold.cube([14, size, size]).translate([18, (k % 2 ? -7.5 : 7.5) - size / 2, 0]).rotate([0, 0, 60 * k]);
  const centre = at(bases[0]);
  bases[0].neighbours.forEach((n, k) => {
    const joint = centre.add(at(bases[n - 1]));
    near(joint.intersect(bar(k, 5.98)).volume(), 0, 0.001, `face ${k}`);
    assert.ok(joint.intersect(bar(k, 6.5)).volume() > 1, `face ${k} is wider than it should be`);
  });
  const rim = at(bases[2]); // outer faces have gaps too, for the cable in and out
  for (let k = 0; k < 6; k++) near(rim.intersect(bar(k, 5.98).translate([bases[2].x, bases[2].y, 0])).volume(), 0, 0.001, `rim face ${k}`);
});
test('face labels are cut 0.8 mm deep', async () => {
  const wasm = await loadKernel(), p = defaults();
  const { positions: v } = toTriangles(buildBase(wasm, p, layout(p).bases[0]));
  const zs = [];
  for (let i = 0; i < v.length; i += 3) if (Math.abs(v[i] - 24.2) < 0.001) zs.push(v[i + 2]);
  near(Math.max(...zs) - Math.min(...zs), 6, 0.01);
});
