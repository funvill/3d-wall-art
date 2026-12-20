import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { SHAPE_LIST, SHAPES, petalControls, PETAL_KEYS, suggestedFor } from '../site/src/shapes/index.js';
import { PARAM_DEFS, defaults } from '../site/src/params.js';

const src = new URL('../site/src/', import.meta.url);

test('every shape file is listed once, with what the panel needs', () => {
  const files = readdirSync(new URL('shapes/', src)).filter(f => !['index.js', 'math.js'].includes(f)).map(f => f.replace('.js', ''));
  assert.deepEqual([...SHAPES].sort(), files.sort(), 'each shape has its own file, named by its id');
  assert.equal(new Set(SHAPE_LIST.map(s => s.name)).size, SHAPE_LIST.length, 'names differ');
  const defs = new Map(PARAM_DEFS.map(d => [d.key, d]));
  for (const s of SHAPE_LIST) {
    assert.ok(['leaf', 'tile'].includes(s.kind), s.id);
    assert.equal(typeof (s.kind === 'leaf' ? s.outline : s.profile), 'function', s.id);
    assert.ok(Object.keys(s.controls ?? {}).every(k => PETAL_KEYS.includes(k)), `${s.id}: controls name Petals settings`);
    for (const [key, value] of Object.entries(suggestedFor(s.id))) {
      const d = defs.get(key);
      assert.ok(PETAL_KEYS.includes(key) && value >= d.min && value <= d.max, `${s.id}: suggested ${key} is a Petals setting in range`);
    }
    const shown = petalControls(s.id).map(c => c.key);
    assert.ok(shown.includes('reach') && shown.includes('widthRatio'), s.id);
  }
  assert.ok(PETAL_KEYS.every(k => k in defaults()), 'every Petals setting is a setting');
});

test('shape names appear only in shapes/ and in the looks', () => {
  const quoted = new RegExp(`'(${SHAPES.join('|')})'`);
  for (const f of readdirSync(src).filter(f => f.endsWith('.js') && f !== 'looks.js')) {
    const text = readFileSync(new URL(f, src), 'utf8');
    assert.ok(!quoted.test(text), `${f} names a shape: ${text.match(quoted)?.[0]}`);
  }
});

test('edge ruffle, sideways bend and sway change the shape, and at 0 change nothing', async () => {
  const { petalMesh } = await import('../site/src/petalShape.js');
  const { hornMesh } = await import('../site/src/hornShape.js');
  const leaf = { length: 80, width: 48, rootHalf: 10, rootT: 7, sink: 8, tipSharpness: 0.6, ridgeCup: 0.35, tipCurl: 0, thickness: 2.5, minWall: 1.2 };
  const same = (a, b) => a.positions.every((v, i) => v === b.positions[i]);
  const plain = petalMesh('agave', leaf);
  assert.ok(same(plain, petalMesh('agave', { ...leaf, ruffle: 0, sideBend: 0, ruffleWaves: 6 })));
  const ruffled = petalMesh('agave', { ...leaf, ruffle: 1 }), bent = petalMesh('agave', { ...leaf, sideBend: 1 });
  assert.ok(!same(plain, ruffled) && !same(plain, bent));
  const tipY = m => { const ys = []; for (let i = 0; i < m.positions.length; i += 3) if (m.positions[i] > 79.9) ys.push(m.positions[i + 1]); return ys.reduce((a, b) => a + b) / ys.length; };
  assert.ok(Math.abs(tipY(bent) - tipY(plain) - 20) < 0.01, 'the tip moves a quarter of the length sideways');
  const tile = { ...defaults(), across: 49.4, z0: 6, length: 80, width: 50, tilt: 70, yaw: 0 };
  const flat = m => m.positions;
  const still = hornMesh('horn', tile), swaying = hornMesh('horn', { ...tile, sway: 1 });
  assert.ok(flat(still).some((v, i) => v !== flat(swaying)[i]));
  assert.ok(flat(still).every((v, i) => v === flat(hornMesh('horn', { ...tile, sway: 0 }))[i]));
});
