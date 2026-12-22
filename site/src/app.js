// The page: 3D view, the four steps of settings, checks and downloads.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createPool } from './pool.js';
import { decodeHash, defaults, encodeHash, fromPreset, linkVersion, toPreset } from './params.js';
import { LOOKS, applyLook } from './looks.js';
import { PETAL_KEYS, SHAPE_LIST, suggestedFor } from './shapes/index.js';
import { petalPicture, shapePictures, wallPicture } from './pictures.js';
import { PETAL_GROUPS, STEP_NAMES, settingsOf, labelOf, endsOf, describe, choicesOf, summaryOf, problemGroups, fixesFor } from './steps.js';
import { createHistory } from './history.js';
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
  draftError = lay.error ?? '';
  showStatus();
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

let draftError = ''; // the outline cannot be laid out: nothing can be built
let page = 1;        // the step on screen

/** Where the checks stand: 'error', 'checking' (or about to), 'problems' or 'ready'. */
function checkState() {
  if (draftError || (model && built === revision && model.error)) return 'error';
  if (running || !model || built !== revision) return 'checking';
  return groupsNow().some(g => g.kind === 'bad') ? 'problems' : 'ready';
}
/** The findings of the last check, current or not. */
const groupsNow = () => (model && !model.error ? problemGroups(model.checks, model.lay) : []);
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** One finding, with the steps whose settings can fix it. `full`: its list of parts too. */
function groupBox(group, full) {
  const box = el('div', { className: `note ${group.kind}` }, el('p', { textContent: `⚠ ${group.title}` }));
  // What to try: one click each, undone with Undo; the check that follows says whether it worked.
  const fixes = fixesFor(group, params);
  if (fixes.length) {
    box.append(el('div', { className: 'fixes' }, el('span', { textContent: 'Try:' }), ...fixes.map(f => el('button', {
      type: 'button', className: 'fix', onclick: () => setParams(f.patch),
    }, el('span', { textContent: f.text }), ...(f.step !== page ? [el('small', { textContent: STEP_NAMES[f.step - 1] })] : []))),
    el('p', { className: 'hint', textContent: 'The parts are checked again after each change. Undo puts it back.' })));
  }
  const to = group.steps.filter(n => n !== page);
  if (to.length) {
    box.append(el('div', { className: 'go' }, el('span', { textContent: fixes.length ? 'Or change it yourself in' : 'Fix it in' }),
      ...to.map(n => el('button', { type: 'button', textContent: STEP_NAMES[n - 1], onclick: () => go(n, true) }))));
  }
  if (full) {
    const list = el('ul', {}, ...group.lines.map(l => el('li', { textContent: l })));
    box.append(group.lines.length > 3 ? el('details', {}, el('summary', { textContent: `Show all ${group.lines.length}` }), list) : list);
    if (group.kind === 'bad') box.append(copyButton(() => errorReport(group.title, group.lines, '')));
  }
  return box;
}

