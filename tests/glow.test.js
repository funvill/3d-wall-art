import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, toTriangles } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
import { buildPiece } from '../site/src/petal.js';
import { boxTree, thicknessBetween } from '../site/src/rays.js';
import { lightArriving, ledColours, EFFECTS } from '../site/src/glow.js';
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);

test('thickness along a line', async () => {
  const { Manifold } = await loadKernel();
  const ring = Manifold.sphere(20, 64).subtract(Manifold.sphere(15, 64)), tree = boxTree(toTriangles(ring));
  near(thicknessBetween(tree, -40, 0.3, 0.2, 40, 0.3, 0.2), 10, 0.2, 'right through');
  near(thicknessBetween(tree, 0.1, 0.3, 0.2, 40, 0.3, 0.2), 5, 0.1, 'from the hollow out');
  near(thicknessBetween(tree, 17, 0.3, 0.2, 40, 0.3, 0.2), 3, 0.1, 'from inside the wall');
  near(thicknessBetween(tree, -40, 25, 0, 40, 25, 0), 0, 1e-9, 'past it');
  near(thicknessBetween(tree, 25, 0, 0, 40, 0, 0), 0, 1e-9, 'behind the start');
});
test('a wall blocks light, and thin plastic lets some through', async () => {
  const { Manifold } = await loadKernel();
  const arriving = thick => {
    const wall = boxTree(toTriangles(Manifold.cube([thick, 40, 40], true)));
    return lightArriving({ points: [-10, 0, 1, -10, 0, 1, -10, 0, -1], stride: 3, count: 3, leds: [[10, 0, 1], [-20, 0, 1]],
      range: 100, floor: 0, blockers: [{ tree: wall, x: 0, y: 0 }] });
  };
  const thin = arriving(1), solid = arriving(8);
  assert.ok(thin[0] > 0.2 && thin[0] < 0.6); assert.ok(solid[0] < 0.01);
  assert.equal(solid[1], 1); // nothing between
  assert.equal(solid[4], 0); // below the floor
});
test('a petal is lit on the side of its own LED and shades the other side', async () => {
  const wasm = await loadKernel(), p = defaults(), plan = petalPlan(p, layout(p))[2];
  const mesh = toTriangles(buildPiece(wasm, p, plan).print), yaw = plan.members[0].yaw * Math.PI / 180;
  // Half way up the petal, just outside it on the side it leans to, and behind it.
  const at = out => [out * Math.cos(yaw), out * Math.sin(yaw), 30];
  const found = lightArriving({ points: [...at(16), ...at(-15)], stride: 3, count: 2, leds: [[0, 0, 7]], range: 100, floor: 6,
    blockers: [{ tree: boxTree(mesh), x: 0, y: 0 }] });
  near(found[0], 1, 1e-6); assert.ok(found[1] < 0.3, `${found[1]}`);
});
test('every effect gives each LED a colour between 0 and 1', () => {
  const leds = layout({ ...defaults(), rings: 3 }).bases, a = [1, 0.3, 0], b = [0, 0.2, 1];
  for (const effect of Object.values(EFFECTS)) for (const time of [0, 1.7, 5000]) {
    const colours = ledColours(effect, leds, time, a, b);
    assert.equal(colours.length, leds.length);
    assert.ok(colours.flat().every(c => c >= 0 && c <= 1), effect);
  }
  assert.deepEqual(ledColours('blend', leds, 0, a, b)[0], a);
  assert.deepEqual(ledColours('solid', [{ x: 0, y: 0 }], 0, a, b), [a]);
  assert.deepEqual(ledColours('solid', [], 0, a, b), []);
});
test('more light gets through translucent filament than white', async () => {
  const { lightArriving: arriving, FILAMENTS } = await import('../site/src/glow.js');
  const { boxTree: tree } = await import('../site/src/rays.js');
  // A 2 mm wall between the point and the LED.
  const wall = { positions: new Float32Array([-50, -50, 5, 50, -50, 5, 50, 50, 5, -50, 50, 5, -50, -50, 7, 50, -50, 7, 50, 50, 7, -50, 50, 7]),
    indices: new Uint32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]) };
  const shine = soak => arriving({ points: [0, 0, 10], stride: 3, count: 1, leds: [[0, 0, 0]], range: 100, floor: -1,
    blockers: [{ tree: tree(wall), x: 0, y: 0 }], soak })[0];
  assert.ok(Math.abs(shine(FILAMENTS.White) - Math.exp(-2 / 1.1)) < 0.01);
  assert.ok(shine(FILAMENTS['Translucent or natural']) > 3 * shine(FILAMENTS.White));
});

test('Fireflies always glows a few LEDs, each in one colour, and no two peak together', () => {
  for (const [count, flies] of [[1, 1], [2, 2], [7, 3], [19, 3], [41, 5], [99, 12]]) {
    const leds = Array.from({ length: count }, (_, i) => ({ x: i, y: 0 })), step = Math.floor(8000 / flies) / 1000;
    const glows = leds.map(() => []), was = leds.map(() => null), shades = leds.map(() => null), lit = new Set();
    for (let k = 0; k < 40 * count; k++) { // ten looks for each start, over four rounds
      const now = ledColours('fireflies', leds, (k + 0.5) * step / 10), on = now.flatMap((c, i) => Math.max(...c) > 0 ? [i] : []);
      assert.equal(on.length, flies, `${count} LEDs at look ${k}`);
      for (const i of on) {
        const sum = now[i][0] + now[i][1] + now[i][2], shade = now[i].map(v => v / sum);
        if (was[i] !== k - 1) { glows[i].push(k); shades[i] = shade; }
        else if (count > 2) shade.forEach((v, j) => assert.ok(Math.abs(v - shades[i][j]) < 1e-6, `LED ${i} changed colour mid-glow`));
        was[i] = k;
        lit.add(i);
      }
    }
    assert.equal(lit.size, count);
    if (count > 2) {
      const starts = glows.flat().filter(k => k > 0);
      assert.equal(new Set(starts).size, starts.length, 'two started together');
    }
  }
});
