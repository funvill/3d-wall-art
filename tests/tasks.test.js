// The page builds a design with the jobs of tasks.js; they must agree with doing it in one go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKernel } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { generate, buildFiles } from '../site/src/exporters.js';
import { TASKS } from '../site/src/tasks.js';

const designs = [
  [{}, false],
  [{ rings: 2, reach: 2.5, widthRatio: 0.8, twist: 90 }, true], // petals hit each other
  [{ rings: 2, tiltRim: 35 }, false],
];
for (const [over, clashing] of designs)
  test(`jobs give the same design: ${JSON.stringify(over)}`, async () => {
    const params = { ...defaults(), ...over }, whole = generate(await createKernel(), params);
    const maker = await createKernel(), checker = await createKernel(); // as if in two workers
    const pieces = whole.plans.map((_, index) => structuredClone(TASKS.piece(maker, { params, index, step: 5 })));
    const meshes = pieces.map(p => p.mesh);
    meshes.forEach(({ positions, indices }, i) => {
      const solid = new checker.Manifold(new checker.Mesh({ numProp: 3, vertProperties: positions, triVerts: indices }));
      const volume = whole.pieces[i].print.volume();
      assert.ok(volume > 1000 && Math.abs(solid.volume() - volume) < 1, `petal ${i + 1}: ${solid.volume()} vs ${volume}`);
    });
    const clashes = TASKS.clashes(checker, { params, meshes }), insertion = TASKS.insertion(checker, { params, meshes });
    assert.equal(clashes.pairs.some(q => q.kind === 'clash'), clashing);
    assert.deepEqual(clashes, whole.checks.clashes);
    assert.deepEqual(insertion, whole.checks.insertion);
    const printing = [...pieces.map(p => p.report), ...TASKS.frame(maker, { params }).printing];
    assert.deepEqual(printing.map(r => [r.name, r.thinnest, r.midAir, r.topples, r.fits]),
      whole.checks.printing.map(r => [r.name, r.thinnest, r.midAir, r.topples, r.fits]));
    const files = new Map(TASKS.files(checker, { params, meshes, checks: whole.checks }));
    assert.deepEqual(files, buildFiles(await createKernel(), whole));
  });