const STATE_CHIP = {
  error: ['bad', '⚠ Could not build'], checking: ['info busy', 'Checking…'],
};
function showStatus() {
  const state = checkState(), groups = groupsNow(), bad = groups.filter(g => g.kind === 'bad');
  const supports = groups.some(g => g.kind === 'warn');
  // The chip on the view
  const [kind, words] = STATE_CHIP[state]
    ?? (state === 'problems' ? ['bad', `⚠ ${plural(bad.length, 'problem')}`] : supports ? ['warn', '✓ Checked, needs supports'] : ['good', '✓ Checked, ready to print']);
  $('check-chip').className = `chip ${kind}`;
  $('check-chip').textContent = words;
  // Step 4's summary, and a mark on every step that can fix a problem
  const say = { error: 'could not build', checking: 'checking…', problems: plural(bad.length, 'problem'), ready: supports ? 'needs supports' : 'ready to download' };
  stepSummary(4, say[state]);
  for (let n = 1; n <= 4; n++) $('steps').children[n - 1].classList.toggle('flag', bad.some(g => g.steps.includes(n)));
  // Notes on steps 2 and 3: what the last check found that they can fix
  for (const n of [1, 2, 3]) {
    const mine = groups.filter(g => g.steps.includes(n));
    $(`notes-${n}`).replaceChildren(...(mine.length ? [
      el('p', { className: 'as-of', textContent: state === 'checking' ? 'The last check found:' : 'The check found:' }),
      ...mine.map(g => groupBox(g, false))] : []));
  }
  // Step 4: the checks in full
  const checks = $('checks');
  if (state === 'error') {
    checks.replaceChildren(note('bad', draftError || model.error, [], draftError ? '' : model.errorDetail));
  } else if (state === 'checking') {
    checks.replaceChildren(note('info', 'Building and checking the parts…', ['Download is ready when this finishes. You can keep changing settings.']));
  } else {
    const { pairs, baseHits } = model.checks.clashes, solid = model.checks.insertion.solid;
    checks.replaceChildren(
      el('p', { className: 'counts', textContent: `${model.lay.bases.length} bases, ${solid ? `${model.plans.length} petals` : petalCount(model.plans)}, ${solid ? `${model.checks.insertion.groups.length} solid parts` : `${PIN_SPOTS.length * model.plans.length} pins`}, ${model.plans.length} LEDs` }),
      ...(pairs.length + baseHits.length === 0 ? [note('good', 'Nothing clashes')] : []),
      ...groups.map(g => groupBox(g, true)),
      ...(supports ? [] : [note('good', `Prints without supports (${BED.join(' x ')} mm printer)`)]));
  }
  updateButtons();
}

// ---------- generating ----------
let running = false;

/** Nothing can be downloaded unless the screen shows the current settings. */
const ready = () => !running && built === revision && model && !model.error;
function updateButtons() {
  $('overhangs').hidden = !ready() || steep.children.length === 0;
  $('zip').disabled = $('testpack').disabled = !ready();
  $('parts').hidden = !ready();
  $('download-wait').hidden = ready();
}

const say = text => { $('busy').textContent = text; $('busy').hidden = !text; };
/** How far the check has got, on the chip, while it is still the check of what is on screen. */
const progress = text => { if (checkState() === 'checking') $('check-chip').textContent = text; };
async function busy(text, work) {
  say(text);
  try {
    await work();
  } catch (error) {
    console.error(error);
    $('checks').prepend(note('bad', `That did not work: ${error.message}`, [], error.stack ?? ''));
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
    if (round === revision) progress(`Checking petal ${++done} of ${plans.length}…`);
    return piece;
  }));
  if (round === revision) progress('Checking that everything fits…');
  const meshes = pieces.map(p => p.mesh);
  const [frame, clashes, insertion] = await Promise.all([framed, run('clashes', { meshes }), run('insertion', { meshes })]);
  return {
    error: null, params, lay, plans, pieces, frame, meshes, round,
    checks: { clashes, insertion, thin: thinWallReport(params), printing: allPrinting(pieces.map(p => p.report), insertion, frame.printing) },
  };
}

async function regenerate() {
  if (running || built === revision || draftError) return;
  running = true;
  showStatus();
  progress('Checking…');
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

  showModel();
  showStatus();
  setTimeout(checkSpeed, 100);
  $('parts').open = false;
}

/** Settings have changed: whatever is being built is out of date. */
function giveUp() {
  if (!running) return;
  pool.cancel('build');
  running = false;

}

// The parts are built and checked by themselves, once the settings have been still for a moment.
const SETTLE_MS = 700;
let timer = 0, settle = 0, drafting = false;
function changed() {
  giveUp();
  revision++;
  if (!drafting) { // at most one draft per frame while a slider moves
    drafting = true;
    setTimeout(() => { drafting = false; showDraft(); }, 16);
  }
  clearTimeout(settle);
  settle = setTimeout(regenerate, SETTLE_MS);
  clearTimeout(timer);
  timer = setTimeout(() => history.replaceState(null, '', encodeHash(params)), 300);
  showStatus();
}

