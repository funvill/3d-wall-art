// The page: 3D view, controls, status and downloads.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'lil-gui';
import { createPool } from './pool.js';
import { PARAM_DEFS, decodeHash, defaults, encodeHash, fromPreset, linkVersion, toPreset } from './params.js';
import { LOOKS, applyLook } from './looks.js';
import { closeIn, isHorn, PETAL_KEYS, petalControls, SHAPE_LIST, suggestedFor } from './shapes/index.js';
import { shapePicker } from './shapePicker.js';
import { VERSION } from './version.js';
import { BED, CLEAT_T, FOOT_GAP, FOOT_T, LED_WELL_D, PIN_D, PIN_IN_BASE, PIN_IN_PETAL, PIN_SPOTS } from './constants.js';
import { basePieces, layout } from './hexgrid.js';
import { pieceMiddle } from './base.js';
import { groupMiddle } from './groups.js';
import { petalPlan } from './pose.js';
import { draftPetals, typesOf } from './petal.js';
import { LED_Z } from './led.js';
import { thinWallReport } from './checks.js';
import { printingLines } from './printcheck.js';
import { COLOURS_USED, FILAMENTS, EFFECTS } from './glow.js';
import { createLightView, LAMP_Z } from './lightView.js';
import { allPrinting, problemLines } from './exporters.js';

const $ = id => document.getElementById(id);

const PETAL_ADVANCED = ['thickness', 'ruffleWaves']; // the Petals settings under Advanced, whatever the shape
// Each section's settings, then those under its Advanced part: settings that rarely change. The seed is not here:
// it stays in links and presets, and New variation changes it. The Petals labels are the shape's (see showUseful).
const FOLDERS = {
  Outline: [{ outline: 'Outline', rings: 'Rings', diameter: 'Diameter (mm)', panelWidth: 'Width (mm)', panelHeight: 'Height (mm)', hollow: 'Empty middle (rings)' }],
  Base: [{ depth: 'Depth (mm)' }, { numbers: 'Numbers on bases', footMarks: 'Marks under petal feet' }],
  Petals: [
    { shape: 'Shape', ...Object.fromEntries(PETAL_KEYS.filter(k => !PETAL_ADVANCED.includes(k)).map(k => [k, k])) },
    Object.fromEntries(PETAL_ADVANCED.map(k => [k, k])),
  ],
  Layout: [
    {
      lean: 'Leaning', twist: 'Spiral twist (°)', turn: 'Turn every petal (°)', blendSize: 'Centre petal size', rimSize: 'Rim petal size',
      tiltCentre: 'Tilt at centre (°)', tiltRim: 'Tilt at rim (°)', variation: 'Variation (0: petals repeat)',
    },
    {
      tiltCurve: 'Tilt curve (1: even)', ringCount: 'Petals on inner bases', extraReach: 'Inner rings',
      varyLength: 'Length variation (x)', varyTilt: 'Tilt variation (x)', varyTurn: 'Turn variation (x)',
    },
  ],
  Printing: [{ basePieces: 'Model mode', printAs: 'Combine' }, { minWall: 'Minimum wall (mm)', clearance: 'Fit clearance (mm)', ledHole: 'LED hole (mm)' }],
};
const STEPS = {
  diameter: 5, panelWidth: 5, panelHeight: 5, hexSize: 1, depth: 1, reach: 0.05, widthRatio: 0.01, tipSharpness: 0.05, ridgeCup: 0.05, tipCurl: 0.05,
  thickness: 0.1, blendSize: 0.05, variation: 0.05, sideBend: 0.05, ruffle: 0.05, sway: 0.05, turn: 1, rimSize: 0.05, tiltCurve: 0.05,
  varyLength: 0.05, varyTilt: 0.05, varyTurn: 0.05, tiltCentre: 1, tiltRim: 1, twist: 1, minWall: 0.1, clearance: 0.01, ledHole: 0.1,
};

const LEANS = { 'Outward from the centre': 'out', 'Inward (full-tile, not shell)': 'in', 'Sweep across': 'sweep' };
const SHAPE_NAMES = Object.fromEntries(SHAPE_LIST.map(s => [s.name, s.id]));
const BASE_PIECES = { 'Single bases': 'single', 'Rows, up to 4 bases': 'rows', 'Clusters, up to 7 bases': 'clusters' };
const PRINT_AS = { 'Separate parts': 'parts', 'Petals joined over each piece': 'joined', 'Petals and bases as one solid': 'solid' };
const CHOICES = { lean: LEANS, shape: SHAPE_NAMES, basePieces: BASE_PIECES, printAs: PRINT_AS };

