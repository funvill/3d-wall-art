import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
const plansFor = over => { const p = { ...defaults(), ...over }; return petalPlan(p, layout(p)); };

test('default plan: a bud and six single petals', () => {
  const plans = plansFor({});
  assert.deepEqual(plans.map(p => p.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(plans.map(p => p.members.length), [6, 1, 1, 1, 1, 1, 1]);
});
test('rim petal 3 pose stays near the sliders', () => {
  const [m] = plansFor({ reach: 1.6, tiltRim: 45, twist: 25 })[2].members;
  assert.ok(m.length >= 58.88 && m.length <= 69.12);
  assert.ok(m.tilt >= 41 && m.tilt <= 49);
  assert.ok(m.yaw >= 17 && m.yaw <= 33);
});
test('seed decides the variation', () => {
  assert.deepEqual(plansFor({}), plansFor({}));
  assert.notEqual(plansFor({})[2].members[0].yaw, plansFor({ seed: 2 })[2].members[0].yaw);
});
test('petals per base taper', () => {
  const lay = layout({ ...defaults(), rings: 3 });
  const plans = plansFor({ rings: 3 });
  lay.bases.forEach((b, i) => assert.equal(plans[i].members.length, [6, 2, 1, 1][b.ring]));
  assert.equal(plansFor({ budCount: 1 })[0].members.length, 1);
});
test('a single base still gets a plan', () => {
  const plans = plansFor({ outline: 'round', diameter: 80, hexSize: 100 });
  assert.equal(plans.length, 1);
  assert.ok(plans[0].members.every(m => Object.values(m).every(Number.isFinite)));
});
