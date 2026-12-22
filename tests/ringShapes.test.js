// A shape for each ring (1.0.28): shapeRing0 is the centre, shapeRing1 the first ring out, and so on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid } from '../site/src/kernel.js';
import { defaults, decodeHash, encodeHash } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan, shapeAt } from '../site/src/pose.js';
import { typesOf } from '../site/src/petal.js';
import { generate } from '../site/src/exporters.js';
import { LEAVES, HORNS } from '../site/src/shapes/index.js';

const p = (more = {}) => ({ ...defaults(), ...more });
const allRings = shape => Object.fromEntries(Array.from({ length: 7 }, (_, r) => [`shapeRing${r}`, shape]));
const plans = q => petalPlan(q, layout(q));

test('every ring set to a shape is the same wall as that shape', () => {
  for (const [main, other] of [['agave', 'horn'], ['horn', 'agave'], ['lotus', 'quill']])
    for (const more of [{ rings: 2 }, { rings: 3, lean: 'in' }, { rings: 2, lean: 'sweep', variation: 1 }])
      assert.deepEqual(plans(p({ shape: main, ...more, ...allRings(other) })), plans(p({ shape: other, ...more })), `${main} → ${other} ${JSON.stringify(more)}`);
});

test('rings left the same keep the main shape; old links have no ring shapes', () => {
  const q = p({ rings: 3, shapeRing1: 'horn' });
  assert.deepEqual(plans(q).map(x => x.shape), layout(q).bases.map(b => (b.ring === 1 ? 'horn' : 'agave')));
  assert.equal(shapeAt(q, 0), 'agave');
  assert.equal(decodeHash('#v=1.0.27&rings=2').shapeRing1, 'same');
  assert.equal(decodeHash(encodeHash(q)).shapeRing1, 'horn');
  assert.equal(decodeHash('#v=1.0.28&shapeRing2=nonsense').shapeRing2, 'same');
});

test('pieces of different shapes are never one part, even when sized and tilted alike', () => {
  const q = p({ rings: 2, blendSize: 1, rimSize: 1, tiltCentre: 50, tiltRim: 50, ringCount: 1, extraReach: 0, shapeRing2: 'teardrop' });
  const all = plans(q), { types, of } = typesOf(all);
  for (const [i, plan] of all.entries()) assert.equal(all[types[of[i].type].first].shape, plan.shape, `petal ${plan.n}`);
  assert.ok(types.some(t => all[t.first].shape === 'teardrop') && types.some(t => all[t.first].shape === 'agave'));
});

test('leaves and full tiles mixed, either way round, build whole and are checked', async () => {
  const wasm = await loadKernel();
  for (const more of [{ shape: LEAVES[0], shapeRing0: 'lotus', shapeRing1: 'lotus' }, { shape: HORNS[0], shapeRing0: 'echeveria' }]) {
    const model = generate(wasm, p({ rings: 2, ...more }));
    assert.equal(model.error, null);
    for (const [i, piece] of model.pieces.entries()) {
      const c = checkSolid(piece.print);
      assert.equal(c.ok, true, `${JSON.stringify(more)} petal ${i + 1}`);
    }
    assert.ok(model.checks.printing.length >= model.plans.length);
  }
});