const params = decodeHash(location.hash);
const pool = createPool();
let model = null, files = null;
let revision = 0, built = -1; // settings changes made, and the one last built in full

// ---------- 3D view ----------
/** True when the browser draws without the graphics card, which is many times slower. */
const noGraphicsCard = (() => {
  const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|basic render|llvmpipe|software/i.test(name);
})();
$('slow').hidden = !noGraphicsCard;
const SHADE_STEP = noGraphicsCard ? 12 : 5; // mm between the points where LED shadows are worked out
const renderer = new THREE.WebGLRenderer({ antialias: !noGraphicsCard });
const SHARP = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(SHARP);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // only when something has moved: see redraw
$('view').append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9dbde');
const camera = new THREE.PerspectiveCamera(35, 1, 1, 10000);
const orbit = new OrbitControls(camera, renderer.domElement);
const sky = new THREE.HemisphereLight('#ffffff', '#8d939c', 1.3);
scene.add(sky);
const sun = new THREE.DirectionalLight('#ffffff', 1.7);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(noGraphicsCard ? 1024 : 2048);
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.3;
sun.shadow.radius = 4;
scene.add(sun, sun.target);
const lamp = new THREE.DirectionalLight('#ffffff', 0.5); // follows the viewer, so the back is readable too
camera.add(lamp);
scene.add(camera);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: '#d4d7db', roughness: 1 }));
wall.position.z = -CLEAT_T;
wall.receiveShadow = true;
scene.add(wall);

const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 });
const red = new THREE.MeshStandardMaterial({ color: '#d8392b', roughness: 0.75 });
const sketch = new THREE.MeshStandardMaterial({ color: '#dfe8f2', roughness: 0.9 }); // drafts look bluish
const resin = new THREE.MeshStandardMaterial({ color: '#8fb8a0', roughness: 0.3 });
const glow = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#000000' });
const orange = new THREE.MeshBasicMaterial({ color: '#e8730c', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const parts = new THREE.Group(), petals = new THREE.Group(), steep = new THREE.Group(), leds = new THREE.Group();
steep.visible = false;
scene.add(parts);

const draw = () => renderer.render(scene, camera);
/** Draws after a part has moved, come or gone, so the shadows in the room must follow. */
function redraw() {
  renderer.shadowMap.needsUpdate = true;
  draw();
}

// Where drawing is slow, the picture gets coarser while it moves, and sharp again when it stops.
const MOVING_MS = 40, COARSEST = 0.35;
let coarse = SHARP, sharpening = 0;
function setSharpness(ratio) {
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
}
function drawMoving() {
  if (coarse < SHARP) {
    setSharpness(coarse);
    clearTimeout(sharpening);
    sharpening = setTimeout(() => { setSharpness(SHARP); draw(); }, 300);
  }
  draw();
}
/** Times one sharp picture, to see whether moving ones must be coarser. */
function checkSpeed() {
  const gl = renderer.getContext(), pixel = new Uint8Array(4);
  const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // waits for the drawing to end
  finish();
  const began = performance.now();
  draw();
  finish();
  const share = MOVING_MS / (performance.now() - began);
  coarse = share < 1 ? Math.max(COARSEST, SHARP * Math.sqrt(share)) : SHARP;
}

/** Dims everything except the LEDs: 1 is a bright room, 0 is dark. */
const ROOM = { sky: sky.intensity, sun: sun.intensity, lamp: lamp.intensity, backdrop: scene.background.clone() };
function setRoom(level) {
  sky.intensity = ROOM.sky * level;
  sun.intensity = ROOM.sun * level;
  lamp.intensity = ROOM.lamp * level;
  scene.background.copy(ROOM.backdrop).multiplyScalar(level);
}
const lightView = createLightView({ draw: drawMoving, room: setRoom, pool });
const lights = { on: true, effect: 'blend', colour: '#ffa04d', second: '#6a5cff', brightness: 1, room: 0.1, shadows: !noGraphicsCard, soak: FILAMENTS.White };
orbit.addEventListener('change', drawMoving);
new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = $('view');
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  draw();
}).observe($('view'));