// ---------- lights ----------
// The lights only change the picture, so they are not part of the design, its link or its files.
const linear = colour => new THREE.Color(colour).toArray();
function applyLights() {
  const { on, effect, colour, second, brightness, room, shadows, soak } = lights;
  $('light-colour').closest('label').hidden = !COLOURS_USED[effect].includes('a');
  $('light-second').closest('label').hidden = !COLOURS_USED[effect].includes('b');
  sun.castShadow = shadows;
  lightView.set({ on, effect, brightness, room, shadows, soak, a: linear(colour), b: linear(second) });
  redraw();
}
function lightControls() {
  const bind = (id, key, read = e => e.value) => {
    const input = $(id);
    input.addEventListener('input', () => { lights[key] = read(input); applyLights(); });
    return input;
  };
  $('light-effect').append(...Object.entries(EFFECTS).map(([name, value]) => el('option', { value, textContent: name })));
  $('light-filament').append(...Object.keys(FILAMENTS).map(name => el('option', { value: name, textContent: name })));
  Object.assign(bind('light-on', 'on', e => e.checked), { checked: lights.on });
  Object.assign(bind('light-effect', 'effect'), { value: lights.effect });
  Object.assign(bind('light-colour', 'colour'), { value: lights.colour });
  Object.assign(bind('light-second', 'second'), { value: lights.second });
  Object.assign(bind('light-brightness', 'brightness', e => Number(e.value)), { value: lights.brightness });
  Object.assign(bind('light-room', 'room', e => Number(e.value)), { value: lights.room });
  Object.assign(bind('light-shadows', 'shadows', e => e.checked), { checked: lights.shadows });
  $('light-filament').value = Object.keys(FILAMENTS).find(k => FILAMENTS[k] === lights.soak);
  $('light-filament').addEventListener('input', () => { lights.soak = FILAMENTS[$('light-filament').value]; applyLights(); });
  $('lights-open').onclick = () => {
    const open = $('lights-panel').hidden;
    $('lights-panel').hidden = !open;
    $('lights-open').setAttribute('aria-expanded', String(open));
  };
  $('lights-close').onclick = () => { $('lights-open').click(); $('lights-open').focus(); };
  $('lights-panel').addEventListener('keydown', e => { if (e.key === 'Escape') { $('lights-open').click(); $('lights-open').focus(); } });
}
lightControls();
applyLights();

// ---------- settings: the four steps ----------
const undo = createHistory();
let gesture = false; // a slider is being dragged: one undo step for the whole drag
const snapshot = () => ({ ...params });
/** Changes settings as one undoable step. */
function setParams(next, { record = true } = {}) {
  if (record) undo.record(snapshot());
  Object.assign(params, next);
  refresh();
  changed();
}
const petalDefaults = () => Object.fromEntries(PETAL_KEYS.map(k => [k, defaults()[k]]));

const fields = []; // { setting, root, update }

function rangeField(s) {
  const id = `set-${s.key}`;
  const input = el('input', { type: 'range', id, step: String(s.inc) });
  const label = el('label', { htmlFor: id }), value = el('output');
  value.setAttribute('for', id);
  const ends = el('div', { className: 'ends', ariaHidden: 'true' }, el('span'), el('span'));
  input.addEventListener('input', () => {
    if (!gesture) { undo.record(snapshot()); gesture = true; }
    params[s.key] = s.type === 'int' ? Math.round(Number(input.value)) : Number(input.value);
    refresh();
    changed();
  });
  input.addEventListener('change', () => { gesture = false; });
  const update = () => {
    Object.assign(input, { min: String(s.min(params)), max: String(s.max(params)) });
    input.value = String(params[s.key]);
    label.textContent = labelOf(s, params);
    const words = describe(s, params[s.key], params);
    value.textContent = words;
    input.setAttribute('aria-valuetext', words);
    const pair = endsOf(s, params);
    ends.hidden = !pair;
    if (pair) pair.forEach((t, i) => { ends.children[i].textContent = t; });
  };
  return { root: el('div', { className: 'field range' }, el('div', { className: 'top' }, label, value), input, ends), update };
}

