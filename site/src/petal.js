// Petal pieces: one posed petal, or a cluster of petals on a shared hub.
import { PIN_IN_PETAL, RECESS } from './constants.js';
import { buildPetalBody } from './petalShape.js';
import { underlinedDigits } from './digits.js';
import { pinCutter } from './pin.js';

const OVER = 1;
const SOCKET_END_GAP = 0.3;
const HUB_D = 20, HUB_Z0 = 1.5, HUB_Z1 = 12;   // cluster hub, heights above the plate
const MEMBER_Z = 7, MEMBER_ROOT_MID = 3.5;

const body = (wasm, params, m) => buildPetalBody(wasm, params.shape, {
  length: m.length, width: m.width, rootLen: m.rootLen,
  tipSharpness: params.tipSharpness, ridgeCup: params.ridgeCup, tipCurl: params.tipCurl,
  thickness: params.thickness, minWall: params.minWall,
});

const socket = (wasm, params, lift) =>
  pinCutter(wasm, -OVER - lift, PIN_IN_PETAL + SOCKET_END_GAP, params.clearance);

const onBed = solid => solid.translate([0, 0, -solid.boundingBox().min[2]]);

function single(wasm, params, plan) {
  const [m] = plan.members;
  // The upright pin, seen from the flat-lying petal.
  const cutter = socket(wasm, params, plan.lift).rotate([0, 0, -m.yaw]).rotate([0, m.tilt, 0]).translate([m.xs, 0, 0]);
  const rootEnd = 0.02 * m.length;
  const socketStart = m.xs - 4.15 / Math.cos(m.tilt * Math.PI / 180);
  const number = underlinedDigits(wasm, String(plan.n), 4, true).rotate(-90)
    .extrude(RECESS + OVER).translate([(rootEnd + socketStart) / 2, 0, -OVER]);
  const flat = body(wasm, params, m).subtract(cutter).subtract(number);
  const world = flat.translate([-m.xs, 0, 0]).rotate([0, -m.tilt, m.yaw])
    .translate([plan.x, plan.y, params.depth + plan.lift]);
  return { world, print: onBed(flat) };
}

function cluster(wasm, params, plan) {
  const { Manifold } = wasm;
  const petals = plan.members.map(m => body(wasm, params, m)
    .translate([-m.xs, 0, -MEMBER_ROOT_MID]).rotate([0, -m.tilt, m.yaw]).translate([0, 0, MEMBER_Z]));
  const hub = Manifold.cylinder(HUB_Z1 - HUB_Z0, HUB_D / 2, HUB_D / 2, 64).translate([0, 0, HUB_Z0]);
  const number = underlinedDigits(wasm, String(plan.n), 3, true)
    .extrude(RECESS + OVER).translate([0, -7, HUB_Z0 - OVER]);
  const piece = Manifold.union([hub, ...petals])
    .subtract(socket(wasm, params, plan.lift).translate([0, 0, plan.lift])).subtract(number);
  return { world: piece.translate([plan.x, plan.y, params.depth]), print: onBed(piece) };
}

export const buildPiece = (wasm, params, plan) =>
  (plan.cluster ? cluster : single)(wasm, params, plan);