function toGeometry({ vertices, indices }) {
  const buffer = new THREE.InterleavedBuffer(vertices, 6);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0));
  geometry.setAttribute('normal', new THREE.InterleavedBufferAttribute(buffer, 3, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

const meshGeometry = ({ positions, indices }) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
};
/** A hex standing on z = 0, corners up and down the wall, with the LED's round hole through it. */
function holedHexGeometry(across, height, hole) {
  const r = across / Math.sqrt(3), shape = new THREE.Shape();
  for (let k = 0; k <= 6; k++) shape[k ? 'lineTo' : 'moveTo'](r * Math.cos(Math.PI / 2 + k * Math.PI / 3), r * Math.sin(Math.PI / 2 + k * Math.PI / 3));
  shape.holes.push(new THREE.Path().absarc(0, 0, hole / 2, 0, 2 * Math.PI, true));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 48 }).toNonIndexed();
  geometry.computeVertexNormals();
  return geometry;
}

function clearParts(lay) {
  for (const group of [parts, petals, steep, leds]) {
    group.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    group.clear();
  }
  parts.add(petals, steep, leds);
  lightView.reset(lay.bases.map(({ x, y }) => ({ x, y })), params.hexSize);
}

/** Adds a part at its place in the panel; `away` is how far it moves when exploded. */
function place(group, geometry, material, home, away) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = material !== orange;
  mesh.userData = { home: new THREE.Vector3(...home), away: new THREE.Vector3(...away) };
  group.add(mesh);
  return mesh;
}

// ---------- exploded view ----------
const SPREAD = 0.8; // bases move apart by this share of their distance from the centre
let exploded = false, amount = 0, radius = 1, savedView = null, moving = 0;

/** Lift of each kind of part, in hex widths: petals forward, LEDs, cleat and wall back. */
const LIFT = { petal: 1.6, pin: 0.8, base: 0, led: -0.8, panel: -1.5, wall: -2.1 };
const awayFrom = (kind, x, y, A) => [SPREAD * x, SPREAD * y, LIFT[kind] * A];
/** Petals lift off their base when exploded, unless they print as one solid with it. */
const petalLift = () => (params.printAs === 'solid' ? 'base' : 'petal');
/**
 * Where each base's parts spread from when exploded, so a part printed as one moves as one. `base`: the middle
 * of the piece the base is printed in, for the base and its LED. `petal`: for the petal and the pins glued under
 * it, its own place when petals print one by one; with Joined, the middle of its group (`groups`, once built),
 * or before that of its base piece.
 */
function anchorsOf(settings, lay, plans = null, groups = null) {
  const base = new Map(), petal = new Map(), joined = settings.printAs !== 'parts'; // one solid: petals move with their base
  for (const ns of basePieces(lay, settings.basePieces)) {
    const middle = pieceMiddle(ns.map(n => lay.bases[n - 1]));
    for (const n of ns) { base.set(n, middle); petal.set(n, joined ? middle : [lay.bases[n - 1].x, lay.bases[n - 1].y]); }
  }
  if (settings.printAs === 'joined' && groups) for (const members of groups) {
    const middle = groupMiddle(plans, members);
    for (const i of members) petal.set(plans[i].n, middle);
  }
  return { base, petal };
}

/** Pins are buried while the panel is together, so there is no need to draw them. */
function showPins() {
  for (const part of parts.children) if (part.userData.pin) part.visible = amount > 0 || !petals.visible;
}

function setAmount(value) {
  amount = value;
  showPins();
  lightView.setApart(amount);
  for (const group of [parts, petals, steep, leds])
    for (const { position, userData: { home, away } } of group.children)
      if (home) position.copy(home).addScaledVector(away, amount);
  wall.position.z = -CLEAT_T + amount * LIFT.wall * params.hexSize;
}

const fitDistance = r => r / Math.sin(camera.fov * Math.PI / 360) / Math.min(1, camera.aspect);

function light(r) {
  sun.position.set(-0.9 * r, 1.3 * r, 2.6 * r);
  Object.assign(sun.shadow.camera, { left: -2 * r, right: 2 * r, top: 2 * r, bottom: -2 * r, near: 1, far: 6 * r });
  sun.shadow.camera.updateProjectionMatrix();
}

/** Moves the camera to `end` (and the parts to `to` apart) smoothly, cutting short any move still running. */
function glide(end, to = amount) {
  const from = amount, start = { position: camera.position.clone(), target: orbit.target.clone() };
  const began = performance.now(), turn = ++moving;
  const time = matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden ? 0 : 600;
  const step = () => {
    if (turn !== moving) return;
    const t = time ? Math.min(1, (performance.now() - began) / time) : 1, ease = t * t * (3 - 2 * t);
    if (to !== from) setAmount(from + (to - from) * ease);
    camera.position.lerpVectors(start.position, end.position, ease);
    orbit.target.lerpVectors(start.target, end.target, ease);
    orbit.update();
    renderer.shadowMap.needsUpdate = true;
    drawMoving();
    if (t < 1) requestAnimationFrame(step);
  };
  step();
}

