import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel } from '../site/src/kernel.js';
import { digitsSection, underlinedDigits } from '../site/src/digits.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} vs ${b}`);

test('digit areas and bounds', async () => {
  const wasm = await loadKernel();
  near(digitsSection(wasm, '8', 4).area(), 8.32);
  near(digitsSection(wasm, '1', 4).area(), 3.2);
  const { min, max } = digitsSection(wasm, '28', 4).bounds();
  near(min[0], -2.8); near(max[0], 2.8); near(min[1], -2); near(max[1], 2);
});
test('mirroring flips a digit left to right', async () => {
  const wasm = await loadKernel();
  const right = wasm.CrossSection.square([10, 10]).translate([0, -5]);
  const plain = digitsSection(wasm, '7', 4), flipped = digitsSection(wasm, '7', 4, true);
  near(plain.area(), flipped.area());
  assert.ok(plain.intersect(right).area() > flipped.intersect(right).area() + 1);
});
test('underlined numbers cannot be read upside down', async () => {
  const wasm = await loadKernel();
  const differs = (a, b) => a.subtract(b).area() + b.subtract(a).area();
  for (const [a, b] of [['6', '9'], ['12', '21'], ['68', '89'], ['8', '8']]) {
    const turned = underlinedDigits(wasm, a, 4).rotate(180);
    assert.ok(differs(turned, underlinedDigits(wasm, b, 4)) > 2, `${a} turned over looks like ${b}`);
  }
  const { min, max } = underlinedDigits(wasm, '28', 4).bounds();
  near(max[1] - min[1], 5.4); near(max[1] + min[1], 0);
});
