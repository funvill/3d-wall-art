import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel } from '../site/src/kernel.js';
import { digitsSection } from '../site/src/digits.js';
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
test('type letters are drawn, each unlike any digit', async () => {
  const wasm = await loadKernel(), cell = wasm.CrossSection.square([0.2, 0.2]);
  // Seven bits, one per segment lit: no two characters may light the same set.
  const lit = ch => ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(seg => {
    const at = { a: [1.2, 3.6], b: [2.2, 3], c: [2.2, 1], d: [1.2, 0.4], e: [0.2, 1], f: [0.2, 3], g: [1.2, 2] }[seg];
    return digitsSection(wasm, ch, 4).translate([1.2, 2]).intersect(cell.translate([at[0] - 0.1, at[1] - 0.1])).area() > 0 ? 1 : 0;
  }).join('');
  const seen = new Map();
  for (const ch of '0123456789AbCdEFHJLnoPrtUy') {
    assert.ok(digitsSection(wasm, ch, 4).area() > 0, ch);
    assert.ok(!seen.has(lit(ch)), `${ch} looks like ${seen.get(lit(ch))}`);
    seen.set(lit(ch), ch);
  }
});
