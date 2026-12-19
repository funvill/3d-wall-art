import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan, petalTypes, typeName } from '../site/src/pose.js';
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
  assert.deepEqual(plansFor({ variation: 1 }), plansFor({ variation: 1 }));
  assert.notEqual(plansFor({ variation: 1 })[2].members[0].yaw, plansFor({ variation: 1, seed: 2 })[2].members[0].yaw);
  assert.deepEqual(plansFor({}), plansFor({ seed: 2 })); // at 0, the default, the seed changes nothing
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
test('horns stand alone on every tile, the middle one upright', () => {
  for (const shape of ['horn', 'sprout', 'tentacle', 'crystal', 'lotus', 'shell', 'flame']) for (const lean of ['out', 'in', 'sweep']) {
    const plans = plansFor({ shape, lean, rings: 2 });
    assert.ok(plans.every(p => p.members.length === 1));
    if (lean !== 'sweep') assert.equal(plans[0].members[0].tilt, 88);
  }
});
test('lean: inward points to the middle, sweep splits the panel in two, leaves never lean in', () => {
  const off = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
  for (const p of plansFor({ shape: 'horn', lean: 'in', rings: 2 }).slice(1))
    assert.ok(off(p.members[0].yaw, Math.atan2(-p.y, -p.x) * 180 / Math.PI) < 9);
  const sweep = plansFor({ lean: 'sweep', rings: 2 });
  assert.ok(sweep[0].members.length < 6); // no flower in the middle
  for (const p of sweep) if (Math.abs(p.y) > 60) assert.ok(off(p.members[0].yaw, p.y > 0 ? 115 : 295) < 9);
  assert.deepEqual(plansFor({ lean: 'in' }), plansFor({}));
});

test('variation 0: petals repeat as types, one part turned by 60° steps', () => {
  const counts = [1, 2, 3, 4, 5].map(rings => petalTypes(plansFor({ rings, variation: 0 })).types.length);
  assert.deepEqual(counts, [2, 4, 7, 11, 16]);
  const plans = plansFor({ rings: 2, variation: 0 }), { types, of } = petalTypes(plans);
  assert.deepEqual(types.map(t => t.count), [1, 6, 6, 6]);
  for (const [i, { type, turn }] of of.entries()) {
    assert.ok(turn % 60 === 0, `turn ${turn}`);
    assert.ok(Math.abs(plans[i].members[0].yaw - plans[types[type].first].members[0].yaw - turn) < 1e-6);
  }
  assert.deepEqual(types.map(t => of[t.first].turn), [0, 0, 0, 0]); // a type's own part is not turned
});
test('variation 1 keeps every petal its own; 0 is the default since 1.0.10', () => {
  assert.equal(defaults().variation, 0);
  const plans = plansFor({ rings: 2, variation: 1 });
  assert.equal(petalTypes(plans).types.length, plans.length);
});
test('variation scales how much petals differ', () => {
  const spread = v => {
    const lengths = plansFor({ rings: 3, variation: v }).filter(p => p.ring === 2).map(p => p.members[0].length);
    return Math.max(...lengths) - Math.min(...lengths);
  };
  assert.ok(spread(0.5) < spread(1) && spread(0) < spread(0.5));
});
test('type names: letters seven segments can show', () => {
  assert.deepEqual([0, 1, 2, 14, 15, 16].map(typeName), ['A', 'b', 'C', 'y', 'AA', 'Ab']);
});
