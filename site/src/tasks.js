// The slow work of the page, cut into jobs that workers do side by side. Everything
// that goes in or comes out is plain data, so it can be sent between threads.
import { toTriangles } from './kernel.js';
import { layout } from './hexgrid.js';
import { petalPlan } from './pose.js';
import { buildPiece, buildType, turnedPiece, typesOf } from './petal.js';
import { buildLed } from './led.js';
import { pinsInPlace } from './pin.js';
import { buildCleat } from './cleat.js';
import { findClashes } from './checks.js';
import { buildFrame, buildFiles, orderOf, reportOn, zipFiles } from './exporters.js';
import { buildTestPack } from './testpack.js';
import { isHorn } from './shapes/index.js';
import { boxTree } from './rays.js';
import { lightArriving } from './glow.js';

/** A surface ready to draw: positions and normals side by side. */
function toView(solid) {
  const { vertProperties, triVerts } = solid.calculateNormals(40).getMesh();
  return { vertices: new Float32Array(vertProperties), indices: new Uint32Array(triVerts) };
}

/** Solids again, from the meshes other workers made. */
function piecesFrom(wasm, params, plans, meshes) {
  return plans.map((plan, i) => {
    const { positions, indices } = meshes[i];
    const print = new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: positions, triVerts: indices }));
    return { world: print.translate([plan.x, plan.y, params.depth]) };
  });
}

/** The parts of petal types this worker has built, for the settings it last built: { key, parts: Map }. */
let typeParts = { key: '', parts: new Map() };

let scene = null; // petals of the design on screen, for shadows: { pieces: { mesh, x, y, min, max }[], trees }

export const TASKS = {
  /** One petal piece: its mesh, the same ready to draw, and whether it will print. */
  piece(wasm, { params, index, step }) { // `step`: mm between the points of the drawn surface
    const plans = petalPlan(params, layout(params)), plan = plans[index], { types, of, typed } = typesOf(plans);
    if (!typed) {
      const { print } = buildPiece(wasm, params, plan);
      return { mesh: toTriangles(print), view: toView(print.refineToLength(step)), report: reportOn(params, plan.n, print, isHorn(plan.shape ?? params.shape)), turn: 0 };
    }
    // Copies of a type are one part turned, so a worker builds each type once and turns it.
    const key = JSON.stringify(params), { type, turn } = of[index];
    if (typeParts.key !== key) typeParts = { key, parts: new Map() };
    if (!typeParts.parts.has(type)) typeParts.parts.set(type, buildType(wasm, params, plans, types, type));
    const { print } = turnedPiece(params, plan, typeParts.parts.get(type), turn);
    return { mesh: toTriangles(print), view: toView(print.refineToLength(step)), report: reportOn(params, plan.n, print, isHorn(plan.shape ?? params.shape)), turn };
  },
  frame(wasm, { params }) {
    const { base, cleat, printing, parts, shapes } = buildFrame(wasm, params, layout(params)), { body, lens } = buildLed(wasm);
    const keys = [...shapes.keys()]; // bases printed in pieces: each shape drawn once, then placed
    const strips = list => list.map(s => {
      const { min, max } = s.boundingBox();
      return { view: toView(s), middle: (min[0] + max[0]) / 2 };
    });
    return {
      base: toView(base), pins: toView(pinsInPlace(wasm)),
      baseShapes: keys.map(k => toView(shapes.get(k))),
      baseParts: keys.length ? parts.map(p => ({ shape: keys.indexOf(p.shape), x: p.middle[0], y: p.middle[1] })) : null, led: { body: toView(body), lens: toView(lens) },
      panel: strips(cleat.panel), wall: strips(cleat.wall), printing,
    };
  },
  clashes(wasm, { params, meshes }) {
    const lay = layout(params), plans = petalPlan(params, lay);
    return findClashes(wasm, params, lay, plans, piecesFrom(wasm, params, plans, meshes));
  },
  insertion(wasm, { params, meshes }) {
    const lay = layout(params), plans = petalPlan(params, lay);
    return orderOf(wasm, params, lay, plans, piecesFrom(wasm, params, plans, meshes));
  },
  files(wasm, { params, meshes, checks }) {
    const lay = layout(params);
    return [...buildFiles(wasm, {
      error: null, params, lay, plans: petalPlan(params, lay), pieces: meshes.map(mesh => ({ mesh })),
      cleat: buildCleat(wasm, params, lay), checks,
    })];
  },
  zip: (wasm, { files }) => zipFiles(new Map(files)),
  testpack: (wasm, { params }) => zipFiles(buildTestPack(wasm, params)),

  /** Every worker gets a copy of the petals before it is asked for shadows. */
  scene(wasm, { pieces }) {
    scene = { pieces, trees: [] };
  },
  /** Light of up to 8 LEDs on one piece, as two sets of four shares per corner, 0 to 255. */
  shade(wasm, { index, vertices, leds, range, floor, soak }) {
    const me = scene.pieces[index], count = vertices.length / 6;
    const lo = [...me.min], hi = [...me.max];
    for (const led of leds) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], led[k]); hi[k] = Math.max(hi[k], led[k]); }
    // Only petals that reach into the space between this one and its LEDs can be in the way.
    const blockers = scene.pieces.flatMap((p, i) => {
      const at = [p.x - me.x, p.y - me.y];
      if (!at.every((d, k) => p.min[k] + d < hi[k] && p.max[k] + d > lo[k])) return [];
      return [{ tree: scene.trees[i] ??= boxTree(p.mesh), x: at[0], y: at[1] }];
    });
    const found = lightArriving({ points: vertices, stride: 6, count, leds, range, floor, blockers, soak });
    const a = new Uint8Array(4 * count), b = new Uint8Array(4 * count), slots = leds.length;
    for (let v = 0; v < count; v++)
      for (let k = 0; k < slots; k++) (k < 4 ? a : b)[4 * v + k % 4] = Math.round(255 * found[slots * v + k]);
    return { a, b };
  },
};
