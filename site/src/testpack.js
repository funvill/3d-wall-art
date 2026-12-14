// A small set of parts to print first: joints, petals, pin fit and text.
import { PLATE, RECESS } from './constants.js';
import { layout } from './hexgrid.js';
import { buildBase, baseToPrint } from './base.js';
import { petalPlan } from './pose.js';
import { buildPiece } from './petal.js';
import { buildPin, pinCutter } from './pin.js';
import { digitsSection } from './digits.js';
import { SHAPES } from './petalShape.js';
import { solidToStl, two } from './exporters.js';

const OVER = 1;
const LADDER = [0.05, 0.10, 0.15, 0.20, 0.25];
const LED_HOLES = [11, 11.4, 11.8, 12.2];

const recessedText = (wasm, text, height, x, y, top) =>
  digitsSection(wasm, text, height).extrude(RECESS + OVER).translate([x, y, top - RECESS]);

export function buildLadder(wasm) {
  const { Manifold } = wasm;
  const cuts = LADDER.flatMap((grow, i) => {
    const x = 16 * (i - 2);
    return [pinCutter(wasm, -OVER, 8 + OVER, grow).translate([x, 0, 0]), recessedText(wasm, String(i + 1), 4, x - 8, 0, 8)];
  });
  return Manifold.cube([84, 16, 8], true).translate([0, 0, 4]).subtract(Manifold.union(cuts));
}

/** A strip of the base's front plate, with LED holes of four sizes. */
export function buildLedGauge(wasm) {
  const { Manifold } = wasm;
  const cuts = LED_HOLES.flatMap((d, i) => {
    const x = 20 * (i - 1.5);
    return [Manifold.cylinder(PLATE + 2 * OVER, d / 2, d / 2, 96).translate([x, 3, -OVER]),
      recessedText(wasm, String(i + 1), 5, x, -8, PLATE)];
  });
  return Manifold.cube([84, 24, PLATE], true).translate([0, 0, PLATE / 2]).subtract(Manifold.union(cuts));
}

export function buildTextSample(wasm) {
  const { Manifold } = wasm;
  const rows = [[4, 9], [5, 2.5], [6, -6]].map(([h, y]) => recessedText(wasm, '0123456789', h, 0, y, 2));
  return Manifold.cube([60, 24, 2], true).translate([0, 0, 1]).subtract(Manifold.union(rows));
}

export function buildTestPack(wasm, params) {
  const p = { ...params, outline: 'hex', rings: 1, numbers: true };
  const lay = layout(p), files = new Map(), notes = [];
  const add = (name, solid, note) => { files.set(name, solidToStl(solid)); notes.push(`${name}: ${note}`); };

  for (const b of lay.bases.slice(0, 3))
    add(`tp_base_${two(b.n)}.stl`, baseToPrint(buildBase(wasm, p, b), p.depth),
      'bolt bases 1, 2 and 3 together at a corner; checks cones, nut traps, key access and labels. Then snap an LED into each and run its cable through the wall gaps');
  for (const shape of SHAPES) {
    const q = { ...p, shape }, plan = petalPlan(q, lay)[2];
    add(`tp_petal_${shape}.stl`, buildPiece(wasm, q, plan).print, `${shape} petal; its hex foot fits any base. Checks tip, strength and look`);
  }
  add('tp_petal_centre.stl', buildPiece(wasm, p, petalPlan(p, lay)[0]).print, 'the centre tile: six petals round the LED');
  add('tp_pin.stl', buildPin(wasm), 'print two per petal; hidden between foot and base. Checks fit');
  add('tp_ladder.stl', buildLadder(wasm),
    `pin sockets 1 to 5 with clearance ${LADDER.map(c => c.toFixed(2)).join(', ')} mm; use the best fit as Fit clearance`);
  add('tp_led_gauge.stl', buildLedGauge(wasm),
    `LED holes 1 to 4, ${LED_HOLES.map(d => d.toFixed(1)).join(', ')} mm wide; push the LED in from either side and use the best grip as LED hole`);
  add('tp_text.stl', buildTextSample(wasm), 'digits 4, 5 and 6 mm tall; face labels use 6 mm, cut a little deeper than here');
  files.set('tp_readme.txt', `TEST PACK\nPrint these before the full piece.\n\n${notes.join('\n')}\n`);
  return files;
}
