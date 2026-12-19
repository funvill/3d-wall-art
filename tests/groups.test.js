import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { petalPlan } from '../site/src/pose.js';
import { petalGroups } from '../site/src/groups.js';

const setup = over => {
  const params = { ...defaults(), rings: 2, printAs: 'joined', basePieces: 'clusters', ...over }, lay = layout(params);
  return { params, lay, plans: petalPlan(params, lay) };
};
const boxesOf = (plans, reach) => plans.map(p => ({ min: [p.x - reach, p.y - reach, 0], max: [p.x + reach, p.y + reach, 70] }));

test('petal groups follow the base pieces, and only when joined', () => {
  const { params, lay, plans } = setup({});
  assert.deepEqual(petalGroups(params, lay, plans, boxesOf(plans, 30)).map(g => g.length), [7, 2, 2, 2, 2, 2, 2]);
  assert.equal(petalGroups({ ...params, printAs: 'parts' }, lay, plans, boxesOf(plans, 30)), null);
  assert.equal(petalGroups({ ...params, basePieces: 'single' }, lay, plans, boxesOf(plans, 30)), null);
});
test('a group too big for the bed is split into parts that fit and touch', () => {
  const { params, lay, plans } = setup({});
  const groups = petalGroups(params, lay, plans, boxesOf(plans, 70)); // petals reaching 70 mm round their base
  assert.deepEqual(groups.flat().sort((a, b) => a - b), plans.map((_, i) => i), 'every petal in one group');
  assert.ok(groups.length > 7, 'the middle cluster is split');
  const byN = new Map(lay.bases.map(b => [b.n, b]));
  for (const g of groups) {
    const xs = g.flatMap(i => [plans[i].x - 70, plans[i].x + 70]), ys = g.flatMap(i => [plans[i].y - 70, plans[i].y + 70]);
    const [w, h] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    assert.ok(g.length === 1 || (w <= 240 && h <= 200) || (h <= 240 && w <= 200), `group ${g} fits`);
    const ns = new Set(g.map(i => plans[i].n)), seen = new Set([plans[g[0]].n]), todo = [plans[g[0]].n];
    while (todo.length) for (const m of byN.get(todo.pop()).neighbours) if (ns.has(m) && !seen.has(m)) { seen.add(m); todo.push(m); }
    assert.equal(seen.size, g.length, `group ${g} touches`);
  }
});
