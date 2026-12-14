import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { buildBase, boltHeights } from '../site/src/base.js';
import { pinsInPlace } from '../site/src/pin.js';
import { buildLed, ledInPlace } from '../site/src/led.js';
import { LED_CLIP_D, LED_CLIP_Z, LED_NECK_D, LED_WELL_D, PLATE, WALL } from '../site/src/constants.js';
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);

test('the LED has the measured size', async () => {
  const { body, lens } = buildLed(await loadKernel()), b = checkSolid(body), l = checkSolid(lens);
  assert.ok(b.ok && l.ok);
  near(b.min[2], -10, 0.001); near(l.max[2], 13, 0.001); near(l.max[0], 4, 0.001);
  const box = body.trimByPlane([0, 0, 1], -5).trimByPlane([0, 0, -1], 0.5).boundingBox(); // above the wires and ears
  near(box.max[0] - box.min[0], 22, 0.001); near(box.max[1] - box.min[1], 20, 0.001);
});
test('the LED goes through the hole its gauge print picked, and the foot above leaves that hole clear', () => {
  const { ledHole } = defaults();
  assert.equal(ledHole, 12.2); // hole 4 of the gauge, tried with the real LED
  assert.ok(LED_NECK_D < ledHole && LED_CLIP_D <= ledHole && ledHole < LED_WELL_D);
  assert.ok(LED_CLIP_Z[0] >= PLATE);
});
test('the LED slides in from behind, past every screw, post and pin', async () => {
  const wasm = await loadKernel(), { Manifold } = wasm;
  for (const depth of [16, 20, 40]) for (const hexSize of [50, 100]) {
    const p = { ...defaults(), depth, hexSize }, inside = hexSize / 2 - WALL;
    // The end of a screw, its nut or its head, whichever is bigger, inside every wall.
    const screws = [0, 1, 2, 3, 4, 5].flatMap(k => boltHeights(depth).map(z =>
      Manifold.cylinder(4, 3.2, 3.2, 24).rotate([0, -90, 0]).translate([inside, 0, z]).rotate([0, 0, 60 * k])));
    const cup = buildBase(wasm, p, layout(p).bases[0]).add(pinsInPlace(wasm).translate([0, 0, depth])).add(Manifold.union(screws));
    const led = ledInPlace(wasm).translate([0, 0, depth]);
    for (let back = 0; back <= depth + 14; back += 1) {
      const hit = cup.intersect(led.translate([0, 0, -back]));
      // On the way in, only the tabs may touch, and only the hole they snap through.
      const rest = hit.subtract(Manifold.cylinder(PLATE + 0.02, 6.1, 6.1, 64).translate([0, 0, depth - PLATE - 0.01]));
      near(rest.volume(), 0, 0.001, `depth ${depth}, hex ${hexSize}, ${back} mm back`);
    }
  }
});
