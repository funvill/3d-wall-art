// A petal piece: one or more petals growing straight out of a hex foot. The foot
// lies flat on the front of its base, held by three short hidden pins, and has a hole
// in the middle for the LED. Petals grow around that hole, never over it.
import { FOOT_T, FOOT_GAP, LED_CLEAR, LED_LENS_D, LED_WELL_D, PIN_IN_PETAL, ROOT_T } from './constants.js';
import { buildPetalBody, petalMesh } from './petalShape.js';
import { buildHorn, hornMesh, isHorn } from './hornShape.js';
import { hexPrism, plateMarks } from './base.js';
import { ledRoom, ledRoomPointed } from './led.js';
import { pinCutters } from './pin.js';
import { petalTypes, typeName } from './pose.js';

const SOCKET_END_GAP = 0.3;
const BURY = 0.5;  // how deep petals reach into the foot
const CLEAR = 1;   // petals stay this far above the neighbours' feet

/** The settings for a plan's piece: its ring may have a shape of its own (see shapeAt in pose.js). */
export const shaped = (params, plan) => (plan.shape && plan.shape !== params.shape ? { ...params, shape: plan.shape } : params);

/** Sizes of one petal body, before it is tilted into place. */
function bodyOf(params, m) {
  const A = params.hexSize, tilt = m.tilt * Math.PI / 180;
  const rootT = Math.min(ROOT_T, 0.16 * A, 0.2 * m.length);
  return {
    length: m.length, width: m.width, rootHalf: Math.min(0.3 * m.width, (m.front ? 0.3 : 0.22) * A), rootT,
    sink: (rootT * Math.cos(tilt) + 4) / Math.sin(tilt), // far enough to end inside the foot
    tipSharpness: params.tipSharpness, ridgeCup: params.ridgeCup, tipCurl: params.tipCurl,
    thickness: params.thickness, minWall: params.minWall,
    sideBend: params.sideBend, ruffle: params.ruffle, ruffleWaves: params.ruffleWaves,
    widest: params.widest, waist: params.waist, arch: params.arch, twist: params.bladeTwist,
  };
}

/** Sizes of a horn, which stands in the middle of its foot. */
const hornOf = (params, m) => ({
  ...params, across: params.hexSize - 2 * FOOT_GAP, z0: FOOT_T, length: m.length, width: m.width, tilt: m.tilt, yaw: m.yaw,
});

/** How far from the middle of the foot, along its yaw, a petal grows: past the LED, or behind it and leaning over. */
function offsetOf(m, rootT) {
  const t = m.tilt * Math.PI / 180, half = rootT / 2 / Math.sin(t), edge = LED_WELL_D / 2 + 0.75;
  if (m.front) return edge + half;
  const lens = LED_LENS_D / 2 + LED_CLEAR;
  return -Math.max(edge, (lens + Math.cos(t)) / Math.sin(t)) - half;
}

function petalOnFoot(wasm, params, m) {
  const o = bodyOf(params, m);
  return buildPetalBody(wasm, params.shape, o)
    .translate([0, 0, -o.rootT / 2]).rotate([0, -m.tilt, 0]).translate([offsetOf(m, o.rootT), 0, FOOT_T])
    .rotate([0, 0, m.yaw]);
}

/**
 * A root behind the LED stands near the edge. Its back is cut flush with the foot: if it
 * hung over the next foot, neither petal could be pushed in after the other.
 */
function overhangBehind(wasm, { hexSize }, { yaw }) {
  const reach = 4 * hexSize;
  return wasm.Manifold.cube([reach, 2 * reach, reach]).translate([-reach, -reach, FOOT_T])
    .rotate([0, 0, yaw]).subtract(hexPrism(wasm, hexSize - 2 * FOOT_GAP, 0, reach + FOOT_T + 1));
}