function boolField(s) {
  const input = el('input', { type: 'checkbox', id: `set-${s.key}` }), text = el('span');
  input.addEventListener('change', () => setParams({ [s.key]: input.checked }));
  const update = () => { input.checked = params[s.key]; text.textContent = labelOf(s, params); };
  return { root: el('label', { className: 'field check' }, input, text), update };
}

/** A choice as radio buttons; `inline` sets them side by side, without notes. */
function choiceField(s, inline) {
  const legend = el('legend'), box = el('div', { className: inline ? 'seg' : 'choices' });
  const options = choicesOf(s, params).map(c => {
    const input = el('input', { type: 'radio', name: `set-${s.key}`, value: c.value });
    input.addEventListener('change', () => input.checked && setParams({ [s.key]: c.value }));
    const small = el('small');
    const label = el('label', {}, input, el('span', { className: 'text' }, el('b', { textContent: c.label }), ...(inline ? [] : [small])));
    box.append(label);
    return { value: c.value, input, label, small };
  });
  const update = () => {
    legend.textContent = labelOf(s, params);
    const list = choicesOf(s, params);
    for (const o of options) {
      const c = list.find(x => x.value === o.value), current = params[s.key] === o.value;
      o.input.checked = current;
      o.input.disabled = Boolean(c.disabled) && !current;
      o.label.classList.toggle('off', Boolean(c.disabled));
      o.small.textContent = c.disabled || c.note;
    }
  };
  return { root: el('fieldset', { className: 'field choice' }, legend, box), update };
}

/** The 13 shapes as pictures. The pictures are drawn the first time the Petals step opens. */
let shapeImages = null;
function shapeField() {
  const filter = { kind: 'all' };
  const kinds = el('div', { className: 'seg filter', role: 'group', ariaLabel: 'Show' }, ...[['all', `All ${SHAPE_LIST.length}`], ['leaf', 'Leaves'], ['tile', 'Full tiles']]
    .map(([kind, text]) => el('button', {
      type: 'button', textContent: text, onclick: () => { filter.kind = kind; update(); },
    })));
  const cards = SHAPE_LIST.map(shape => {
    const input = el('input', { type: 'radio', name: 'set-shape', value: shape.id });
    input.addEventListener('change', () => input.checked && setParams({ shape: shape.id, ...petalDefaults(), ...suggestedFor(shape.id) }));
    const img = el('img', { alt: '' });
    const label = el('label', { className: 'shape-card', title: shape.name }, input, img, el('span', { textContent: shape.name.split(',')[0] }));
    return { shape, input, img, label };
  });
  const grid = el('div', { className: 'shapes' }, ...cards.map(c => c.label));
  const update = () => {
    for (const [i, b] of [...kinds.children].entries()) b.setAttribute('aria-pressed', String(['all', 'leaf', 'tile'][i] === filter.kind));
    for (const c of cards) {
      c.input.checked = params.shape === c.shape.id;
      c.label.hidden = filter.kind !== 'all' && c.shape.kind !== filter.kind && !c.input.checked;
      if (shapeImages && !c.img.src) c.img.src = shapeImages[c.shape.id];
    }
  };
  return { root: el('fieldset', { className: 'field shape-field' }, el('legend', { textContent: 'Shape' }), kinds, grid), update };
}

/** A ring's shape, as a drop-down: thirteen shapes and "same" are too many to lay out as buttons. */
function selectField(s) {
  const id = `set-${s.key}`, select = el('select', { id }), label = el('label', { htmlFor: id });
  select.append(...choicesOf(s, params).map(c => el('option', { value: c.value, textContent: c.label })));
  select.addEventListener('change', () => setParams({ [s.key]: select.value }));
  const update = () => { select.value = params[s.key]; label.textContent = labelOf(s, params); };
  return { root: el('div', { className: 'field select' }, label, select), update };
}

function fieldFor(s) {
  if (s.key === 'shape') return shapeField();
  if (s.key.startsWith('shapeRing')) return selectField(s);
  if (s.type === 'choice') return choiceField(s, s.key === 'outline');
  if (s.type === 'bool') return boolField(s);
  return rangeField(s);
}

