// Builds every part of whole designs and checks that each one is a valid solid.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKernel, checkSolid } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { SHAPES } from '../site/src/petalShape.js';
import { buildBase } from '../site/src/base.js';
import { buildCleat } from '../site/src/cleat.js';
import { generate, buildFiles } from '../site/src/exporters.js';

const designs = [
  {}, ...SHAPES.map(shape => ({ shape, rings: 2 })),
  { rings: 2, ringCount: 3, extraReach: 2 }, { ledHole: 13 }, { depth: 20 }, { depth: 40 },
  { outline: 'round', diameter: 200 }, { outline: 'rectangle', panelWidth: 220, panelHeight: 180, lean: 'sweep', shape: 'sprout' }, { hexSize: 100 },
  { clearance: 0 }, { clearance: 0.4 },
  { tiltCentre: 75, tiltRim: 75 }, { tiltCentre: 35, tiltRim: 35 },
  { numbers: false },
  { rings: 5 }, // the largest hexagon: 91 bases
];

for (const over of designs)
  test(`every part is valid: ${JSON.stringify(over)}`, { timeout: 120000 }, async () => {
    const wasm = await createKernel(), p = { ...defaults(), ...over }, model = generate(wasm, p);
    const solids = [
      ...model.lay.bases.map(b => [`base ${b.n}`, buildBase(wasm, p, b)]),
      ...model.pieces.map((x, i) => [`petal ${i + 1}`, x.print]),
      ['pin', model.pin],
      ...Object.entries(buildCleat(wasm, p, model.lay)).filter(([, v]) => Array.isArray(v))
        .flatMap(([k, v]) => v.map((s, i) => [`cleat ${k} ${i + 1}`, s])),
    ];
    for (const [name, s] of solids) {
      const c = checkSolid(s);
      assert.ok(c.ok, `${name}: ${c.status}, volume ${c.volume}`);
      assert.equal(s.decompose().length, 1, `${name} is in more than one piece`);
    }
    const files = buildFiles(wasm, model);
    for (const [name, data] of files) if (name.endsWith('.stl')) assert.ok(checkStl(data), `${name} is not watertight`);
  });

/** Every edge of the written file is shared by exactly two triangles, once each way. */
function checkStl(bytes) {
  const view = new DataView(bytes.buffer), edges = new Map();
  const corner = o => `${view.getFloat32(o, true)},${view.getFloat32(o + 4, true)},${view.getFloat32(o + 8, true)}`;
  for (let i = 0; i < view.getUint32(80, true); i++) {
    const v = [12, 24, 36].map(o => corner(84 + 50 * i + o));
    for (let k = 0; k < 3; k++) {
      const key = `${v[k]}|${v[(k + 1) % 3]}`, back = `${v[(k + 1) % 3]}|${v[k]}`;
      if (edges.get(back)) edges.set(back, edges.get(back) - 1);
      else edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return [...edges.values()].every(n => n === 0);
}
