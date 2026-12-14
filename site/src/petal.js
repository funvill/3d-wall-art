// A petal piece: one or more petals growing straight out of a hex foot. The foot
// lies flat on the front of its base; a short hidden pin keys the two together.
import { FOOT_T, FOOT_GAP, PIN_IN_PETAL, ROOT_T } from './constants.js';
import { buildPetalBody } from './petalShape.js';
import { hexPrism, plateMarks } from './base.js';
import { pinCutter } from './pin.js';

const SOCKET_END_GAP = 0.3;
const BURY = 0.5;  // how deep petals reach into the foot
const CLEAR = 1;   // petals stay this far above the neighbours' feet

function petalOnFoot(wasm, params, m) {
  const A = params.hexSize, tilt = m.tilt * Math.PI / 180;
  const rootT = Math.min(ROOT_T, 0.16 * A, 0.2 * m.length);
  const sink = (rootT * Math.cos(tilt) + 4) / Math.sin(tilt); // far enough to end inside the foot
  const body = buildPetalBody(wasm, params.shape, {
    length: m.length, width: m.width, rootHalf: Math.min(0.3 * m.width, 0.3 * A), rootT, sink,
    tipSharpness: params.tipSharpness, ridgeCup: params.ridgeCup, tipCurl: params.tipCurl,
    thickness: params.thickness, minWall: params.minWall,
  });
  return body.translate([0, 0, -rootT / 2]).rotate([0, -m.tilt, 0]).translate([m.offset, 0, FOOT_T])
    .rotate([0, 0, m.yaw]).trimByPlane([0, 0, 1], FOOT_T - BURY);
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
    .subtract(pinCutter(wasm, -1, PIN_IN_PETAL + SOCKET_END_GAP, params.clearance))
    .subtract(wasm.Manifold.union(plateMarks(wasm, 0, plan.n)));
  return { print, world: print.translate([plan.x, plan.y, params.depth]) };
}
