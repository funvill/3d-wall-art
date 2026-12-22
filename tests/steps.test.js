import test from 'node:test';
import assert from 'node:assert/strict';
import { PARAM_DEFS, defaults } from '../site/src/params.js';
import { SHAPE_LIST, petalControls } from '../site/src/shapes/index.js';
import { SETTINGS, STEP_NAMES, settingsOf, shown, labelOf, describe, choicesOf, summaryOf, problemGroups, fixesFor } from '../site/src/steps.js';
import { createHistory } from '../site/src/history.js';

const p = (more = {}) => ({ ...defaults(), ...more });

test('every setting but the seed and the base size has a step', () => {
  const placed = new Set(SETTINGS.map(s => s.key));
  for (const { key } of PARAM_DEFS) if (!['seed', 'hexSize'].includes(key)) assert.ok(placed.has(key), `${key} has no step`);
  assert.equal(placed.size, SETTINGS.length, 'no setting is placed twice');
  for (const s of SETTINGS) assert.ok(s.step >= 1 && s.step <= STEP_NAMES.length, s.key);
});

test('the outline decides which size settings show', () => {
  const keys = params => settingsOf(1, params).filter(s => shown(s, params)).map(s => s.key);
  assert.deepEqual(keys(p({ outline: 'hex' })).filter(k => ['rings', 'diameter', 'panelWidth', 'panelHeight'].includes(k)), ['rings']);
  assert.deepEqual(keys(p({ outline: 'round' })).filter(k => ['rings', 'diameter', 'panelWidth', 'panelHeight'].includes(k)), ['diameter']);
  assert.deepEqual(keys(p({ outline: 'rectangle' })).filter(k => ['rings', 'diameter', 'panelWidth', 'panelHeight'].includes(k)), ['panelWidth', 'panelHeight']);
});

test('the Petals step shows what each shape uses, by its own names', () => {
  for (const { id } of SHAPE_LIST) {
    const params = p({ shape: id });
    const used = petalControls(id);
    const visible = settingsOf(2, params).filter(s => s.key !== 'shape' && !s.key.startsWith('shapeRing') && shown(s, params));
    assert.deepEqual(visible.map(s => s.key).sort(), used.map(c => c.key).sort(), id);
    for (const c of used) assert.equal(labelOf(visible.find(s => s.key === c.key), params), c.label.replace(/\s*\(.*\)$/, ''), `${id} ${c.key}`);
    for (const s of visible) assert.equal(s.more(params), used.find(c => c.key === s.key).advanced, `${id} ${s.key} under More`);
  }
});

test('leaf-only and lean settings show when they do something', () => {
  const show = (key, params) => shown(SETTINGS.find(s => s.key === key), params);
  assert.ok(show('ringCount', p({ shape: 'agave' })));
  assert.ok(!show('ringCount', p({ shape: 'horn' })));
  assert.ok(!show('extraReach', p({ shape: 'lotus' })));
  assert.ok(show('tiltCentre', p({ shape: 'horn', lean: 'out' })));
  assert.ok(!show('tiltCentre', p({ shape: 'horn', lean: 'in' })));
  assert.ok(show('tiltCentre', p({ shape: 'agave', lean: 'in' })), 'a leaf cannot lean in, so it leans out and uses its centre tilt');
});

test('Inward is off for shapes that cannot lean in, and says why', () => {
  const inward = params => choicesOf(SETTINGS.find(s => s.key === 'lean'), params).find(c => c.value === 'in');
  assert.equal(inward(p({ shape: 'horn' })).disabled, '');
  assert.match(inward(p({ shape: 'agave' })).disabled, /lean in/);
  assert.match(inward(p({ shape: 'shell' })).disabled, /lean in/);
});

test('Joined is off for single bases, and says why', () => {
  const joined = params => choicesOf(SETTINGS.find(s => s.key === 'printAs'), params).find(c => c.value === 'joined');
  assert.match(joined(p({ basePieces: 'single' })).disabled, /single/i);
  assert.equal(joined(p({ basePieces: 'rows' })).disabled, '');
});

test('empty middle stops at the rings of a hexagon', () => {
  const hollow = SETTINGS.find(s => s.key === 'hollow');
  assert.equal(hollow.max(p({ outline: 'hex', rings: 2 })), 2);
  assert.equal(hollow.max(p({ outline: 'round' })), 4);
});