function setExploded(on) {
  exploded = on;
  $('explode').setAttribute('aria-pressed', String(on));
  $('explode').textContent = on ? 'Put together' : 'Explode';
  if (on) savedView = { position: camera.position.clone(), target: orbit.target.clone() };
  // Look from the side, so the layers show one behind the other.
  const middle = new THREE.Vector3(0, 0, 0.6 * LIFT.petal * params.hexSize);
  const end = on
    ? { position: new THREE.Vector3(0.75, -0.45, 0.65).setLength(1.2 * fitDistance(radius * (1 + SPREAD))).add(middle), target: middle }
    : savedView;
  light(on ? radius * (1 + SPREAD) : radius);
  glide(end, on ? 1 : 0);
}

/** The three fixed views: straight at the petals, from 45° below, and edge on from the right. */
const LOOKS_FROM = { top: [0, 0, 1], angle: [0, -Math.SQRT1_2, Math.SQRT1_2], side: [1, 0, 0] };
function lookFrom(name) {
  const view = (r, z) => {
    const target = new THREE.Vector3(0, 0, z);
    return { position: new THREE.Vector3(...LOOKS_FROM[name]).multiplyScalar(1.25 * fitDistance(r)).add(target), target };
  };
  const together = view(radius, params.depth + 0.25 * params.hexSize);
  if (!exploded) return glide(together);
  savedView = together; // where Put together goes back to
  glide(view(radius * (1 + SPREAD), 0.6 * LIFT.petal * params.hexSize));
}

let framed = 0;
function frame(next) {
  radius = next;
  light(exploded ? radius * (1 + SPREAD) : radius);
  if (framed === radius) return; // keep the user's view unless the outline changed
  const ratio = framed ? radius / framed : 0;
  framed = radius;
  if (ratio) { // same angle, new distance
    camera.position.sub(orbit.target).multiplyScalar(ratio).add(orbit.target);
    if (savedView) savedView.position.sub(savedView.target).multiplyScalar(ratio).add(savedView.target);
  } else {
    orbit.target.set(0, 0, 0);
    camera.position.set(0, 0, 1.25 * fitDistance(radius));
  }
  orbit.update();
}
const outlineRadius = (lay, A) => Math.max(...lay.bases.map(b => Math.hypot(b.x, b.y))) + A;

/** One LED per base. Its shape never changes, so it is made once; drafts before that leave it out. */
let ledShape = null;
function placeLed(x, y, depth, index, [ax, ay] = [x, y]) {
  if (!ledShape) return;
  const away = awayFrom('led', ax, ay, params.hexSize), { material, sprite } = lightView.lens(glow, index);
  for (const [geometry, look] of [[ledShape.body, resin], [ledShape.lens, material]])
    place(leds, geometry.clone(), look, [x, y, depth + LED_Z], away);
  sprite.userData = { home: new THREE.Vector3(x, y, depth + LAMP_Z), away: new THREE.Vector3(...away) };
  leds.add(sprite);
}

/** The finished solids, exactly as they will print. */
function showModel() {
  clearParts(model.lay);
  if (!model.error) {
    const { lay, plans, pieces, checks, frame: built, params: { hexSize: A, depth } } = model;
    const flagged = new Set([
      ...checks.clashes.pairs.flatMap(p => [p.a, p.b]),
      ...checks.clashes.baseHits.map(h => h.petal),
      ...checks.insertion.stuck,
    ]);
    const baseShape = toGeometry(built.base), pinShape = toGeometry(built.pins);
    ledShape ??= { body: toGeometry(built.led.body), lens: toGeometry(built.led.lens) };
    const shaded = []; // petal pieces, for working out the LED shadows
    const steepFaces = new Map(checks.printing.map(r => [r.name, r.faces]));
    const anchors = anchorsOf(model.params, lay, plans, checks.insertion.groups);
    if (built.baseParts) { // bases printed in pieces: each piece is one part, here and exploded
      const shapes = built.baseShapes.map(toGeometry);
      for (const { shape, x, y } of built.baseParts)
        place(parts, shapes[shape], lightView.lit(white, shapes[shape], { x, y, front: depth, when: 'uncovered' }), [x, y, 0], awayFrom('base', x, y, A));
    }
    plans.forEach(({ n, x, y }, i) => {
      const home = [x, y, depth], [ax, ay] = anchors.base.get(n), [px, py] = anchors.petal.get(n);
      if (!built.baseParts) place(parts, baseShape, lightView.lit(white, baseShape, { x, y, front: depth, when: 'uncovered' }), [x, y, 0], awayFrom('base', ax, ay, A));
      if (!checks.insertion.solid) { // one solid has no pins
        const pins = place(parts, pinShape, white, home, awayFrom('pin', px, py, A));
        pins.userData.pin = true;
        pins.rotation.z = pieces[i].turn * Math.PI / 180; // a copy of a petal type is turned, and its pins with it
      }
      placeLed(x, y, depth, i, [ax, ay]);
      const geometry = toGeometry(pieces[i].view);
      const material = lightView.lit(flagged.has(n) ? red : white, geometry, { x, y });
      place(petals, geometry, material, home, awayFrom(petalLift(), px, py, A));
      shaded.push({ geometry, material, mesh: pieces[i].mesh, x, y });
      if (steepFaces.get(n)?.length) { // one solid has no report per petal: its parts are checked whole
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(steepFaces.get(n), 3));
        place(steep, geometry, orange, home, awayFrom(petalLift(), px, py, A));
      }
    });
    for (const kind of ['panel', 'wall'])
      for (const { view, middle } of built[kind])
        place(parts, toGeometry(view), white, [0, 0, -CLEAT_T], awayFrom(kind, middle, 0, A));
    frame(outlineRadius(lay, A));
    setAmount(amount);
    lightView.setPieces(shaded);
  }
  redraw();
}

