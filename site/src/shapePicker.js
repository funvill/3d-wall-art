// The shape control as pictures: one small view of a tile in each shape, made once, the first time it opens.
import * as THREE from 'three';
import { defaults } from './params.js';
import { layout } from './hexgrid.js';
import { petalPlan } from './pose.js';
import { draftPetals } from './petal.js';
import { FOOT_T, FOOT_GAP } from './constants.js';

const SIZE = 150; // pixels

function pictures(shapes) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  const scene = new THREE.Scene(), look = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.7 });
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8f96', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(-60, 80, 120);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  camera.up.set(0, 0, 1);
  const out = {};
  for (const [name, shape] of shapes) {
    const p = { ...defaults(), shape }, plan = petalPlan(p, layout(p))[2]; // a tile of the rim, leaning to +x
    const group = new THREE.Group();
    const foot = new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2).toNonIndexed();
    const across = (p.hexSize - 2 * FOOT_GAP) / Math.sqrt(3);
    foot.scale(across, across, FOOT_T).translate(0, 0, FOOT_T / 2);
    foot.computeVertexNormals();
    for (const geometry of [foot, ...draftPetals(p, plan).map(({ positions, indices }) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setIndex(new THREE.BufferAttribute(indices, 1));
      g.computeVertexNormals();
      return g;
    })]) group.add(new THREE.Mesh(geometry, look));
    scene.add(group);
    const box = new THREE.Box3().setFromObject(group), middle = box.getCenter(new THREE.Vector3());
    const reach = box.getSize(new THREE.Vector3()).length();
    camera.position.copy(middle).add(new THREE.Vector3(-0.45, -0.75, 1).setLength(1.7 * reach));
    camera.lookAt(middle);
    renderer.render(scene, camera);
    out[shape] = renderer.domElement.toDataURL();
    scene.remove(group);
    group.traverse(o => o.geometry?.dispose());
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

/** Puts a button showing the chosen shape in place of the list; it opens a grid of pictures. */
export function shapePicker(controller, names, choose) {
  const shapes = Object.entries(names);
  const nameOf = shape => shapes.find(([, s]) => s === shape)?.[0] ?? shape;
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'shape-button' });
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  const grid = Object.assign(document.createElement('div'), { className: 'shape-grid', hidden: true });
  grid.setAttribute('role', 'listbox');
  grid.setAttribute('aria-label', 'Shapes');
  controller.$widget.replaceChildren(button);
  controller.domElement.after(grid);

  let made = null;
  const show = open => {
    grid.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (!open) return;
    made ??= pictures(shapes);
    grid.replaceChildren(...shapes.map(([name, shape]) => {
      const card = Object.assign(document.createElement('button'), { type: 'button', className: 'shape-card', title: name });
      card.setAttribute('role', 'option');
      card.setAttribute('aria-selected', String(shape === controller.getValue()));
      card.append(Object.assign(document.createElement('img'), { src: made[shape], alt: '' }), name);
      card.onclick = () => { show(false); choose(shape); button.focus(); };
      return card;
    }));
    grid.querySelector('[aria-selected="true"]')?.focus();
  };
  button.onclick = () => show(grid.hidden);
  grid.addEventListener('keydown', e => { if (e.key === 'Escape') { show(false); button.focus(); } });
  document.addEventListener('pointerdown', e => {
    if (!grid.hidden && !grid.contains(e.target) && e.target !== button) show(false);
  });
  return { update: () => { button.textContent = `${nameOf(controller.getValue())} ▾`; } };
}
