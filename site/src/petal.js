// A petal piece: one or more petals growing straight out of a hex foot. The foot
// lies flat on the front of its base, held by two short hidden pins, and has a hole
// in the middle for the LED. Petals grow around that hole, never over it.
import { FOOT_T, FOOT_GAP, LED_CLEAR, LED_LENS_D, LED_WELL_D, PIN_IN_PETAL, ROOT_T } from './constants.js';
import { buildPetalBody, petalMesh } from './petalShape.js';
import { hexPrism, plateMarks } from './base.js';
import { ledRoom } from './led.js';
import { pinCutters } from './pin.js';

const SOCKET_END_GAP = 0.3;
const BURY = 0.5;  // how deep petals reach into the foot
const CLEAR = 1;   // petals stay this far above the neighbours' feet

/** Sizes of one petal body, before it is tilted into place. */
function bodyOf(params, m) {
  const A = params.hexSize, tilt = m.tilt * Math.PI / 180;
  const rootT = Math.min(ROOT_T, 0.16 * A, 0.2 * m.length);
  return {
    length: m.length, width: m.width, rootHalf: Math.min(0.3 * m.width, (m.front ? 0.3 : 0.22) * A), rootT,
    sink: (rootT * Math.cos(tilt) + 4) / Math.sin(tilt), // far enough to end inside the foot
    tipSharpness: params.tipSharpness, ridgeCup: params.ridgeCup, tipCurl: params.tipCurl,
    thickness: params.thickness, minWall: params.minWall,
  };
}

/** How far from the middle of the foot, along its yaw, a petal grows: past the LED, or behind it and leaning over. */
function offsetOf(m, rootT) {
  const t = m.tilt * Math.PI / 180, half = rootT / 2 / Math.sin(t), edge = LED_WELL_D / 2 + 0.75;
  if (m.front) return edge + half;
  const lens = LED_LENS_D / 2 + LED_CLEAR;
  return -Math.max(edge, (lens + Math.cos(t)) / Math.sin(t)) - half;
}

function petalOnFoot(wasm, params, m) {
  const o = bodyOf(params, m);
  const petal = buildPetalBody(wasm, params.shape, o)
    .translate([0, 0, -o.rootT / 2]).rotate([0, -m.tilt, 0]).translate([offsetOf(m, o.rootT), 0, FOOT_T])
    .rotate([0, 0, m.yaw]).trimByPlane([0, 0, 1], FOOT_T - BURY);
  if (m.front) return petal;
  // A root behind the LED stands near the edge. Cut its back flush with the foot: if it
  // hung over the next foot, neither petal could be pushed in after the other.
  const reach = 4 * params.hexSize, across = params.hexSize - 2 * FOOT_GAP;
  const behind = wasm.Manifold.cube([reach, 2 * reach, reach]).translate([-reach, -reach, 0]).rotate([0, 0, m.yaw]);
  return petal.subtract(behind.subtract(hexPrism(wasm, across, -1, reach + 1)));
}

/** Petal surfaces in print position without any solid modelling: quick to draw, not fit to print. */
export function draftPetals(params, plan) {
  return plan.members.map(m => {
    const o = bodyOf(params, m), { positions: v, indices } = petalMesh(params.shape, o);
    const offset = offsetOf(m, o.rootT);
    const [st, ct, sy, cy] = [m.tilt, m.yaw].flatMap(deg => [Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180)]);
    for (let i = 0; i < v.length; i += 3) {
      const [x, y, z] = [v[i], v[i + 1], v[i + 2] - o.rootT / 2];
      const out = x * ct - z * st + offset;
      v[i] = out * cy - y * sy; v[i + 1] = out * sy + y * cy; v[i + 2] = x * st + z * ct + FOOT_T;
    }
    return { positions: v, indices };
  });
}

/** Everything level with the feet but outside this one, where shallow petals would hit the neighbours. */
function neighbourSpace(wasm, across) {
  const reach = 20 * across;
  return wasm.Manifold.cube([reach, reach, FOOT_T + CLEAR], true).translate([0, 0, (FOOT_T + CLEAR) / 2])
    .subtract(hexPrism(wasm, across, -1, FOOT_T + CLEAR + 1));
}

/** print: standing on its foot, ready for the bed. world: in place on its base. */
export function buildPiece(wasm, params, plan) {
  const across = params.hexSize - 2 * FOOT_GAP;
  const petals = wasm.Manifold.union(plan.members.map(m => petalOnFoot(wasm, params, m)));
  const print = petals.subtract(neighbourSpace(wasm, across)).add(hexPrism(wasm, across, 0, FOOT_T))
    .subtract(wasm.Manifold.union([
      ledRoom(wasm, FOOT_T), ...pinCutters(wasm, -1, PIN_IN_PETAL + SOCKET_END_GAP, params.clearance), ...plateMarks(wasm, 0, plan.n),
    ]));
  return { print, world: print.translate([plan.x, plan.y, params.depth]) };
}
