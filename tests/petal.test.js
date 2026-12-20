import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid, toTriangles } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
import { pinsInPlace } from '../site/src/pin.js';
import { buildPiece, buildPieces } from '../site/src/petal.js';
import { buildBase, baseEnvelope } from '../site/src/base.js';
import { ledInPlace } from '../site/src/led.js';
import { SHAPES } from '../site/src/petalShape.js';
import { FOOT_T, PIN_SPOTS } from '../site/src/constants.js';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);
const setup = async over => {
  const wasm = await loadKernel(), p = { ...defaults(), ...over };
  return { wasm, p, plans: petalPlan(p, layout(p)) };
};

test('three filament pins hold every petal', async () => {
  const pins = pinsInPlace(await loadKernel()), c = checkSolid(pins);
  assert.equal(c.ok, true); assert.equal(pins.decompose().length, 3);
  near(c.max[0] - c.min[0], 2 * PIN_SPOTS[0][0] + 1.75, 0.001); near(c.max[2] - c.min[2], 9, 0.001); // 9 mm of 1.75 mm filament each
});
for (const shape of SHAPES)
  test(`${shape}: grows out of its hex foot, with no stem or gap`, async () => {
    for (const x of [{ tiltCentre: 35, tiltRim: 35 }, { tiltCentre: 45, tiltRim: 45 }, { tiltCentre: 75, tiltRim: 75 },
      { thickness: 1.2, reach: 0.8, blendSize: 0.3 }, { thickness: 6, reach: 2.5, widthRatio: 0.8, depth: 40 }, { hexSize: 100 }]) {
      const { wasm, p, plans } = await setup({ shape, ...x });
      {
        for (const q of [plans[0], plans[2]]) {
          const { print, world } = buildPiece(wasm, p, q), c = checkSolid(print), what = `${JSON.stringify(x)} petal ${q.n}`;
          assert.equal(c.ok, true, what); assert.equal(print.decompose().length, 1, what);
          near(c.min[2], 0, 0.001, what);
          near(print.intersect(ledInPlace(wasm)).volume(), 0, 0.001, `LED, ${what}`);
          near(world.boundingBox().min[2], p.depth, 0.001, what); // sits flush on the base
          // Up to the top of the foot, nothing pokes out past this base's hexagon.
          const slab = wasm.Manifold.cube([400, 400, FOOT_T + 0.1], true).translate([0, 0, (FOOT_T + 0.1) / 2]);
          const hex = baseEnvelope(wasm, { ...p, depth: 40 });
          near(print.intersect(slab).subtract(hex).volume(), 0, 0.01, what);
        }
      }
    }
  });
test('with Marks under petal feet on, the foot carries a number and an up mark underneath', async () => {
  const { wasm, p, plans } = await setup({ footMarks: true });
  const { positions: v } = toTriangles(buildPiece(wasm, p, plans[2]).print);
  const marks = [];
  for (let i = 0; i < v.length; i += 3) if (Math.abs(v[i + 2] - 0.6) < 0.001) marks.push(v[i]);
  assert.ok(marks.some(x => x < -6) && marks.some(x => x > 6));
});
test('pin, petal and base fit together without overlap', async () => {
  for (const depth of [16, 20]) {
    const { wasm, p, plans } = await setup({ depth });
    const { bases } = layout(p);
    for (const plan of plans) {
      const pin = pinsInPlace(wasm).translate([plan.x, plan.y, p.depth]);
      const { world } = buildPiece(wasm, p, plan);
      const base = buildBase(wasm, p, bases[plan.n - 1]).translate([plan.x, plan.y, 0]);
      near(pin.intersect(world).volume(), 0, 0.01, `pin/petal ${plan.n}`);
      near(pin.intersect(base).volume(), 0, 0.01, `pin/base ${plan.n}`);
      near(world.intersect(base).volume(), 0, 0.01, `petal/base ${plan.n}`);
    }
  }
});
test('the LED hole through a foot opens into a cone, except under the petal', async () => {
  const { wasm, p, plans } = await setup({});
  const piece = buildPiece(wasm, p, plans[2]).print;
  const spot = (deg, r, z) => wasm.Manifold.cylinder(0.2, 0.3, 0.3, 16).translate([r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180), z]);
  const turns = Array.from({ length: 12 }, (_, k) => 30 * k);
  // 1 mm under the top of the foot the hole reaches 11.75 mm out, wherever no petal stands on it ...
  const open = turns.filter(d => piece.intersect(spot(d, 11, FOOT_T - 1)).volume() < 1e-9).length;
  assert.ok(open >= 6, `open in ${open} of 12 directions`);
  // ... and at the back it is still 13.5 mm across, all round.
  for (const d of turns) assert.ok(piece.intersect(spot(d, 8, 0.3)).volume() > 0, `solid at ${d}°`);
});

test('a type is one part: each copy, turned, matches its own petal built alone', async () => {
  const wasm = await loadKernel(), p = { ...defaults(), rings: 2, variation: 0, tipCurl: 0.3 };
  const plans = petalPlan(p, layout(p)), pieces = buildPieces(wasm, p, plans);
  for (const k of [1, 9, 12]) { // one of each ring type, turned and not
    const above = s => s.trimByPlane([0, 0, 1], FOOT_T + 0.5);
    const own = above(buildPiece(wasm, p, plans[k]).print), copy = above(pieces[k].print);
    assert.ok((own.subtract(copy).volume() + copy.subtract(own).volume()) / own.volume() < 1e-5, `petal ${plans[k].n}`);
    const { world, print } = pieces[k], at = print.translate([plans[k].x, plans[k].y, p.depth]).boundingBox().min;
    world.boundingBox().min.forEach((v, i) => assert.ok(Math.abs(v - at[i]) < 1e-6));
  }
});

test('marks under petal feet: off by default, on for older links, and cut only when on', async () => {
  const { loadKernel } = await import('../site/src/kernel.js');
  const { defaults, decodeHash } = await import('../site/src/params.js');
  const { layout } = await import('../site/src/hexgrid.js');
  const { petalPlan } = await import('../site/src/pose.js');
  assert.equal(defaults().footMarks, false);
  assert.equal(decodeHash('#v=1.0.13&rings=2').footMarks, true, 'a link from before 1.0.14 keeps its marks');
  assert.equal(decodeHash('#v=1.0.14&rings=2').footMarks, false);
  const wasm = await loadKernel(), p = defaults(), plan = petalPlan(p, layout(p))[1];
  const plain = buildPiece(wasm, p, plan).print, marked = buildPiece(wasm, { ...p, footMarks: true }, plan).print;
  assert.ok(plain.volume() > marked.volume() + 1, 'the marks are cut out of the foot only when on');
  assert.equal(plain.decompose().length, 1);
  const typeA = buildPiece(wasm, { ...p, footMarks: true }, plan, { label: 'A', up: false }).print;
  const firstLayer = typeA.intersect(wasm.Manifold.cube([200, 200, 0.2], true).translate([0, 0, 0.1]));
  assert.equal(firstLayer.decompose().length, 1, 'an A under the foot leaves no loose island on the first layer');
});
