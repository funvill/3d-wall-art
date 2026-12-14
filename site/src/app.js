// The page: 3D view, controls, status and downloads.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'lil-gui';
import { createKernel } from './kernel.js';
import { PARAM_DEFS, decodeHash, encodeHash, fromPreset, toPreset } from './params.js';
import { CLEAT_T } from './constants.js';
import { buildBase } from './base.js';
import { pinInPlace } from './pin.js';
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
    budCount: 'Petals on centre base', ringCount: 'Petals on inner bases', extraReach: 'Inner rings', seed: 'Seed',
  },
  Printing: { minWall: 'Minimum wall (mm)', clearance: 'Fit clearance (mm)' },
};
const STEPS = {
  diameter: 5, hexSize: 1, depth: 1, reach: 0.05, widthRatio: 0.01, tipSharpness: 0.05, ridgeCup: 0.05, tipCurl: 0.05,
  thickness: 0.1, blendSize: 0.05, tiltCentre: 1, tiltRim: 1, twist: 1, minWall: 0.1, clearance: 0.01,
};

const params = decodeHash(location.hash);
let model = null, kernel = null, files = null;
let revision = 0, shown = -1; // settings changes made, and the one on screen

// ---------- 3D view ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
$('view').append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9dbde');
const camera = new THREE.PerspectiveCamera(35, 1, 1, 10000);
const orbit = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight('#ffffff', '#8d939c', 1.3));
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
const red = new THREE.MeshStandardMaterial({ color: '#d8392b', roughness: 0.75 });
const parts = new THREE.Group(), petals = new THREE.Group();
scene.add(parts);

const draw = () => renderer.render(scene, camera);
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

const lit = mesh => Object.assign(mesh, { castShadow: true, receiveShadow: true });

function clearParts() {
  parts.traverse(o => { o.geometry?.dispose(); o.dispose?.(); });
  petals.clear();
  parts.clear();
}

let framed = 0;
function frame(radius) {
  sun.position.set(-0.9 * radius, 1.3 * radius, 2.6 * radius);
  Object.assign(sun.shadow.camera, { left: -2 * radius, right: 2 * radius, top: 2 * radius, bottom: -2 * radius, near: 1, far: 6 * radius });
  sun.shadow.camera.updateProjectionMatrix();
  if (framed === radius) return; // keep the user's view unless the outline changed
  framed = radius;
  const fit = radius / Math.sin(camera.fov * Math.PI / 360) / Math.min(1, camera.aspect);
  orbit.target.set(0, 0, 0);
  camera.position.set(0, 0, 1.25 * fit);
  orbit.update();
}

function showModel() {
  clearParts();
  if (!model.error) {
    const { lay, plans, pieces, checks } = model;
    const bases = lit(new THREE.InstancedMesh(toGeometry(buildBase(kernel, params, null)), white, lay.bases.length));
    lay.bases.forEach((b, i) => bases.setMatrixAt(i, new THREE.Matrix4().makeTranslation(b.x, b.y, 0)));
    const flagged = new Set([
      ...checks.clashes.pairs.flatMap(p => [p.a, p.b]),
      ...checks.clashes.baseHits.map(h => h.petal),
      ...checks.insertion.stuck,
    ]);
    const pinShapes = new Map([...model.pins.keys()].map(lift => [lift, toGeometry(pinInPlace(kernel, lift))]));
    plans.forEach((p, i) => {
      petals.add(lit(new THREE.Mesh(toGeometry(pieces[i].world), flagged.has(p.n) ? red : white)));
      const pin = lit(new THREE.Mesh(pinShapes.get(p.lift), white));
      pin.position.set(p.x, p.y, params.depth);
      petals.add(pin);
    });
    parts.add(bases, petals);
    frame(Math.max(...lay.bases.map(b => Math.hypot(b.x, b.y))) + params.hexSize);
  }
  draw();
}

// ---------- status ----------
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const note = (kind, title, lines = []) => el('div', { className: `note ${kind}` },
  el('p', { textContent: `${kind === 'good' ? '✓' : '⚠'} ${title}` }),
  ...(lines.length ? [el('ul', {}, ...lines.map(l => el('li', { textContent: l })))] : []));

function showStatus() {
  if (model.error) return $('status').replaceChildren(note('bad', model.error));
  const lines = problemLines(model.checks);
  const { pairs, baseHits } = model.checks.clashes;
  const title = lines.length === 1 ? '1 problem' : `${lines.length} problems`;
  $('status').replaceChildren(
    el('p', { className: 'counts', textContent: `${model.lay.bases.length} bases, ${model.plans.length} petal pieces, ${model.plans.length} pins` }),
    ...(pairs.length + baseHits.length === 0 ? [note('good', 'No clashes')] : []),
    ...(lines.length ? [note('bad', title, lines)] : []));
}

// ---------- generating ----------
let running = false;

/** Nothing can be downloaded unless the screen shows the current settings. */
const ready = () => !running && shown === revision && !model.error;
function updateButtons() {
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
  if (running) return; // the loop below picks up the newer settings
  running = true;
  updateButtons();
  while (shown !== revision) {
    const building = revision;
    try {
      await busy('Generating…', async () => {
        kernel = await createKernel(WASM_URL);
        model = generate(kernel, params);
        files = null;
        showModel();
      });
    } catch (error) {
      console.error(error);
      model = { error: `Could not build this design: ${error.message}` };
      clearParts();
      draw();
    }
    shown = building;
    showStatus();
    $('parts').open = false;
  }
  running = false;
  updateButtons();
}

let timer = 0;
function changed() {
  revision++;
  updateButtons();
  clearTimeout(timer);
  timer = setTimeout(() => {
    history.replaceState(null, '', encodeHash(params));
    regenerate();
  }, 300);
}

// ---------- controls ----------
const gui = new GUI({ container: $('controls'), title: 'Settings' });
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
$('variation').onclick = () => setParams({ seed: Math.floor(Math.random() * 1000000) });
$('hide').onclick = () => {
  petals.visible = !petals.visible;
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
