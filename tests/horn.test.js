// Shapes that fill the whole tile, and the ready-made looks: whole designs that must come out with no problems.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKernel } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { generate, problemLines } from '../site/src/exporters.js';
import { printingLines } from '../site/src/printcheck.js';
import { HORNS } from '../site/src/hornShape.js';
import { LOOKS, applyLook } from '../site/src/looks.js';
import { FOOT_T } from '../site/src/constants.js';

const clean = async (p, wasm) => {
  const model = generate(wasm ?? await createKernel(), p); // a kernel of its own, as on the page: they fill up
  assert.equal(model.error, null);
  assert.deepEqual(problemLines(model.checks), []);
  assert.deepEqual(printingLines(model.checks.printing).supports, []);
  return model;
};

for (const name of Object.keys(LOOKS))
  test(`look: ${name} fits together and prints without supports`, { timeout: 120000 }, () => clean(applyLook(defaults(), name)));

for (const shape of HORNS) {
  test(`${shape}: hollow over the LED, and closed all round`, async () => {
    const wasm = await createKernel(), { Manifold } = wasm, { pieces } = await clean({ ...defaults(), shape }, wasm);
    for (const { print } of pieces) {
      const solidAt = (x, y, z) => print.intersect(Manifold.cube([0.2, 0.2, 0.2], true).translate([x, y, z])).volume() > 0;
      for (const [x, y] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) assert.ok(!solidAt(x, y, FOOT_T + 2), `${x} ${y}`);
      // The LED's hole opens into a cone in the foot, wider than the hole itself, so light reaches the whole chamber.
      for (const [x, y] of [[8.5, 0], [-8.5, 0], [0, 8.5], [0, -8.5]]) assert.ok(!solidAt(x, y, FOOT_T - 1.5), `cone at ${x} ${y}`);
      assert.ok(solidAt(8.5, 0, 1), 'the foot is whole below the cone');
      // Nothing but the LED's own hole lets light out: fill that, and the hollow is sealed in.
      const plug = Manifold.cylinder(FOOT_T, 8, 8, 64);
      assert.ok(print.add(plug).decompose().length === 1);
      assert.ok(print.add(plug).genus() <= 0, 'a hole through the side');
    }
  });
  test(`${shape}: prints at any slider setting a panel can use`, { timeout: 120000 }, async () => {
    for (const x of [{ tiltCentre: 45, tiltRim: 45 }, { lean: 'in' }, { lean: 'in', rings: 3 }, { lean: 'sweep', rings: 2 },
      { reach: 0.8, blendSize: 0.3, widthRatio: 0.2, ridgeCup: 1, tipSharpness: 1 }, { tipCurl: -1 }, { hexSize: 100, thickness: 6 }])
      await clean({ ...defaults(), shape, ...x });
  });
}

test('a leaning full-tile petal is thin walls to its tip: little left for infill, no supports', async () => {
  const { loadKernel } = await import('../site/src/kernel.js');
  const { defaults } = await import('../site/src/params.js');
  const { layout } = await import('../site/src/hexgrid.js');
  const { petalPlan } = await import('../site/src/pose.js');
  const { buildPiece } = await import('../site/src/petal.js');
  const { checkPrint } = await import('../site/src/printcheck.js');
  const wasm = await loadKernel();
  for (const shape of ['horn', 'lotus', 'tentacle']) {
    const p = { ...defaults(), rings: 1, shape }, plan = petalPlan(p, layout(p))[1], piece = buildPiece(wasm, p, plan).print;
    const top = piece.boundingBox().max[2];
    let infill = 0; // what two 0.45 mm perimeters a side leave, above the foot
    for (let z = 6.3; z < top; z += 0.6) infill += piece.slice(z).offset(-0.9, 'Miter').area() * 0.6;
    assert.ok(infill < 7000, `${shape}: ${(infill / 1000).toFixed(1)} cm³ of infill (was 11–28 before 1.0.18)`);
    assert.ok(!piece.slice(top - 8).isEmpty() && piece.slice(top - 8).decompose().length === 1, `${shape}: one wall near the top`);
    assert.equal(checkPrint(piece, p.minWall, { hollow: true }).overhang, 0, `${shape}: no supports`);
  }
});