const TITLES = ['How big is the wall?', 'Pick a petal', 'How do the petals sit?', 'Check and print'];
const HELP = [
  'Every base is a 50 mm hexagon with one LED in it. Pick the outline and its size; the bases fill it.',
  'Every base gets a petal. Leaves sit on the base; full tiles cover it.',
  'How far the petals stand up from the wall, which way they point, and how much they differ.',
  'The parts are built and checked as you go. Choose how they print, then download.',
];
const VIEW_OF = [null, 'top', 'angle', 'angle', 'angle']; // where each step looks from
const seeds = []; // the seeds tried this visit, for Previous version

function buildPages() {
  for (let n = 1; n <= 4; n++) {
    const heading = el('h2', { id: `title-${n}`, tabIndex: -1, textContent: TITLES[n - 1] });
    const section = el('section', { className: 'page', id: `page-${n}`, hidden: true },
      heading, el('p', { className: 'help', textContent: HELP[n - 1] }), el('div', { className: 'step-notes', id: `notes-${n}` }));
    section.setAttribute('aria-labelledby', `title-${n}`);
    if (n === 4) section.append($('checks'));
    const more = el('div', { className: 'inner' });
    const moreBox = el('details', { className: 'more' }, el('summary', {}, el('span', { textContent: 'More settings' }), el('small', { id: `more-count-${n}` })), more);
    for (const s of settingsOf(n)) {
      const group = n === 2 && PETAL_GROUPS.find(([, keys]) => keys[0] === s.key);
      if (group) {
        const heading = el('h3', { className: 'group', textContent: group[0] });
        heading.dataset.keys = group[1].join(' ');
        section.append(heading);
      }
      const f = { setting: s, ...fieldFor(s) };
      fields.push(f);
      (s.more(params) ? more : section).append(f.root);
      f.home = () => (s.more(params) ? more : section);
      if (s.key === 'variation') section.append($('versions'));
      if (s.key === 'panelHeight') section.append(el('p', { className: 'readout', id: 'counts-1' }));
    }
    section.append(moreBox);
    if (n === 1) section.append($('looks'));
    if (n === 4) section.append($('downloads'), $('share'));
    $('pages').append(section);
  }
  $('looks-list').append(...Object.keys(LOOKS).map(name => el('button', {
    type: 'button', className: 'look-card', onclick: () => setParams(applyLook(params, name)),
  }, el('img', { alt: '' }), el('span', { textContent: name }))));
  $('steps').append(...STEP_NAMES.map((name, i) => el('li', {}, el('button', { type: 'button', onclick: () => go(i + 1, true) },
    el('span', { className: 'n', textContent: String(i + 1) }), el('span', { className: 'name' }, el('b', { textContent: name }), el('small'))))));
}

const stepSummary = (n, text) => { $('steps').children[n - 1].querySelector('small').textContent = text; };

/** Brings every control in line with the settings: values, words, what shows and what is allowed. */
function refresh() {
  for (const f of fields) {
    const shown = f.setting.show(params), home = f.home();
    if (f.root.parentNode !== home) home.append(f.root); // a shape's settings can move under More and back
    f.root.hidden = !shown;
    if (shown) f.update();
  }
  for (const h of document.querySelectorAll('h3.group')) // a heading shows while any of its settings does
    h.hidden = !h.dataset.keys.split(' ').some(k => fields.some(f => f.setting.key === k && !f.root.hidden && !f.setting.more(params)));
  for (let n = 1; n <= 4; n++) {
    const extra = settingsOf(n).filter(s => s.more(params) && s.show(params)).length;
    $(`more-count-${n}`).textContent = `${extra}`;
    $(`more-count-${n}`).closest('details').hidden = extra === 0;
    if (n < 4) stepSummary(n, summaryOf(n, params));
  }
  const lay = layout(params);
  $('counts-1').textContent = lay.error ? '' : `${plural(lay.bases.length, 'base')}, ${plural(lay.bases.length, 'LED')}`;
  const same = params.variation === 0;
  $('new-version').disabled = same;
  $('prev-version').disabled = same || !seeds.length;
  $('versions-note').textContent = same ? 'Raise Variety to try other versions of this design.' : `Version ${seeds.length + 1} of the ones you tried.`;
  $('undo').disabled = !undo.canUndo();
  $('redo').disabled = !undo.canRedo();
  if (page === 2) showCloseUp();
}