/** A quick sketch of the current settings: petal shapes and plain blocks, nothing cut or checked. */
function showDraft() {
  const lay = layout(params);
  clearParts(lay);
  if (!lay.error) {
    const { hexSize: A, depth } = params;
    const baseShape = holedHexGeometry(A - 0.2, depth, params.ledHole), footShape = holedHexGeometry(A - 2 * FOOT_GAP, FOOT_T, LED_WELL_D);
    const pinShape = new THREE.CylinderGeometry(PIN_D / 2, PIN_D / 2, PIN_IN_BASE + PIN_IN_PETAL, 24)
      .rotateX(Math.PI / 2).translate(0, 0, (PIN_IN_PETAL - PIN_IN_BASE) / 2);
    const plans = petalPlan(params, lay), { of } = typesOf(plans), anchors = anchorsOf(params, lay);
    plans.forEach((plan, i) => {
      const { x, y } = plan, home = [x, y, depth], turn = of[i].turn * Math.PI / 180, [ax, ay] = anchors.base.get(plan.n), [px, py] = anchors.petal.get(plan.n);
      place(parts, baseShape, lightView.lit(sketch, baseShape, { x, y, front: depth, when: 'uncovered' }), [x, y, 0], awayFrom('base', ax, ay, A));
      if (params.printAs !== 'solid') for (const [px, py] of PIN_SPOTS) { // one solid has no pins
        const [tx, ty] = [px * Math.cos(turn) - py * Math.sin(turn), px * Math.sin(turn) + py * Math.cos(turn)];
        place(parts, pinShape, sketch, [x + tx, y + ty, depth], awayFrom('pin', px, py, A)).userData.pin = true;
      }
      placeLed(x, y, depth, i, [ax, ay]);
      for (const geometry of [footShape, ...draftPetals(params, plan).map(meshGeometry)])
        place(petals, geometry, lightView.lit(sketch, geometry, { x, y }), home, awayFrom(petalLift(), px, py, A));
    });
    frame(outlineRadius(lay, A));
    setAmount(amount);
  }
  redraw();
  $('status').replaceChildren(lay.error ? note('bad', lay.error) : note('info', 'Draft, not checked',
    [`${lay.bases.length} bases. Press Apply to build the real parts, check them and download.`]));
}

// ---------- status ----------
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
/** A message box. Errors (`bad`) carry a button that copies them, with what is needed to look into them. */
const note = (kind, title, lines = [], detail = '') => el('div', { className: `note ${kind}` },
  el('p', { textContent: `${{ good: '✓', info: '✎' }[kind] ?? '⚠'} ${title}` }),
  ...(lines.length ? [el('ul', {}, ...lines.map(l => el('li', { textContent: l })))] : []),
  ...(kind === 'bad' ? [copyButton(() => errorReport(title, lines, detail))] : []));

/** An error as plain text, to paste into an issue: the message, the version and the link to the design. */
const errorReport = (title, lines, detail) => [
  title, ...lines.map(l => `- ${l}`), '', `Version ${VERSION}`, `Link: ${location.href}`, `Browser: ${navigator.userAgent}`,
  ...(detail ? ['', detail] : []),
].join('\n');

