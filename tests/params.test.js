import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES } from '../site/src/petalShape.js';
import { LOOKS, applyLook } from '../site/src/looks.js';
import { defaults, encodeHash, decodeHash, toPreset, fromPreset, linkVersion } from '../site/src/params.js';
import { VERSION } from '../site/src/version.js';
import { mulberry32 } from '../site/src/rng.js';

test('defaults', () => {
  const p = defaults();
  assert.equal(p.hexSize, 50); assert.equal(p.depth, 16); assert.equal(p.shape, 'agave');
  assert.equal(p.reach, 1.6); assert.equal(p.minWall, 1.2); assert.equal(p.clearance, 0.15);
});
test('hash round trip keeps only changes', () => {
  assert.equal(encodeHash(defaults()), `#v=${VERSION}`); // links name the version that made them
  const p = { ...defaults(), rings: 3, shape: 'quill', numbers: false };
  assert.deepEqual(decodeHash(encodeHash(p)), p);
});
test('bad link values fall back or clamp', () => {
  const p = decodeHash('#rings=abc&depth=-5&zzz=1&shape=rose&seed=7.6&reach=99');
  assert.equal(p.rings, 1); assert.equal(p.depth, 16); assert.equal(p.shape, 'agave');
  assert.equal(p.seed, 8); assert.equal(p.reach, 2.5); assert.equal('zzz' in p, false);
});
test('links from before the LED still load', () => {
  assert.deepEqual(decodeHash('#budCount=3&hexSize=40&depth=12&tiltRim=20&rings=2'), { ...defaults(), rings: 2, tiltRim: 35, variation: 1, footMarks: true, numbers: true }); // no version: older than 1.0.10
});
test('empty and malformed link values keep the defaults', () => {
  assert.deepEqual(decodeHash(''), defaults());
  assert.deepEqual(decodeHash('#v=1.0.10&twist=&depth=%E0%A4%A&numbers=maybe'), { ...defaults(), footMarks: true }); // 1.0.10 had marks under the feet
});
test('preset round trip and bad preset', () => {
  const p = { ...defaults(), twist: -40 };
  assert.deepEqual(fromPreset(toPreset(p)), p);
  assert.deepEqual(fromPreset('not json'), defaults());
  assert.deepEqual(fromPreset('null'), defaults());
  assert.deepEqual(fromPreset('{"version":1,"generator":"1.0.10","params":{"twist":null,"depth":[20]}}'), { ...defaults(), footMarks: true, numbers: true });
});
test('mulberry32 is repeatable', () => {
  const a = mulberry32(1), b = mulberry32(1), c = mulberry32(2);
  const x = a(); assert.equal(x, b()); assert.notEqual(x, c()); assert.ok(x >= 0 && x < 1);
});
test('every shape and look survives a link and a preset file', () => {
  for (const p of [...SHAPES.map(shape => ({ ...defaults(), shape })), ...Object.keys(LOOKS).map(n => applyLook(defaults(), n))]) {
    assert.deepEqual(decodeHash(encodeHash(p)), p);
    assert.deepEqual(fromPreset(toPreset(p)), p);
  }
});
test('a look keeps the sizes tuned to the printer and the LEDs', () => {
  const mine = { ...defaults(), ledHole: 12.5, clearance: 0.2, hexSize: 60, depth: 20, seed: 7, twist: 40 };
  const p = applyLook(mine, 'Ocean swell');
  assert.equal(p.shape, 'horn'); assert.equal(p.twist, 0);
  for (const k of ['ledHole', 'clearance', 'hexSize', 'depth', 'seed']) assert.equal(p[k], mine[k]);
});
test('every base is 50 mm, whatever a link or preset asks for, so any petal fits any base', () => {
  assert.equal(decodeHash('#hexSize=100').hexSize, 50);
  assert.equal(fromPreset(JSON.stringify({ params: { hexSize: 70 } })).hexSize, 50);
});
test('the version is the same in the page and in package.json, and goes into presets', async () => {
  const { VERSION } = await import('../site/src/version.js');
  const { readFile } = await import('node:fs/promises');
  assert.equal(JSON.parse(await readFile(new URL('../package.json', import.meta.url))).version, VERSION);
  assert.equal(JSON.parse(toPreset(defaults())).generator, VERSION);
});
test('a link names its version, and old links without one still open', () => {
  assert.equal(linkVersion(encodeHash({ ...defaults(), shape: 'flame' })), VERSION);
  assert.equal(linkVersion('#shape=flame'), null);
  assert.equal(decodeHash('#shape=flame').shape, 'flame');
});

test('Variation 0 is the default since 1.0.10; older links and presets left it out, meaning 1', () => {
  assert.equal(defaults().variation, 0);
  assert.equal(decodeHash('#v=1.0.8&rings=2&seed=0').variation, 1); // the printed wall's link
  assert.equal(decodeHash('#v=1.0.9&rings=2').variation, 1);
  assert.equal(decodeHash('#v=1.0.9&variation=0').variation, 0);
  assert.equal(decodeHash('').variation, 0);
  assert.equal(decodeHash('#rings=2&seed=5').variation, 1); // a link from before links had a version
  assert.equal(fromPreset(JSON.stringify({ version: 1, params: { rings: 2 } })).variation, 1); // a preset from before presets had one
  assert.equal(decodeHash(encodeHash(defaults())).variation, 0);
  assert.equal(decodeHash(encodeHash({ ...defaults(), variation: 1 })).variation, 1);
  const old = JSON.stringify({ version: 1, generator: '1.0.8', params: { rings: 2 } });
  assert.equal(fromPreset(old).variation, 1);
  assert.equal(fromPreset(toPreset(defaults())).variation, 0);
});
test('base pieces and joined plates are settings, and looks keep them', () => {
  assert.equal(defaults().basePieces, 'single'); assert.equal(defaults().printAs, 'parts');
  const p = { ...defaults(), basePieces: 'clusters', printAs: 'joined' };
  assert.deepEqual(decodeHash(encodeHash(p)), p);
  assert.equal(decodeHash('#basePieces=huge').basePieces, 'single');
  const look = applyLook(p, 'Tentacles');
  assert.equal(look.basePieces, 'clusters'); assert.equal(look.printAs, 'joined');
});

test('numbers inside the bases start off; links and presets from before 1.0.26 keep them on', () => {
  assert.equal(defaults().numbers, false);
  assert.equal(decodeHash('').numbers, false);
  assert.equal(decodeHash('#v=1.0.25&rings=2').numbers, true);
  assert.equal(decodeHash('#v=1.0.25&numbers=false').numbers, false);
  assert.equal(decodeHash('#v=1.0.26&rings=2').numbers, false);
  assert.equal(decodeHash(encodeHash({ ...defaults(), numbers: true })).numbers, true);
  assert.equal(fromPreset(JSON.stringify({ version: 1, generator: '1.0.20', params: { rings: 2 } })).numbers, true);
  assert.equal(fromPreset(toPreset(defaults())).numbers, false);
});
