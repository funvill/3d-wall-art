import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { BED } from '../site/src/constants.js';
import { generate, buildFiles } from '../site/src/exporters.js';
import { arrange } from '../site/src/plates.js';

test('parts on a plate stay on the bed and apart', () => {
  const sizes = Array.from({ length: 40 }, (_, i) => [30 + (i * 37) % 60, 25 + (i * 23) % 50]), plates = arrange(sizes);
  assert.deepEqual(plates.flat().map(p => p.index), sizes.map((_, i) => i));
  for (const plate of plates)
    for (const a of plate) {
      const [w, h] = sizes[a.index];
      assert.ok(a.x >= 5 && a.y >= 5 && a.x + w <= BED[0] - 5 && a.y + h <= BED[1] - 5);
      for (const b of plate) if (b !== a)
        assert.ok(a.x + w + 5 <= b.x || b.x + sizes[b.index][0] + 5 <= a.x || a.y + h + 5 <= b.y || b.y + sizes[b.index][1] + 5 <= a.y);
    }
  for (const [n, counts] of [[1, [1]], [7, [7]], [19, [7, 6, 6]], [37, [7, 6, 6, 6, 6, 6]]])
    assert.deepEqual(arrange(Array(n).fill([50, 50]), 6).map(p => p.length), counts);
  assert.deepEqual(arrange([[300, 10], [10, 10]]), [[{ index: 1, x: 5, y: 5 }]]); // too big: left out
});
test('plates hold every petal and base', async () => {
  const wasm = await loadKernel();
  for (const numbers of [true, false]) {
    const files = buildFiles(wasm, generate(wasm, { ...defaults(), numbers, variation: 1 }));
    const faces = start => [...files].filter(([n]) => n.startsWith(start)).reduce((sum, [, stl]) => sum + (stl.length - 84) / 50, 0);
    assert.equal(faces('plates/petals_'), faces('petal_'));
    assert.equal(faces('plates/bases_'), faces('base') * (numbers ? 1 : 7));
    assert.ok(![...files.keys()].some(n => n.includes('pin')), 'pins are cut from filament, not printed');
  }
});
