// The Petals settings added in 1.0.27: widest point, narrow stem, arch and twist along the length (leaves),
// taper and ridges turn (full tiles). At their defaults they change nothing; at their ends they still build
// a sound piece that sits on its foot and keeps clear of the LED.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
import { buildPiece, draftPetals } from '../site/src/petal.js';
import { ledInPlace } from '../site/src/led.js';
import { petalMesh, outlineAt } from '../site/src/petalShape.js';
import { LEAVES, HORNS, petalControls } from '../site/src/shapes/index.js';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);
const NEW = ['widest', 'waist', 'arch', 'bladeTwist'];
const plansOf = p => petalPlan(p, layout(p));

test('at their defaults the new settings change no petal at all', () => {
  for (const shape of [...LEAVES, ...HORNS]) {
    const p = { ...defaults(), shape, rings: 1 }, without = { ...p };
    for (const k of NEW) delete without[k];
    const plan = plansOf(p)[2];
    const a = draftPetals(p, plan), b = draftPetals(without, plan);
    a.forEach((m, i) => assert.deepEqual(Array.from(m.positions), Array.from(b[i].positions), shape));
  }
});

test('the widest point moves, the ends stay', () => {
  assert.equal(outlineAt(0.3), 0.3);
  for (const w of [0, 1]) { near(outlineAt(0, w), 0, 1e-12); near(outlineAt(1, w), 1, 1e-12); }
  assert.ok(outlineAt(0.5, 1) < 0.5 && outlineAt(0.5, 0) > 0.5); // toward the tip, the outline is reached later
  const o = { length: 60, width: 30, rootHalf: 4, rootT: 3, sink: 6, tipSharpness: 0.6, ridgeCup: 0, tipCurl: 0, thickness: 2.5, minWall: 1.2 };
  const widestAt = widest => { // x of the widest section
    const { positions: v } = petalMesh('teardrop', { ...o, widest });
    let best = 0, at = 0;
    for (let i = 0; i < v.length; i += 3) if (v[i + 1] > best) { best = v[i + 1]; at = v[i]; }
    return at;
  };
  assert.ok(widestAt(0.1) < widestAt(0.5) && widestAt(0.5) < widestAt(0.9));
});

test('a narrow stem is narrower at the root and the same at the tip', () => {
  const o = { length: 60, width: 30, rootHalf: 6, rootT: 3, sink: 6, tipSharpness: 0.6, ridgeCup: 0, tipCurl: 0, thickness: 2.5, minWall: 1.2 };
  const halfAt = (waist, x) => {
    const { positions: v } = petalMesh('teardrop', { ...o, waist });
    let w = 0;
    for (let i = 0; i < v.length; i += 3) if (Math.abs(v[i] - x) < 2.5) w = Math.max(w, v[i + 1]);
    return w;
  };
  assert.ok(halfAt(1, 5) < 0.7 * halfAt(0, 5));
  near(halfAt(1, 58), halfAt(0, 58), 0.01);
});

test('twist along the length turns the tip, not the root; arch moves the middle, not the ends', () => {
  const o = { length: 60, width: 30, rootHalf: 6, rootT: 3, sink: 6, tipSharpness: 0, ridgeCup: 0, tipCurl: 0, thickness: 2.5, minWall: 1.2 };
  const span = (over, x) => { // how far the section at x reaches up and down
    const { positions: v } = petalMesh('teardrop', { ...o, ...over });
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < v.length; i += 3) if (Math.abs(v[i] - x) < 1.5) { lo = Math.min(lo, v[i + 2]); hi = Math.max(hi, v[i + 2]); }
    return [lo, hi];
  };
  const flat = span({}, 45), turned = span({ twist: 1 }, 45);
  assert.ok(turned[1] - turned[0] > 3 * (flat[1] - flat[0])); // the blade stands on edge near the tip
  assert.ok(span({ arch: 1 }, 30)[0] > span({}, 30)[0] + 5);
  for (const over of [{ twist: 1 }, { arch: 1 }]) { // the root, buried in the foot, stays put
    const [a, b] = [span(over, -1), span({}, -1)];
    near(a[0], b[0], 0.01); near(a[1], b[1], 0.01);
  }
});

test('every shape builds a sound piece with each new setting at either end', async () => {
  const wasm = await loadKernel();
  for (const shape of [...LEAVES, ...HORNS]) {
    const keys = petalControls(shape).map(c => c.key).filter(k => NEW.includes(k));
    for (const key of keys) for (const value of key === 'widest' ? [0, 1] : [-1, 1].filter(v => v >= 0 || key !== 'waist')) {
      const p = { ...defaults(), shape, [key]: value }, what = `${shape} ${key} ${value}`;
      for (const plan of [plansOf(p)[0], plansOf(p)[2]]) {
        const { print } = buildPiece(wasm, p, plan), c = checkSolid(print);
        assert.equal(c.ok, true, what); assert.equal(print.decompose().length, 1, what);
        near(c.min[2], 0, 0.001, what);
        near(print.intersect(ledInPlace(wasm)).volume(), 0, 0.001, `LED, ${what}`);
      }
    }
  }
});
