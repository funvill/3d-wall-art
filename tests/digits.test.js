import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel } from '../site/src/kernel.js';
import { digitsSection, SEGMENTS } from '../site/src/digits.js';
import { LETTERS } from '../site/src/pose.js';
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
  for (const ch of `0123456789${LETTERS}`) {
    assert.ok(digitsSection(wasm, ch, 4).area() > 0, ch);
    assert.ok(!seen.has(lit(ch)), `${ch} looks like ${seen.get(lit(ch))}`);
    seen.set(lit(ch), ch);
  }
});
test('no type letter reads as another when its foot is turned upside down', () => {
  const half = { a: 'd', b: 'e', c: 'f', d: 'a', e: 'b', f: 'c', g: 'g' }, set = s => [...s].sort().join('');
  const byLook = new Map([...LETTERS].map(ch => [set(SEGMENTS[ch]), ch]));
  for (const ch of LETTERS) {
    const other = byLook.get(set([...SEGMENTS[ch]].map(seg => half[seg]).join('')));
    assert.ok(other === undefined || other === ch, `${ch} turned round reads as ${other}`);
  }
});

test('marks under a petal foot, in Bead Medium Open, leave no loose island on the first layer', async () => {
  const { footTextSection } = await import('../site/src/digits.js');
  const { buildFootMarkSample } = await import('../site/src/testpack.js');
  const { GLYPHS } = await import('../site/src/footGlyphs.js');
  const wasm = await loadKernel(), { CrossSection, Manifold } = wasm;
  const islands = sec => CrossSection.square([60, 60], true).subtract(sec).decompose().length - 1;
  assert.ok(islands(digitsSection(wasm, 'A', 6)) > 0, 'the old seven-segment A had one');
  for (const ch of [...'0123456789', ...LETTERS]) {
    assert.ok(GLYPHS[ch], `an outline for ${ch}`);
    const sec = footTextSection(wasm, ch, 7.2);
    assert.equal(sec.decompose().length >= 1 && islands(sec), 0, ch);
  }
  for (const t of ['88', '19', 'AE', 'yy']) {
    const { min, max } = footTextSection(wasm, t, 7.2).bounds();
    assert.ok(max[0] - min[0] < 11, `${t} fits under the foot`); assert.ok(Math.abs(min[0] + max[0]) < 1e-9, 'centred');
  }
  const layer = buildFootMarkSample(wasm).intersect(Manifold.cube([200, 200, 0.2], true).translate([0, 0, 0.1]));
  assert.equal(layer.decompose().length, 1, 'the sample prints its first layer in one piece');
});
