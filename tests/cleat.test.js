import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { buildCleat } from '../site/src/cleat.js';

const cleat = async over => {
  const p = { ...defaults(), ...over };
  return buildCleat(await loadKernel(), p, layout(p));
};
const size = c => c.max.map((m, i) => m - c.min[i]).sort((a, b) => b - a);

test('default cleat', async () => {
  const { length, panel, wall, dxf } = await cleat({});
  assert.equal(length, 140); assert.equal(panel.length, 1); assert.equal(wall.length, 1);
  const c = checkSolid(panel[0]), w = checkSolid(wall[0]);
  assert.equal(c.ok, true); assert.equal(c.genus, 3);
  assert.ok(c.volume > 33700 && c.volume < 34100, `volume ${c.volume}`);
  [140, 28, 11].forEach((v, i) => assert.ok(Math.abs(size(c)[i] - v) < 0.01));
  assert.ok(Math.abs(c.min[2]) < 0.001);
  assert.equal(w.ok, true); assert.equal(w.genus, 3); assert.ok(Math.abs(w.min[2]) < 0.001);
  assert.ok(dxf.startsWith('0\nSECTION') && dxf.endsWith('0\nEOF\n'));
  assert.equal(dxf.match(/^LINE$/gm).length, 4); assert.equal(dxf.match(/^CIRCLE$/gm).length, 3);
});
test('a long cleat is split to fit the bed', async () => {
  const { length, panel, wall } = await cleat({ rings: 3 });
  assert.equal(length, 340); assert.equal(panel.length, 2); assert.equal(wall.length, 2);
  const checks = [...panel, ...wall].map(checkSolid);
  assert.ok(checks.every(c => c.ok && size(c)[0] <= 200));
  assert.equal(checks[0].genus + checks[1].genus, 7);
});
test('segments stay under 200 mm at every size', async () => {
  for (const hexSize of [50, 60, 75, 100]) for (const rings of [1, 2, 3, 4, 5]) {
    const { panel, wall } = await cleat({ hexSize, rings });
    for (const s of [...panel, ...wall]) assert.ok(size(checkSolid(s))[0] <= 200, `${hexSize}/${rings}`);
  }
});
test('one base', async () => {
  const { length, panel } = await cleat({ outline: 'round', diameter: 80, hexSize: 100 });
  assert.equal(length, 90); assert.equal(panel.length, 1); assert.equal(checkSolid(panel[0]).genus, 1);
});
test('wall screw heads sit below the face, so the panel can hang', async () => {
  const { Manifold } = await loadKernel();
  for (const over of [{}, { rings: 3 }, { hexSize: 75, rings: 2 }, { hexSize: 100 }]) {
    const { wall, dxf } = await cleat(over);
    const holes = [...dxf.matchAll(/CIRCLE\n8\nCLEAT\n10\n(.+)\n20\n(.+)\n/g)].map(m => [Number(m[1]), Number(m[2])]);
    assert.ok(holes.length >= 2);
    const strip = Manifold.union(wall); // front face at z = 11 when lying on the bed
    for (const [x, y] of holes) {
      const at = (d, z0, z1) => Manifold.cylinder(z1 - z0, d / 2, d / 2, 32).translate([x, y, z0]);
      assert.ok(strip.intersect(at(9, 7, 12)).volume() < 0.001, `head at ${x} is not clear`);
      assert.ok(strip.intersect(at(9, 2, 5)).volume() > 50, `nothing under the head at ${x}`);
    }
  }
});
