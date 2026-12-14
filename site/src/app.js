// The page: 3D view, controls, status and downloads.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'lil-gui';
import { createKernel, toTriangles } from './kernel.js';
import { PARAM_DEFS, decodeHash, encodeHash, fromPreset, toPreset } from './params.js';
import { BED, CLEAT_T, FOOT_GAP, FOOT_T, PIN_D, PIN_IN_BASE, PIN_IN_PETAL, PIN_SPOTS } from './constants.js';
import { layout } from './hexgrid.js';
import { petalPlan } from './pose.js';
import { draftPetals } from './petal.js';
import { buildLed, LED_Z } from './led.js';
import { pinsInPlace } from './pin.js';
import { printingLines } from './printcheck.js';
import { EFFECTS } from './glow.js';
import { createLightView, LAMP_Z } from './lightView.js';
import { generate, buildFiles, zipFiles, problemLines } from './exporters.js';
import { buildTestPack } from './testpack.js';

const WASM_URL = new URL('../vendor/manifold.wasm', import.meta.url).href;
const $ = id => document.getElementById(id);
const pause = ms => new Promise(done => setTimeout(done, ms));

const FOLDERS = {
  Outline: { outline: 'Outline', rings: 'Rings', diameter: 'Diameter (mm)' },
  Base: { hexSize: 'Hex size (mm)', depth: 'Depth (mm)', numbers: 'Numbers on bases' },
  Petals: {
    shape: 'Shape', reach: 'Reach (x hex size)', widthRatio: 'Width (x length)', tipSharpness: 'Tip sharpness',
    ridgeCup: 'Ridge or cup depth', tipCurl: 'Tip curl', thickness: 'Thickness (mm)',
  },
  Layout: {
    twist: 'Spiral twist (°)', blendSize: 'Centre petal size', tiltCentre: 'Tilt at centre (°)', tiltRim: 'Tilt at rim (°)',
    ringCount: 'Petals on inner bases', extraReach: 'Inner rings', seed: 'Seed',
  },
  Printing: { minWall: 'Minimum wall (mm)', clearance: 'Fit clearance (mm)', ledHole: 'LED hole (mm)' },
};
const STEPS = {
  diameter: 5, hexSize: 1, depth: 1, reach: 0.05, widthRatio: 0.01, tipSharpness: 0.05, ridgeCup: 0.05, tipCurl: 0.05,
  thickness: 0.1, blendSize: 0.05, tiltCentre: 1, tiltRim: 1, twist: 1, minWall: 0.1, clearance: 0.01, ledHole: 0.1,
};

const params = decodeHash(location.hash);
let model = null, kernel = null, files = null;
let revision = 0, built = -1; // settings changes made, and the one last built in full

// ---------- 3D view ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
$('view').append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9dbde');
const camera = new THREE.PerspectiveCamera(35, 1, 1, 10000);
const orbit = new OrbitControls(camera, renderer.domElement);
const sky = new THREE.HemisphereLight('#ffffff', '#8d939c', 1.3);
scene.add(sky);
const sun = new THREE.DirectionalLight('#ffffff', 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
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
const SHADE_STEP = 5; // mm between the points where LED shadows are worked out
const red = new THREE.MeshStandardMaterial({ color: '#d8392b', roughness: 0.75 });
const sketch = new THREE.MeshStandardMaterial({ color: '#dfe8f2', roughness: 0.9 }); // drafts look bluish
const resin = new THREE.MeshStandardMaterial({ color: '#8fb8a0', roughness: 0.3 });
const glow = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#000000' });
const orange = new THREE.MeshBasicMaterial({ color: '#e8730c', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const parts = new THREE.Group(), petals = new THREE.Group(), steep = new THREE.Group();
steep.visible = false;
scene.add(parts);

const draw = () => renderer.render(scene, camera);

/** Dims everything except the LEDs: 1 is a bright room, 0 is dark. */
const ROOM = { sky: sky.intensity, sun: sun.intensity, lamp: lamp.intensity, backdrop: scene.background.clone() };
function setRoom(level) {
  sky.intensity = ROOM.sky * level;
  sun.intensity = ROOM.sun * level;
  lamp.intensity = ROOM.lamp * level;
  scene.background.copy(ROOM.backdrop).multiplyScalar(level);
}
const lightView = createLightView({ draw, room: setRoom });
const lights = { on: true, effect: 'solid', colour: '#ffa04d', second: '#6a5cff', brightness: 1, room: 0.1 };
orbit.addEventListener('change', draw);
new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = $('view');
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  draw();
}).observe($('view'));

function toGeometry(solid) {
  const { numProp, vertProperties: v, triVerts } = solid.calculateNormals(40).getMesh();
  const buffer = new THREE.InterleavedBuffer(new Float32Array(v), numProp);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(buffer, 3, 0));
  geometry.setAttribute('normal', new THREE.InterleavedBufferAttribute(buffer, 3, 3));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(triVerts), 1));
  return geometry;
}