test('tilt says the angle a petal really gets', () => {
  const tilt = SETTINGS.find(s => s.key === 'tiltRim');
  assert.match(describe(tilt, 40, p({ shape: 'agave' })), /^40°/);
  assert.match(describe(tilt, 40, p({ shape: 'horn' })), /^45°/, 'full tiles stand at least 45°');
});

test('values are described in words', () => {
  assert.equal(describe(SETTINGS.find(s => s.key === 'diameter'), 150, p()), '150 mm');
  assert.equal(describe(SETTINGS.find(s => s.key === 'hollow'), 0, p()), 'none');
  assert.equal(describe(SETTINGS.find(s => s.key === 'hollow'), 2, p()), '2 rings');
  assert.equal(describe(SETTINGS.find(s => s.key === 'variation'), 0, p()), 'all the same');
});

test('step summaries', () => {
  assert.equal(summaryOf(1, p({ outline: 'hex', rings: 2 })), 'hexagon, 2 rings');
  assert.equal(summaryOf(1, p({ outline: 'round', diameter: 320 })), 'round, 320 mm across');
  assert.equal(summaryOf(1, p({ outline: 'rectangle', panelWidth: 360, panelHeight: 260 })), 'rectangle, 360 × 260 mm');
  assert.equal(summaryOf(2, p({ shape: 'lotus' })), 'Lotus bud');
  assert.equal(summaryOf(3, p({ lean: 'out', tiltCentre: 48, tiltRim: 62 })), 'outward, 48° to 62°');
});

const checks = (more = {}) => ({
  clashes: { pairs: [], baseHits: [] }, insertion: { stuck: [], blocked: [] }, thin: [], printing: [], ...more,
});
const lay = { bases: [{ n: 1, ring: 0 }, { n: 2, ring: 1 }, { n: 3, ring: 1 }, { n: 4, ring: 2 }] };

test('a design with no problems has no groups', () => {
  assert.deepEqual(problemGroups(checks(), lay), []);
});

test('clashes point at Petals and Arrangement, with the rings they are in', () => {
  const [group] = problemGroups(checks({ clashes: { pairs: [{ a: 2, b: 3, kind: 'clash' }, { a: 3, b: 4, kind: 'near' }], baseHits: [] } }), lay);
  assert.deepEqual(group.steps, [2, 3]);
  assert.match(group.title, /3 petals/);
  assert.match(group.title, /rings 1 to 2/);
  assert.equal(group.lines.length, 2);
});

test('other problems point at the step that fixes them', () => {
  const steps = c => problemGroups(checks(c), lay).map(g => g.steps);
  assert.deepEqual(steps({ insertion: { stuck: [], blocked: [[1, 2]] } }), [[4]]);
  assert.deepEqual(steps({ thin: ['Petal thickness is 1.00 mm, under the 1.2 mm minimum'] }), [[2, 4]]);
  assert.deepEqual(steps({ clashes: { pairs: [], baseHits: [{ petal: 4, base: 1 }] } }), [[2, 3]]);
});

test('supports are a warning, not a problem', () => {
  const groups = problemGroups(checks({ printing: [{ name: 4, overhang: 1, steepest: 60, midAir: 0, fits: true, topples: false, thinnest: 3, minWall: 1.2 }] }), lay);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].kind, 'warn');
  assert.deepEqual(groups[0].steps, [2, 3]);
});

test('undo and redo walk back and forth through settings', () => {
  const h = createHistory();
  h.record({ a: 1 });
  h.record({ a: 2 });
  assert.ok(h.canUndo());
  assert.deepEqual(h.undo({ a: 3 }), { a: 2 });
  assert.deepEqual(h.undo({ a: 2 }), { a: 1 });
  assert.ok(!h.canUndo());
  assert.deepEqual(h.redo({ a: 1 }), { a: 2 });
  assert.deepEqual(h.redo({ a: 2 }), { a: 3 });
  assert.ok(!h.canRedo());
  h.undo({ a: 3 });
  h.record({ a: 2 }); // a new change after undo forgets what could be redone
  assert.ok(!h.canRedo());
});

