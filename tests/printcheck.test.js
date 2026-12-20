import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { generate, problemLines, buildFiles } from '../site/src/exporters.js';
import { checkPrint, printingLines } from '../site/src/printcheck.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const box = async (x, y, z) => (await loadKernel()).Manifold.cube([x, y, z]);
// A 4 mm slab leaning `lean` degrees from upright, on a wide foot.
const leaning = async lean => {
  const { Manifold } = await loadKernel();
  return Manifold.cube([4, 20, 40]).translate([-2, -10, -5]).rotate([0, lean, 0]).trimByPlane([0, 0, 1], 0)
    .add(Manifold.cube([80, 80, 2], true).translate([0, 0, 1]));
};

test('a plain box prints as it is', async () => {
  const r = checkPrint(await box(20, 20, 20), 1.2);
  assert.equal(r.overhang, 0); assert.equal(r.midAir, 0); assert.equal(r.fits, true); assert.equal(r.topples, false);
  near(r.thinnest, 20, 0.01);
});
test('only slopes past 45 degrees need support', async () => {
  for (const lean of [30, 44, 45]) assert.equal(checkPrint(await leaning(lean), 1.2).overhang, 0, `${lean}`);
  const r = checkPrint(await leaning(60), 1.2);
  assert.ok(r.overhang > 400, `${r.overhang}`); near(r.steepest, 60, 0.5);
  assert.ok(r.faces.length >= 18);
});
test('a short bridge needs no support, a ledge and a long bridge do', async () => {
  const { Manifold } = await loadKernel();
  const pocket = w => Manifold.cube([60, 60, 20], true).translate([0, 0, 10]).subtract(Manifold.cube([w, w, 10], true).translate([0, 0, 4]));
  assert.equal(checkPrint(pocket(8), 1.2).overhang, 0);
  assert.ok(checkPrint(pocket(30), 1.2).overhang > 800);
  const ledge = Manifold.cube([20, 20, 20]).add(Manifold.cube([8, 20, 5]).translate([20, 0, 15]));
  near(checkPrint(ledge, 1.2).overhang, 160, 1);
});
test('a tip that starts in mid-air is found, a cup floor is not', async () => {
  const { Manifold } = await loadKernel();
  const hook = Manifold.cube([10, 10, 40]).add(Manifold.cube([30, 10, 5]).translate([0, 0, 35]))
    .add(Manifold.cube([3, 3, 12]).translate([26, 3, 25]));
  assert.equal(checkPrint(hook, 1.2).midAir, 1);
  const cup = Manifold.cube([20, 20, 20]).subtract(Manifold.cube([14, 14, 20]).translate([3, 3, 3]));
  assert.equal(checkPrint(cup, 1.2).midAir, 0);
});
test('thin walls, tall leaning parts and parts too big for the bed', async () => {
  const { Manifold } = await loadKernel();
  near(checkPrint(await box(20, 0.8, 20), 1.2).thinnest, 0.8, 0.01);
  assert.equal(checkPrint(await box(260, 20, 20), 1.2).fits, false);
  assert.equal(checkPrint(await box(20, 240, 20), 1.2).fits, true); // turned on the bed
  const lopsided = Manifold.cube([10, 10, 60], true).translate([0, 0, 30]).add(Manifold.cube([60, 10, 10]).translate([0, -5, 50]));
  assert.equal(checkPrint(lopsided, 1.2).topples, true);
});
test('default design prints without supports', async () => {
  for (const over of [{}, { rings: 2 }, { rings: 3, seed: 7 }]) {
    const { checks } = generate(await loadKernel(), { ...defaults(), ...over });
    assert.deepEqual(printingLines(checks.printing), { supports: [], problems: [] }, JSON.stringify(over));
  }
});
test('flat petals are reported, on the page and on the order sheet', async () => {
  const wasm = await loadKernel(), model = generate(wasm, { ...defaults(), tiltRim: 35, widthRatio: 0.4 });
  const { supports, problems } = printingLines(model.checks.printing);
  assert.match(supports[0], /^petals 2, 3, 4, 5, 6, 7: surfaces lean up to \d\d° from upright/);
  assert.deepEqual(problems, []);
  assert.deepEqual(problemLines(model.checks), []); // supports are advice, not a fault
  assert.match(buildFiles(wasm, model).get('assembly_order.txt'), /Turn on supports for:\n   petals 2, 3/);
});
test('petals too long for the printer are a problem', async () => {
  const model = generate(await loadKernel(), { ...defaults(), hexSize: 100, reach: 2.5, tiltRim: 75 });
  assert.ok(problemLines(model.checks).some(l => /too big for a 250 x 210 x 210 mm printer/.test(l)));
});

test('inside a hollow a wall may lean to 55°, outside it still may not', async () => {
  const { Manifold } = await loadKernel();
  // A post with a pointed hollow inside: the hollow closes in at `lean` from upright, its outside is upright.
  const hollowAt = lean => Manifold.cylinder(40, 24, 24, 64)
    .subtract(Manifold.cylinder(20 * Math.tan((90 - lean) * Math.PI / 180), 20, 0.01, 64).translate([0, 0, 2]));
  const tube = hollowAt(50);
  assert.equal(checkPrint(tube, 1).overhang > 0, true, 'flagged by the 45° rule');
  assert.equal(checkPrint(tube, 1, { hollow: true }).overhang, 0, 'allowed inside a hollow');
  // The same 50° face on the outside: a cone standing on its point.
  const cone = Manifold.cylinder(20, 2, 2 + 20 * Math.tan(50 * Math.PI / 180), 64);
  assert.ok(checkPrint(cone, 1, { hollow: true }).overhang > 0, 'still flagged outside');
  assert.ok(checkPrint(hollowAt(62), 1, { hollow: true }).overhang > 0, 'past 55° inside is flagged');
});
