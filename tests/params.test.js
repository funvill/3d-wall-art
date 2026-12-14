import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, encodeHash, decodeHash, toPreset, fromPreset } from '../site/src/params.js';
import { mulberry32 } from '../site/src/rng.js';

test('defaults', () => {
  const p = defaults();
  assert.equal(p.hexSize, 50); assert.equal(p.depth, 16); assert.equal(p.shape, 'agave');
  assert.equal(p.reach, 1.6); assert.equal(p.minWall, 1.2); assert.equal(p.clearance, 0.15);
});
test('hash round trip keeps only changes', () => {
  assert.equal(encodeHash(defaults()), '#');
  const p = { ...defaults(), rings: 3, shape: 'quill', numbers: false };
  assert.deepEqual(decodeHash(encodeHash(p)), p);
});
test('bad link values fall back or clamp', () => {
  const p = decodeHash('#rings=abc&depth=-5&zzz=1&shape=rose&seed=7.6&reach=99');
  assert.equal(p.rings, 1); assert.equal(p.depth, 16); assert.equal(p.shape, 'agave');
  assert.equal(p.seed, 8); assert.equal(p.reach, 2.5); assert.equal('zzz' in p, false);
});
test('links from before the LED still load', () => {
  assert.deepEqual(decodeHash('#budCount=3&hexSize=40&depth=12&tiltRim=20&rings=2'), { ...defaults(), rings: 2, tiltRim: 35 });
});
test('empty and malformed link values keep the defaults', () => {
  assert.deepEqual(decodeHash(''), defaults());
  assert.deepEqual(decodeHash('#twist=&depth=%E0%A4%A&numbers=maybe'), defaults());
});
test('preset round trip and bad preset', () => {
  const p = { ...defaults(), twist: -40 };
  assert.deepEqual(fromPreset(toPreset(p)), p);
  assert.deepEqual(fromPreset('not json'), defaults());
  assert.deepEqual(fromPreset('null'), defaults());
  assert.deepEqual(fromPreset('{"version":1,"params":{"twist":null,"depth":[20]}}'), defaults());
});
test('mulberry32 is repeatable', () => {
  const a = mulberry32(1), b = mulberry32(1), c = mulberry32(2);
  const x = a(); assert.equal(x, b()); assert.notEqual(x, c()); assert.ok(x >= 0 && x < 1);
});
