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

test('layout settings: empty middle, turn, rim size, tilt curve and variation amounts', async () => {
  const { layout } = await import('../site/src/hexgrid.js');
  const { petalPlan } = await import('../site/src/pose.js');
  const { buildCleat } = await import('../site/src/cleat.js');
  const { loadKernel } = await import('../site/src/kernel.js');
  const p = { ...defaults(), rings: 2 }, plan = over => petalPlan({ ...p, ...over }, layout({ ...p, ...over }));
  const base = plan({});
  assert.equal(layout({ ...p, hollow: 1 }).bases.length, 18, 'ring 0 left out');
  assert.equal(layout({ ...p, hollow: 2 }).bases.length, 12, 'only ring 2');
  assert.ok(layout({ ...p, hollow: 3 }).error, 'nothing left is an error');
  const wasm = await loadKernel(), cleat = buildCleat(wasm, { ...p, hollow: 1 }, layout({ ...p, hollow: 1 }));
  assert.equal(cleat.panel.length, 2, 'a strip each side of the empty middle');
  plan({ turn: 30 }).forEach((pl, i) => assert.ok(Math.abs(pl.members[0].yaw - base[i].members[0].yaw - 30) < 1e-9));
  const len = pl => pl.members[0].length, rim = base.at(-1), small = plan({ rimSize: 0.5 }).at(-1);
  assert.ok(len(small) < 0.6 * len(rim), 'rim petals shrink');
  assert.equal(len(plan({ rimSize: 0.5 })[0]), len(base[0]), 'the centre does not');
  const tilt = (over, i) => plan(over)[i].members[0].tilt;
  const mid = base.findIndex(pl => pl.ring === 1); // halfway out on a two-ring wall
  assert.ok(tilt({ tiltCurve: 2 }, mid) > tilt({}, mid) + 3, 'a late curve keeps the centre tilt longer');
  assert.ok(tilt({ tiltCurve: 0.5 }, mid) < tilt({}, mid) - 3, 'an early one reaches the rim tilt sooner');
  const vary = { variation: 1 }, flat = plan({ ...vary, varyLength: 0, varyTilt: 0, varyTurn: 0 });
  assert.deepEqual(flat.map(pl => pl.members[0].length.toFixed(6)), plan({ variation: 0 }).map(pl => pl.members[0].length.toFixed(6)));
});