function copyButton(text) {
  const button = el('button', { type: 'button', className: 'copy', textContent: 'Copy this error' });
  button.addEventListener('click', async () => {
    const said = await copyText(text()) ? 'Copied' : 'Could not copy: select the text instead';
    button.textContent = said;
    setTimeout(() => { button.textContent = 'Copy this error'; }, 2000);
  });
  return button;
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { // no clipboard access, as on a page not served over https: the old way
    const area = el('textarea', { value: text });
    document.body.append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    return done;
  }
}

/** "19 petal pieces", or, where pieces repeat, "19 petals of 4 types". */
function petalCount(plans) {
  const { types, typed } = typesOf(plans);
  return typed ? `${plans.length} petals of ${types.length} type${types.length > 1 ? 's' : ''}` : `${plans.length} petal pieces`;
}

function showStatus() {
  if (model.error) return $('status').replaceChildren(note('bad', model.error, [], model.errorDetail));
  const lines = problemLines(model.checks);
  const { pairs, baseHits } = model.checks.clashes;
  const { supports } = printingLines(model.checks.printing);
  const title = lines.length === 1 ? '1 problem' : `${lines.length} problems`;
  $('status').replaceChildren(
    el('p', { className: 'counts', textContent: `${model.lay.bases.length} bases, ${model.checks.insertion.solid ? `${model.plans.length} petals` : petalCount(model.plans)}, ${model.checks.insertion.solid ? `${model.checks.insertion.groups.length} solid parts` : `${PIN_SPOTS.length * model.plans.length} pins`}, ${model.plans.length} LEDs` }),
    ...(pairs.length + baseHits.length === 0 ? [note('good', 'No clashes')] : []),
    ...(lines.length ? [note('bad', title, lines)] : []),
    supports.length ? note('warn', 'Needs supports to print', supports)
      : note('good', `Prints without supports (${BED.join(' x ')} mm printer)`));
}

// ---------- generating ----------
let running = false;

/** Nothing can be downloaded unless the screen shows the current settings. */
const ready = () => !running && built === revision && !model.error;
function updateButtons() {
  $('apply').disabled = running || built === revision;
  $('overhangs').hidden = !ready() || steep.children.length === 0;
  $('zip').disabled = $('testpack').disabled = !ready();
  $('parts').hidden = !ready();
}

const say = text => { $('busy').textContent = text; $('busy').hidden = !text; };
async function busy(text, work) {
  say(text);
  try {
    await work();
  } catch (error) {
    console.error(error);
    $('status').prepend(note('bad', `That did not work: ${error.message}`, [], error.stack ?? ''));
  } finally {
    say('');
  }
}

/** Builds and checks a whole design, petals side by side. Same steps as `generate` in exporters.js. */
async function build(settings, round) {
  const params = { ...settings }, lay = layout(params);
  if (lay.error) return { error: lay.error, params, lay };
  const plans = petalPlan(params, lay), run = (kind, more) => pool.run('build', kind, { round, params, ...more });
  let done = 0;
  const framed = run('frame'); // the checks below need only the petals
  framed.catch(() => {}); // reported where it is awaited
  const pieces = await Promise.all(plans.map(async (_, index) => {
    const piece = await run('piece', { index, step: SHADE_STEP });
    if (round === revision) say(`Building petal ${++done} of ${plans.length}…`);
    return piece;
  }));
  if (round === revision) say('Checking that everything fits…');
  const meshes = pieces.map(p => p.mesh);
  const [frame, clashes, insertion] = await Promise.all([framed, run('clashes', { meshes }), run('insertion', { meshes })]);
  return {
    error: null, params, lay, plans, pieces, frame, meshes, round,
    checks: { clashes, insertion, thin: thinWallReport(params), printing: allPrinting(pieces.map(p => p.report), insertion, frame.printing) },
  };
}

async function regenerate() {
  if (running || built === revision) return;
  running = true;
  updateButtons();
  say('Building…');
  const round = revision;
  let next;
  try {
    next = await build(params, round);
  } catch (error) {
    console.error(error);
    next = { error: `Could not build this design: ${error.message}`, errorDetail: error.stack ?? '', params: { ...params }, lay: layout(params) };
  }
  if (round !== revision) return; // given up: the settings have changed since
  model = next;
  files = null;
  built = round;
  running = false;
  say('');
  showModel();
  showStatus();
  setTimeout(checkSpeed, 100);
  $('parts').open = false;
  updateButtons();
}

/** Settings have changed: whatever is being built is out of date. */
function giveUp() {
  if (!running) return;
  pool.cancel('build');
  running = false;
  say('');
}

