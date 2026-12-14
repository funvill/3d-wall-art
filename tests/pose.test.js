import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
const plansFor = over => { const p = { ...defaults(), ...over }; return petalPlan(p, layout(p)); };

test('default plan: a bud and six single petals', () => {
  const plans = plansFor({});
  assert.deepEqual(plans.map(p => p.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(plans[0].cluster, true); assert.equal(plans[0].members.length, 6); assert.equal(plans[0].lift, 2);
  for (const p of plans.slice(1)) { assert.equal(p.cluster, false); assert.equal(p.members.length, 1); }
});
test('rim petal 3 pose', () => {
  const p = plansFor({})[2], m = p.members[0];
  assert.ok(m.length >= 58.88 && m.length <= 69.12);
  assert.ok(m.tilt >= 16 && m.tilt <= 24);
  assert.ok(m.yaw >= 17 && m.yaw <= 33);
  assert.ok(p.lift % 2 === 0 && p.lift >= 4);
  assert.ok(m.rootLen <= 0.6 * m.length);
});
test('seed decides the variation', () => {
  assert.deepEqual(plansFor({}), plansFor({}));
  assert.notEqual(plansFor({})[2].members[0].yaw, plansFor({ seed: 2 })[2].members[0].yaw);
});
test('petals per base taper', () => {
  const lay = layout({ ...defaults(), rings: 3 });
  const plans = plansFor({ rings: 3 });
  lay.bases.forEach((b, i) => assert.equal(plans[i].members.length, [6, 2, 1, 1][b.ring]));
  assert.equal(plansFor({ budCount: 1 })[0].cluster, false);
});
test('a single base still gets a plan', () => {
  const plans = plansFor({ outline: 'round', diameter: 80, hexSize: 100 });
  assert.equal(plans.length, 1);
  assert.ok(plans[0].members.every(m => Object.values(m).every(Number.isFinite)));
});