const meshGeometry = ({ positions, indices }) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
};
function hexGeometry(across, height) { // standing on z = 0, corners pointing up and down the wall
  const geometry = new THREE.CylinderGeometry(across / Math.sqrt(3), across / Math.sqrt(3), height, 6)
    .rotateX(Math.PI / 2).translate(0, 0, height / 2).toNonIndexed();
  geometry.computeVertexNormals(); // flat sides
  return geometry;
}

function clearParts(lay) {
  for (const group of [parts, petals, steep]) {
    group.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    group.clear();
  }
  parts.add(petals, steep);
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

function setAmount(value) {
  amount = value;
  lightView.setApart(amount);
  for (const group of [parts, petals, steep])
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

function setExploded(on) {
  exploded = on;
  $('explode').setAttribute('aria-pressed', String(on));
  $('explode').textContent = on ? 'Put together' : 'Explode';
  const from = amount, to = on ? 1 : 0;
  const start = { position: camera.position.clone(), target: orbit.target.clone() };
  if (on) savedView = start;
  // Look from the side, so the layers show one behind the other.
  const middle = new THREE.Vector3(0, 0, 0.6 * LIFT.petal * params.hexSize);
  const end = on
    ? { position: new THREE.Vector3(0.75, -0.45, 0.65).setLength(1.2 * fitDistance(radius * (1 + SPREAD))).add(middle), target: middle }
    : savedView;
  light(on ? radius * (1 + SPREAD) : radius);
  const began = performance.now(), turn = ++moving;
  const time = matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden ? 0 : 600;
  const step = () => {
    if (turn !== moving) return;
    const t = time ? Math.min(1, (performance.now() - began) / time) : 1, ease = t * t * (3 - 2 * t);
    setAmount(from + (to - from) * ease);
    camera.position.lerpVectors(start.position, end.position, ease);
    orbit.target.lerpVectors(start.target, end.target, ease);
    orbit.update();
    draw();
    if (t < 1) requestAnimationFrame(step);
  };
  step();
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
function placeLed(x, y, depth, index) {
  if (!ledShape) return;
  const away = awayFrom('led', x, y, params.hexSize), { material, sprite } = lightView.lens(glow, index);
  for (const [geometry, look] of [[ledShape.body, resin], [ledShape.lens, material]])
    place(parts, geometry.clone(), look, [x, y, depth + LED_Z], away);
  sprite.userData = { home: new THREE.Vector3(x, y, depth + LAMP_Z), away: new THREE.Vector3(...away) };
  parts.add(sprite);
}

/** The finished solids, exactly as they will print. */
function showModel() {
  clearParts(model.lay);
  if (!model.error) {
    const { lay, plans, pieces, checks, base, cleat, params: { hexSize: A, depth } } = model;
    const flagged = new Set([
      ...checks.clashes.pairs.flatMap(p => [p.a, p.b]),
      ...checks.clashes.baseHits.map(h => h.petal),
      ...checks.insertion.stuck,
    ]);
    const baseShape = toGeometry(base), pinShape = toGeometry(pinsInPlace(kernel));
    if (!ledShape) {
      const { body, lens } = buildLed(kernel);
      ledShape = { body: toGeometry(body), lens: toGeometry(lens) };
    }
    const shaded = []; // petal pieces, for working out the LED shadows
    const steepFaces = new Map(checks.printing.map(r => [r.name, r.faces]));
    plans.forEach(({ n, x, y }, i) => {
      const home = [x, y, depth];
      place(parts, baseShape, lightView.lit(white, baseShape, { x, y, front: depth, when: 'uncovered' }), [x, y, 0], awayFrom('base', x, y, A));
      place(parts, pinShape, white, home, awayFrom('pin', x, y, A));
      placeLed(x, y, depth, i);
      const geometry = toGeometry(pieces[i].print.refineToLength(SHADE_STEP));
      const material = lightView.lit(flagged.has(n) ? red : white, geometry, { x, y });
      place(petals, geometry, material, home, awayFrom('petal', x, y, A));
      shaded.push({ geometry, material, mesh: toTriangles(pieces[i].print), x, y });
      if (steepFaces.get(n).length) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(steepFaces.get(n), 3));
        place(steep, geometry, orange, home, awayFrom('petal', x, y, A));
      }
    });
    for (const kind of ['panel', 'wall'])
      for (const strip of cleat[kind]) {
        const { min, max } = strip.boundingBox();
        place(parts, toGeometry(strip), white, [0, 0, -CLEAT_T], awayFrom(kind, (min[0] + max[0]) / 2, 0, A));
      }
    frame(outlineRadius(lay, A));
    setAmount(amount);
    lightView.castShadows(shaded);
  }
  draw();
}

/** A quick sketch of the current settings: petal shapes and plain blocks, nothing cut or checked. */
function showDraft() {
  const lay = layout(params);
  clearParts(lay);
  if (!lay.error) {
    const { hexSize: A, depth } = params;
    const baseShape = hexGeometry(A - 0.2, depth), footShape = hexGeometry(A - 2 * FOOT_GAP, FOOT_T);
    const pinShape = new THREE.CylinderGeometry(PIN_D / 2, PIN_D / 2, PIN_IN_BASE + PIN_IN_PETAL, 24)
      .rotateX(Math.PI / 2).translate(0, 0, (PIN_IN_PETAL - PIN_IN_BASE) / 2);
    petalPlan(params, lay).forEach((plan, i) => {
      const { x, y } = plan, home = [x, y, depth];
      place(parts, baseShape, lightView.lit(sketch, baseShape, { x, y, front: depth, when: 'uncovered' }), [x, y, 0], awayFrom('base', x, y, A));
      for (const [px, py] of PIN_SPOTS)
        place(parts, pinShape, sketch, [x + px, y + py, depth], awayFrom('pin', x, y, A));
      placeLed(x, y, depth, i);
      for (const geometry of [footShape, ...draftPetals(params, plan).map(meshGeometry)])
        place(petals, geometry, lightView.lit(sketch, geometry, { x, y }), home, awayFrom('petal', x, y, A));
    });
    frame(outlineRadius(lay, A));
    setAmount(amount);
  }
  draw();
  $('status').replaceChildren(lay.error ? note('bad', lay.error) : note('info', 'Draft, not checked',
    [`${lay.bases.length} bases. Press Apply to build the real parts, check them and download.`]));
}

// ---------- status ----------
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const note = (kind, title, lines = []) => el('div', { className: `note ${kind}` },
  el('p', { textContent: `${{ good: '✓', info: '✎' }[kind] ?? '⚠'} ${title}` }),
  ...(lines.length ? [el('ul', {}, ...lines.map(l => el('li', { textContent: l })))] : []));

function showStatus() {
  if (model.error) return $('status').replaceChildren(note('bad', model.error));
  const lines = problemLines(model.checks);
  const { pairs, baseHits } = model.checks.clashes;
  const { supports } = printingLines(model.checks.printing);
  const title = lines.length === 1 ? '1 problem' : `${lines.length} problems`;
  $('status').replaceChildren(
    el('p', { className: 'counts', textContent: `${model.lay.bases.length} bases, ${model.plans.length} petal pieces, ${2 * model.plans.length} pins, ${model.plans.length} LEDs` }),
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

async function busy(text, work) {
  $('busy').textContent = text;
  $('busy').hidden = false;
  await pause(30); // let the message paint before the page blocks
  try {
    await work();
  } finally {
    $('busy').hidden = true;
  }
}

async function regenerate() {
  if (running || built === revision) return;
  running = true;
  updateButtons();
  const building = revision;
  try {
    await busy('Building and checking…', async () => {
      kernel = await createKernel(WASM_URL);
      model = generate(kernel, params);
      files = null;
    });
  } catch (error) {
    console.error(error);
    model = { error: `Could not build this design: ${error.message}` };
  }
  built = building;
  running = false;
  if (revision === built) { // otherwise a newer draft is already on screen
    showModel();
    showStatus();
    $('parts').open = false;
  }
  updateButtons();
}

let timer = 0, drafting = false;
function changed() {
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
  const { on, effect, colour, second, brightness, room } = lights;
  secondColour.show(['blend', 'ripple', 'twinkle'].includes(effect));
  firstColour.show(effect !== 'rainbow');
  lightView.set({ on, effect, brightness, room, a: linear(colour), b: linear(second) });
  $('lights').setAttribute('aria-pressed', String(on));
  $('lights').textContent = on ? 'Turn lights off' : 'Turn lights on';
  draw();
}
const lightFolder = gui.addFolder('Lights (preview only)').onChange(applyLights);
lightFolder.add(lights, 'effect', EFFECTS).name('Effect');
const firstColour = lightFolder.addColor(lights, 'colour').name('Colour');
const secondColour = lightFolder.addColor(lights, 'second').name('Second colour');
lightFolder.add(lights, 'brightness', 0.1, 3, 0.1).name('LED brightness');
lightFolder.add(lights, 'room', 0, 1, 0.05).name('Room light');
applyLights();

const controls = new Map();
for (const [folderName, labels] of Object.entries(FOLDERS)) {
  const folder = gui.addFolder(folderName);
  for (const [key, label] of Object.entries(labels)) {
    const def = PARAM_DEFS.find(d => d.key === key);
    const control = def.type === 'choice' ? folder.add(params, key, def.choices)
      : def.type === 'bool' ? folder.add(params, key)
        : folder.add(params, key, def.min, def.max, STEPS[key] ?? 1);
    controls.set(key, control.name(label).onChange(() => { showOutlineSize(); changed(); }));
  }
}
function showOutlineSize() {
  controls.get('rings').show(params.outline === 'hex');
  controls.get('diameter').show(params.outline === 'round');
}
function setParams(next) {
  Object.assign(params, next);
  for (const c of controls.values()) c.updateDisplay();
  showOutlineSize();
  changed();
}
showOutlineSize();

// ---------- buttons ----------
function save(name, data, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([data], { type }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const getFiles = () => (files ??= buildFiles(kernel, model));
function okToDownload() {
  const n = problemLines(model.checks).length;
  return n === 0 || confirm(`This design has ${n} ${n === 1 ? 'problem' : 'problems'}. Download anyway?`);
}
$('apply').onclick = regenerate;
$('explode').onclick = () => setExploded(!exploded);
$('overhangs').onclick = () => {
  steep.visible = !steep.visible;
  $('overhangs').setAttribute('aria-pressed', String(steep.visible));
  $('overhangs').textContent = steep.visible ? 'Hide overhangs' : 'Show overhangs';
  draw();
};
$('lights').onclick = () => { lights.on = !lights.on; applyLights(); };
$('variation').onclick = () => setParams({ seed: Math.floor(Math.random() * 1000000) });
$('hide').onclick = () => {
  petals.visible = !petals.visible;
  lightView.showPetals(petals.visible);
  $('hide').setAttribute('aria-pressed', String(!petals.visible));
  $('hide').textContent = petals.visible ? 'Hide petals' : 'Show petals';
  draw();
};
$('zip').onclick = () => ready() && okToDownload()
  && busy('Building files…', () => save('all_parts.zip', zipFiles(getFiles()), 'application/zip'));
$('testpack').onclick = () => ready()
  && busy('Building the test pack…', () => save('test_pack.zip', zipFiles(buildTestPack(kernel, model.params)), 'application/zip'));
$('parts').ontoggle = () => {
  if (!$('parts').open || !ready()) return;
  busy('Building files…', () => {
    $('parts').querySelector('ul').replaceChildren(...[...getFiles()].map(([name, data]) => el('li', {},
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
addEventListener('hashchange', () => setParams(decodeHash(location.hash)));

regenerate();