// The close-up of one petal, on the Petals step. Drawn a moment after the petal settings stop changing.
let closeUpTimer = 0, closeUpOf = '';
function showCloseUp() {
  clearTimeout(closeUpTimer);
  closeUpTimer = setTimeout(() => {
    const key = JSON.stringify(PETAL_KEYS.map(k => params[k]).concat(params.shape, params.tiltRim, params.rimSize));
    if (key === closeUpOf) return;
    closeUpOf = key;
    $('closeup').querySelector('img').src = petalPicture(params);
  }, 120);
}

/** Opens step `n`; `moved`: the user asked, so the view and focus follow. */
function go(n, moved = false) {
  page = n;
  sessionStorage.setItem('petal-wall-step', String(n));
  for (let k = 1; k <= 4; k++) {
    $(`page-${k}`).hidden = k !== n;
    const item = $('steps').children[k - 1];
    if (k === n) item.querySelector('button').setAttribute('aria-current', 'step');
    else item.querySelector('button').removeAttribute('aria-current');
  }
  if (n === 2 && !shapeImages) shapeImages = shapePictures(SHAPE_LIST.map(s => s.id));
  $('closeup').hidden = n !== 2;
  $('back').disabled = n === 1;
  $('next').hidden = n === 4;
  $('next').textContent = n < 4 ? `Next: ${STEP_NAMES[n].toLowerCase()}` : '';
  refresh();
  showStatus();
  $('pages').scrollTop = 0;
  if (moved) {
    $(`title-${n}`).focus();
    if (VIEW_OF[n]) lookFrom(VIEW_OF[n]);
  }
}

buildPages();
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
$('back').onclick = () => go(Math.max(1, page - 1), true);
$('next').onclick = () => go(Math.min(4, page + 1), true);
function stepBack() {
  const before = undo.undo(snapshot());
  if (before) setParams(before, { record: false });
}
function stepAhead() {
  const after = undo.redo(snapshot());
  if (after) setParams(after, { record: false });
}
$('undo').onclick = stepBack;
$('redo').onclick = stepAhead;
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'z' && e.key.toLowerCase() !== 'y') return;
  if (e.target.closest?.('input[type="color"], select, textarea')) return;
  e.preventDefault();
  if (e.key.toLowerCase() === 'y' || e.shiftKey) stepAhead(); else stepBack();
});
$('new-version').onclick = () => {
  seeds.push(params.seed);
  setParams({ seed: Math.floor(Math.random() * 1000000) });
};
$('prev-version').onclick = () => seeds.length && setParams({ seed: seeds.pop() });
$('explode').onclick = () => setExploded(!exploded);
for (const button of document.querySelectorAll('[data-look]')) button.onclick = () => lookFrom(button.dataset.look);
$('overhangs').onclick = () => {
  steep.visible = !steep.visible;
  $('overhangs').setAttribute('aria-pressed', String(steep.visible));
  $('overhangs').textContent = steep.visible ? 'Hide overhangs' : 'Show overhangs';
  draw();
};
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

// A shared link opens on Check and print, ready to download; a reload stays on its step.
const stored = Number(sessionStorage.getItem('petal-wall-step'));
go(stored >= 1 && stored <= 4 ? stored : new URLSearchParams(location.hash.slice(1)).size > 1 ? 4 : 1);
showDraft(); // something to look at while the first build runs
regenerate();
// A picture of each look, drawn one at a time once the page is up, so it opens no slower.
const lookCards = [...$('looks-list').children];
const drawLooks = (i = 0) => i < lookCards.length && setTimeout(() => {
  lookCards[i].querySelector('img').src = wallPicture(applyLook(defaults(), Object.keys(LOOKS)[i]), 200, 140);
  drawLooks(i + 1);
}, i ? 30 : 400);
drawLooks();