/** Petal surfaces in print position without any solid modelling: quick to draw, not fit to print. */
export function draftPetals(settings, plan) {
  const params = shaped(settings, plan);
  if (isHorn(params.shape)) return plan.members.map(m => hornMesh(params.shape, hornOf(params, m)));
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

const kept = new WeakMap(); // kernel -> solids every petal of a design has in common

function shared(wasm, { hexSize, clearance }) {
  const key = `${hexSize} ${clearance}`;
  if (kept.get(wasm)?.key === key) return kept.get(wasm);
  const { Manifold } = wasm, across = hexSize - 2 * FOOT_GAP, reach = 20 * across, top = FOOT_T + CLEAR, room = ledRoom(wasm, FOOT_T);
  const solids = {
    key,
    // Deep inside the foot; level with the feet but outside this one, where shallow petals
    // would hit the neighbours; and the room of the LED.
    keepOut: Manifold.cube([reach, reach, reach + top], true).translate([0, 0, (top - reach) / 2])
      .subtract(hexPrism(wasm, across, FOOT_T - BURY, top + 1)).add(room),
    foot: hexPrism(wasm, across, 0, FOOT_T)
      .subtract(Manifold.union([room, ...pinCutters(wasm, -1, PIN_IN_PETAL + SOCKET_END_GAP, clearance, 0)])),
  };
  for (const solid of [solids.keepOut, solids.foot]) solid.numTri(); // work them out now, once
  kept.set(wasm, solids);
  return solids;
}

/** print: standing on its foot, ready for the bed. world: in place on its base. */
/** Where the funnel from the LED's hole starts to open, above the back of the foot (mm), and how fast it opens. */
const FUNNEL_FROM = 1, FUNNEL_SPREAD = 1.5; // mm wider per mm up: a floor that faces up, so it prints without supports

/**
 * A cone from the LED's hole up into the hollow of a full-tile shape, so the light spreads into the whole
 * chamber instead of shining up a straight tube. It stays inside the hollow's footprint, clear of the pins.
 */
function ledFunnel(wasm, hollow) {
  const { Manifold, CrossSection } = wasm, well = LED_WELL_D / 2, rise = FOOT_T - FUNNEL_FROM;
  const footprint = hollow.slice(FOOT_T + 0.05).add(CrossSection.circle(well, 96));
  return Manifold.cylinder(rise + 0.05, well, well + FUNNEL_SPREAD * (rise + 0.05), 96).translate([0, 0, FUNNEL_FROM])
    .intersect(footprint.extrude(rise + 0.1).translate([0, 0, FUNNEL_FROM - 0.05]));
}

/** How much wider the LED's hole through a foot gets per mm up: 45°, a floor that faces up, so it prints without supports. */
const FOOT_FUNNEL_SPREAD = 1;

/**
 * The LED's hole through a leaf petal's foot, as a cone: LED_WELL_D at the back, wider at the top, so more light
 * gets out sideways. Under the root of a petal the foot stays as it was, so no petal sits over air.
 */
function footFunnel(wasm, petals) {
  const { Manifold } = wasm, well = LED_WELL_D / 2, rise = FOOT_T + 0.02;
  const roots = petals.trimByPlane([0, 0, -1], -(FOOT_T + 0.01)).project().extrude(FOOT_T + 2).translate([0, 0, -1]);
  return Manifold.cylinder(rise, well, well + FOOT_FUNNEL_SPREAD * rise, 96).translate([0, 0, -0.01]).subtract(roots);
}

/**
 * One petal piece. `mark`: what is cut under its foot, its number and an up triangle unless told otherwise; nothing
 * when Marks under petal feet is off (the default since 1.0.14: the letters often failed to print).
 */
export function buildPiece(wasm, settings, plan, mark = { label: plan.n, up: true }) {
  const params = shaped(settings, plan);
  const { keepOut, foot } = shared(wasm, params);
  const marked = (...more) => {
    const cuts = [...(params.footMarks ? plateMarks(wasm, 0, mark.label, mark.up) : []), ...more];
    return cuts.length ? foot.subtract(wasm.Manifold.union(cuts)) : foot;
  };
  const inPlace = print => ({ print, world: print.translate([plan.x, plan.y, params.depth]) });
  if (isHorn(params.shape)) {
    const { Manifold } = wasm, { body, hollow } = buildHorn(wasm, params.shape, hornOf(params, plan.members[0]));
    const air = Manifold.union([hollow, ledRoomPointed(wasm, FOOT_T), ledFunnel(wasm, hollow)]);
    return inPlace(body.add(marked()).subtract(air));
  }
  const petals = wasm.Manifold.union(plan.members.map(m => petalOnFoot(wasm, params, m)));
  const [main] = plan.members; // only the main petal of a piece can stand behind the LED, and then it is alone there
  const cut = main.front ? keepOut : keepOut.add(overhangBehind(wasm, params, main));
  const kept = petals.subtract(cut);
  return inPlace(kept.add(marked(footFunnel(wasm, kept))));
}

/** Petal pieces sorted into types, when some are the same part turned: see petalTypes. */
export function typesOf(plans) {
  const sorted = petalTypes(plans);
  return { ...sorted, typed: sorted.types.length < plans.length };
}

/** A type's part, as printed: its letter under the foot, and no up triangle, as each copy is turned its own way. */
export const buildType = (wasm, params, plans, types, type) =>
  buildPiece(wasm, params, plans[types[type].first], { label: typeName(type), up: false }).print;

/** A plan's piece made from its type's part, turned into place. */
export function turnedPiece(params, plan, print, turn) {
  const mine = turn ? print.rotate([0, 0, turn]) : print;
  return { print: mine, world: mine.translate([plan.x, plan.y, params.depth]) };
}

/** Every piece of a design: each its own part, or, where pieces repeat, copies of one part per type. */
export function buildPieces(wasm, params, plans) {
  const { types, of, typed } = typesOf(plans);
  if (!typed) return plans.map(plan => buildPiece(wasm, params, plan));
  const parts = types.map((_, type) => buildType(wasm, params, plans, types, type));
  return plans.map((plan, i) => turnedPiece(params, plan, parts[of[i].type], of[i].turn));
}
