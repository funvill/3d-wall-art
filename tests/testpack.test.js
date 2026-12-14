import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { SHAPES } from '../site/src/petalShape.js';
import { buildLadder, buildLedGauge, buildTextSample, buildTestPack } from '../site/src/testpack.js';

test('ladder and text sample are valid', async () => {
  const wasm = await loadKernel();
  const ladder = checkSolid(buildLadder(wasm)), text = checkSolid(buildTextSample(wasm));
  assert.equal(ladder.ok, true); assert.equal(ladder.genus, 5);
  const gauge = checkSolid(buildLedGauge(wasm));
  assert.equal(gauge.ok, true); assert.equal(gauge.genus, 4);
  assert.equal(text.ok, true); assert.equal(text.genus, 0); assert.ok(text.volume < 60 * 24 * 2);
});
test('test pack contents do not depend on the current outline', async () => {
  const wasm = await loadKernel();
  for (const over of [{}, { outline: 'round', diameter: 480, numbers: false, depth: 20 }]) {
    const files = buildTestPack(wasm, { ...defaults(), ...over });
    for (const name of ['tp_base_01.stl', 'tp_base_02.stl', 'tp_base_03.stl', ...SHAPES.map(s => `tp_petal_${s}.stl`),
      'tp_petal_centre.stl', 'tp_led_gauge.stl', 'tp_ladder.stl', 'tp_text.stl', 'tp_readme.txt']) assert.ok(files.has(name), name);
    const stls = [...files].filter(([n]) => n.endsWith('.stl'));
    assert.ok(files.has('tp_pin.stl'));
    assert.ok(stls.every(([, b]) => b.length >= 684));
    for (const [n] of stls) assert.ok(files.get('tp_readme.txt').includes(n), n);
  }
});
