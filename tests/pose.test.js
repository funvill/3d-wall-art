import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
const plansFor = over => { const p = { ...defaults(), ...over }; return petalPlan(p, layout(p)); };

test('default plan: a cluster and six single petals', () => {
  const plans = plansFor({});
  assert.deepEqual(plans.map(p => p.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(plans.map(p => p.members.length), [6, 1, 1, 1, 1, 1, 1]);
});
test('rim petal 3 pose stays near the sliders', () => {
  const [m] = plansFor({ reach: 1.6, tiltRim: 45, twist: 25 })[2].members;
  assert.ok(m.length >= 73.6 && m.length <= 86.4);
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
});
test('the centre tile has one petal over each edge, whatever the twist', () => {
  for (const over of [{}, { seed: 9, twist: 45, rings: 3 }]) {
    const { members } = plansFor(over)[0];
    assert.deepEqual(members.map(m => m.yaw), [0, 60, 120, 180, 240, 300]);
    assert.ok(members.every(m => m.front));
  }
});
test('a single base still gets a plan', () => {
  const plans = plansFor({ outline: 'round', diameter: 80, hexSize: 100 });
  assert.equal(plans.length, 1);
  assert.ok(plans[0].members.every(m => [m.length, m.width, m.tilt, m.yaw].every(Number.isFinite)));
});