test('history keeps a limited number of steps', () => {
  const h = createHistory(3);
  for (let i = 0; i < 10; i++) h.record({ i });
  let n = 0;
  while (h.canUndo()) { h.undo({}); n++; }
  assert.equal(n, 3);
});

const fixes = (id, more = {}, extra = {}) => fixesFor({ id, ...extra }, p(more));
const first = list => list[0]?.patch ?? {};

test('every problem kind offers something to try, and every suggestion changes the design', () => {
  const cases = [['clash'], ['base'], ['stuck', { twist: 40 }], ['blocked', { basePieces: 'clusters', printAs: 'joined' }],
    ['thin', { thickness: 1.2, minWall: 2 }], ['printing', { basePieces: 'rows' }, { big: true }], ['supports']];
  for (const [id, more, extra] of cases) {
    const list = fixes(id, more, extra), params = p(more);
    assert.ok(list.length, id);
    for (const f of list) {
      assert.ok(Object.entries(f.patch).some(([k, v]) => params[k] !== v), `${id}: ${f.text}`);
      assert.ok(f.step >= 1 && f.step <= 4);
      assert.ok(Object.keys(f.patch).every(k => k in params), f.text);
    }
  }
});

test('clashes: slimmer first, standing up offered, but never for petals that sweep', () => {
  assert.ok('widthRatio' in first(fixes('clash')));
  assert.ok(fixes('clash').some(f => 'tiltRim' in f.patch));
  assert.ok(!fixes('clash', { lean: 'sweep' }).some(f => 'tiltRim' in f.patch));
});

test('petals that cannot be pressed in: less spiral first when there is a spiral; never join them', () => {
  assert.deepEqual(first(fixes('stuck', { twist: 90 })), { twist: 45 });
  assert.ok(!fixes('stuck').some(f => 'printAs' in f.patch || 'basePieces' in f.patch));
});

test('supports: stand the petals up, and say nothing once they are as upright as they go', () => {
  assert.deepEqual(first(fixes('supports', { tiltCentre: 40, tiltRim: 50 })), { tiltCentre: 50, tiltRim: 60 });
  assert.deepEqual(fixes('supports', { tiltCentre: 75, tiltRim: 75 }), []);
});

test('parts that will not slide in, or are too big: smaller pieces, and joined petals go back to separate on single bases', () => {
  assert.deepEqual(first(fixes('blocked', { basePieces: 'rows', printAs: 'joined' })), { basePieces: 'single', printAs: 'parts' });
  assert.deepEqual(first(fixes('printing', { basePieces: 'clusters' }, { big: true })), { basePieces: 'rows' });
});

test('suggestions name the setting as the page does, with from and to', () => {
  const [f] = fixes('clash', { widthRatio: 0.6 });
  assert.match(f.text, /0\.6 → 0\.5/);
  assert.ok(!fixes('clash', { widthRatio: 0.2 }).some(x => 'widthRatio' in x.patch)); // already as slim as it goes
});

test('a shape per ring: one picker for each ring the wall has, and the settings of every shape on it', () => {
  const rings = params => settingsOf(2).filter(s => s.key.startsWith('shapeRing') && shown(s, params)).map(s => labelOf(s, params));
  assert.deepEqual(rings(p({ rings: 2 })), ['Centre', 'Ring 1', 'Ring 2']);
  assert.deepEqual(rings(p({ rings: 3, hollow: 1 })), ['Ring 1', 'Ring 2', 'Ring 3']);
  const show = (key, params) => shown(SETTINGS.find(s => s.key === key), params);
  const mixed = p({ shape: 'agave', rings: 2, shapeRing2: 'horn' });
  assert.ok(show('sway', mixed) && show('waist', mixed)); // a full tile's setting and a leaf's
  assert.ok(!show('sway', p({ shape: 'agave', rings: 2 })));
  assert.ok(!show('sway', p({ shape: 'agave', rings: 1, shapeRing2: 'horn' }))); // no ring 2 on this wall
  assert.equal(labelOf(SETTINGS.find(s => s.key === 'reach'), mixed), 'Reach'); // the main shape names it
  assert.equal(summaryOf(2, mixed), 'Agave leaf + 1 more');
  assert.equal(summaryOf(2, p({ shape: 'agave', rings: 2, shapeRing1: 'agave' })), 'Agave leaf');
});