let timer = 0, drafting = false;
function changed() {
  giveUp();
  revision++;
  updateButtons();
  if (!drafting) { // at most one draft per frame while a slider moves
    drafting = true;
    setTimeout(() => { drafting = false; showDraft(); }, 16);
  }
  clearTimeout(timer);
  timer = setTimeout(() => history.replaceState(null, '', encodeHash(params)), 300);
}

// ---------- controls ----------
const gui = new GUI({ container: $('controls'), title: 'Settings' });

// The lights only change the picture, so they are not part of the design, its link or its files.
const linear = colour => new THREE.Color(colour).toArray();
function applyLights() {
  const { on, effect, colour, second, brightness, room, shadows, soak } = lights;
  secondColour.show(COLOURS_USED[effect].includes('b'));
  firstColour.show(COLOURS_USED[effect].includes('a'));
  sun.castShadow = shadows;
  lightView.set({ on, effect, brightness, room, shadows, soak, a: linear(colour), b: linear(second) });
  $('lights').setAttribute('aria-pressed', String(on));
  $('lights').textContent = on ? 'Turn lights off' : 'Turn lights on';
  redraw();
}
const lightFolder = gui.addFolder('Lights (preview only)').onChange(applyLights);
lightFolder.add(lights, 'effect', EFFECTS).name('Effect');
const firstColour = lightFolder.addColor(lights, 'colour').name('Colour');
const secondColour = lightFolder.addColor(lights, 'second').name('Second colour');
lightFolder.add(lights, 'brightness', 0.1, 3, 0.1).name('LED brightness');
lightFolder.add(lights, 'room', 0, 1, 0.05).name('Room light');
lightFolder.add(lights, 'shadows').name('Shadows');
lightFolder.add(lights, 'soak', FILAMENTS).name('Filament');
applyLights();

const look = { name: '' };
const lookControl = gui.add(look, 'name', { 'Choose…': '', ...Object.fromEntries(Object.keys(LOOKS).map(n => [n, n])) })
  .name('Start from a look').onChange(name => name && setParams(applyLook(params, name)));
// Advanced settings are hidden until asked for; the choice is remembered on this computer.
const ADVANCED_KEY = 'petal-wall-advanced';
const view = { advanced: localStorage.getItem(ADVANCED_KEY) === 'on' };
const advancedParts = [];
gui.add(view, 'advanced').name('Show advanced settings').onChange(on => {
  localStorage.setItem(ADVANCED_KEY, on ? 'on' : 'off');
  for (const part of advancedParts) part.show(on);
});
const controls = new Map();
for (const [folderName, [main, advanced = {}]] of Object.entries(FOLDERS)) {
  const folder = gui.addFolder(folderName);
  for (const [part, labels] of [['main', main], ['advanced', advanced]]) {
    if (!Object.keys(labels).length) continue;
    let where = folder;
    if (part === 'advanced') { where = folder.addFolder('Advanced'); advancedParts.push(where); where.show(view.advanced); } // below the main settings
    for (const [key, label] of Object.entries(labels)) {
      const def = PARAM_DEFS.find(d => d.key === key);
      const control = def.type === 'choice' ? where.add(params, key, CHOICES[key] ?? def.choices)
        : def.type === 'bool' ? where.add(params, key)
          : where.add(params, key, def.min, def.max, STEPS[key] ?? 1);
      controls.set(key, control.name(label).onChange(() => { showUseful(); changed(); }));
    }
  }
}
/** Only the settings that do something for this outline and shape. */
function showUseful() {
  const horn = isHorn(params.shape);
  picker?.update();
  look.name = ''; // a look is a starting point, not a setting
  lookControl.updateDisplay();
  controls.get('rings').show(params.outline === 'hex');
  controls.get('diameter').show(params.outline === 'round');
  for (const key of ['panelWidth', 'panelHeight']) controls.get(key).show(params.outline === 'rectangle');
  for (const key of ['ringCount', 'extraReach']) controls.get(key).show(!horn);
  // The Petals settings this shape uses, by its names for them.
  const used = new Map(petalControls(params.shape).map(c => [c.key, c.label]));
  for (const key of PETAL_KEYS) controls.get(key).show(used.has(key)).name(used.get(key) ?? key);
  controls.get('hollow').max(params.outline === 'hex' ? params.rings : 4).updateDisplay();
  controls.get('tiltCentre').show(!(closeIn(params.shape) && params.lean === 'in'));
  // With no variation every seed gives the same petals, so a new one would change nothing.
  $('variation').disabled = params.variation === 0;
  $('variation').title = params.variation === 0 ? 'Variation is 0, so every seed gives the same petals' : '';
  // Petals are joined over each base piece, so with single bases there is nothing to join.
}
function setParams(next) {
  Object.assign(params, next);
  for (const c of controls.values()) c.updateDisplay();
  showUseful();
  changed();
}
// Picking a shape starts its Petals settings from what suits it.
const petalDefaults = () => Object.fromEntries(PETAL_KEYS.map(k => [k, defaults()[k]]));
const picker = shapePicker(controls.get('shape'), SHAPE_NAMES, shape => setParams({ shape, ...petalDefaults(), ...suggestedFor(shape) }));
showUseful();
$('version').textContent = `Version ${VERSION}`;
/** A link from another version may come out differently here: say so. */
function showLinkVersion() {
  const made = linkVersion(location.hash);
  $('old-link').replaceChildren(...(made && made !== VERSION ? [note('warn', `This link was made with version ${made}`,
    [`This is version ${VERSION}, so the parts may not match what the link showed then.`])] : []));
}
showLinkVersion();
$('about-version').textContent = VERSION;
$('about-open').onclick = () => $('about').showModal();
$('about').addEventListener('click', e => { if (e.target === $('about')) $('about').close(); }); // a click outside the box

