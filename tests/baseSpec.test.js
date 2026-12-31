// docs/flower-base-spec.md is copied into other projects, so its example code has to make the real parts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { defaults } from '../site/src/params.js';
import { buildBase } from '../site/src/base.js';
import { pinsInPlace } from '../site/src/pin.js';
import { ledInPlace } from '../site/src/led.js';
import * as C from '../site/src/constants.js';

const text = readFileSync(new URL('../docs/flower-base-spec.md', import.meta.url), 'utf8').replace(/\r/g, '');
const [library, example] = [...text.matchAll(/```js\n([\s\S]*?)```/g)].map(m => m[1]);
const dir = mkdtempSync(join(tmpdir(), 'flower-base-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'flower-base.mjs'), library.replace("'manifold-3d'", JSON.stringify(import.meta.resolve('manifold-3d'))));
const spec = await import(pathToFileURL(join(dir, 'flower-base.mjs')));
const { wasm } = spec;
const apart = (a, b) => a.subtract(b).volume() + b.subtract(a).volume();

test("the spec's base is the generator's plain base, one bolt or two", () => {
  for (const depth of [16, 30]) {
    const real = buildBase(wasm, { ...defaults(), depth }, null), copy = spec.flowerBase({ depth });
    assert.equal(copy.genus(), real.genus());
    assert.ok(apart(real, copy) < 0.1, `depth ${depth}: ${apart(real, copy)} mm3 apart`);
  }
});

test("the spec's foot sits on the base, clear of the pins and the LED", () => {
  const foot = spec.foot(), box = foot.boundingBox();
  assert.equal(foot.genus(), 1); // the LED's hole; the pin holes are blind
  assert.ok(Math.abs(box.max[0] - (spec.SPEC.width / 2 - C.FOOT_GAP)) < 0.001);
  assert.ok(Math.abs(box.max[2] - C.FOOT_T) < 0.001);
  for (const turn of [0, 60, 120, 180, 240, 300])
    assert.ok(pinsInPlace(wasm).rotate([0, 0, turn % 120]).intersect(foot.rotate([0, 0, turn])).volume() < 1e-6, `turn ${turn}`);
  assert.ok(ledInPlace(wasm).intersect(foot).volume() < 1e-6);
});

test("the spec's example runs and writes both files", async () => {
  const from = process.cwd();
  writeFileSync(join(dir, 'make.mjs'), example);
  process.chdir(dir);
  try { await import(pathToFileURL(join(dir, 'make.mjs'))); } finally { process.chdir(from); }
  for (const name of ['base.stl', 'shade.stl']) assert.ok(existsSync(join(dir, name)), name);
});