// ---------- buttons ----------
function save(name, data, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const getFiles = () => (files ??= pool.run('files', 'files', { round: model.round, params: model.params, meshes: model.meshes, checks: model.checks }));
function okToDownload() {
  const n = problemLines(model.checks).length;
  return n === 0 || confirm(`This design has ${n} ${n === 1 ? 'problem' : 'problems'}. Download anyway?`);
}
$('apply').onclick = regenerate;
$('explode').onclick = () => setExploded(!exploded);
for (const button of document.querySelectorAll('[data-look]')) button.onclick = () => lookFrom(button.dataset.look);
$('panel').onclick = () => {
  const hidden = document.body.classList.toggle('panel-hidden');
  $('panel').setAttribute('aria-expanded', String(!hidden));
  $('panel').textContent = hidden ? 'Show settings' : 'Hide settings';
};
$('overhangs').onclick = () => {
  steep.visible = !steep.visible;
  $('overhangs').setAttribute('aria-pressed', String(steep.visible));
  $('overhangs').textContent = steep.visible ? 'Hide overhangs' : 'Show overhangs';
  draw();
};
$('lights').onclick = () => { lights.on = !lights.on; applyLights(); };
$('variation').onclick = () => setParams({ seed: Math.floor(Math.random() * 1000000) });
$('hide-leds').onclick = () => {
  leds.visible = !leds.visible;
  $('hide-leds').setAttribute('aria-pressed', String(!leds.visible));
  $('hide-leds').textContent = leds.visible ? 'Hide LEDs' : 'Show LEDs';
  redraw();
};
$('hide').onclick = () => {
  petals.visible = !petals.visible;
  lightView.showPetals(petals.visible);
  showPins();
  $('hide').setAttribute('aria-pressed', String(!petals.visible));
  $('hide').textContent = petals.visible ? 'Hide petals' : 'Show petals';
  redraw();
};
$('zip').onclick = () => ready() && okToDownload()
  && busy('Building files…', async () => save('all_parts.zip', await pool.run('files', 'zip', { files: await getFiles() }), 'application/zip'));
$('testpack').onclick = () => ready()
  && busy('Building the test pack…', async () =>
    save('test_pack.zip', await pool.run('files', 'testpack', { round: model.round, params: model.params }), 'application/zip'));
$('parts').ontoggle = () => {
  if (!$('parts').open || !ready()) return;
  busy('Building files…', async () => {
    const list = await getFiles();
    $('parts').querySelector('ul').replaceChildren(...list.map(([name, data]) => el('li', {},
      el('button', { textContent: name, onclick: () => okToDownload() && save(name, data) }))));
  });
};
$('save').onclick = () => save('preset.json', toPreset(params), 'application/json');
$('load').onclick = () => $('file').click();
$('file').onchange = async () => {
  const [file] = $('file').files;
  if (file) setParams(fromPreset(await file.text()));
  $('file').value = '';
};
$('link').onclick = async () => {
  history.replaceState(null, '', encodeHash(params));
  try {
    await navigator.clipboard.writeText(location.href);
    $('link').textContent = 'Link copied';
  } catch {
    $('link').textContent = 'Copy the address bar';
  }
  setTimeout(() => { $('link').textContent = 'Copy link'; }, 2000);
};
addEventListener('hashchange', () => { showLinkVersion(); setParams(decodeHash(location.hash)); });

showDraft(); // something to look at while the first build runs
regenerate();
