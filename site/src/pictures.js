// Still pictures: one petal of each shape for the shape cards, a close-up of the petal as set, and each look as a whole wall.
// One small renderer of its own, made the first time a picture is asked for and kept for the next.
import * as THREE from 'three';
import { defaults } from './params.js';
import { layout } from './hexgrid.js';
import { petalPlan } from './pose.js';
import { draftPetals } from './petal.js';
import { FOOT_T, FOOT_GAP } from './constants.js';

let kit = null;
function setup() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const scene = new THREE.Scene(), look = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.7 });
  const plate = new THREE.MeshStandardMaterial({ color: '#b9bec5', roughness: 0.8 });
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8f96', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(-60, 80, 120);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  camera.up.set(0, 0, 1);
  return { renderer, scene, look, plate, camera };
}

const toGeometry = ({ positions, indices }) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.computeVertexNormals();
  return g;
};

/** A hexagonal prism `across` corners-to-centre, `high` tall, standing on z = 0, as the feet and bases are drawn. */
function hexPrism(across, high) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2).toNonIndexed();
  g.scale(across, across, high).translate(0, 0, high / 2);
  g.computeVertexNormals();
  return g;
}

/** Photographs `group` from direction `from`, fitted to a `width` x `height` picture, as a PNG data URL. */
function snap(group, width, height, from, room = 1.7) {
  kit ??= setup();
  const { renderer, scene, camera } = kit;
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  scene.add(group);
  const box = new THREE.Box3().setFromObject(group), middle = box.getCenter(new THREE.Vector3());
  const reach = box.getSize(new THREE.Vector3()).length();
  camera.position.copy(middle).add(new THREE.Vector3(...from).setLength(room * reach));
  camera.lookAt(middle);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL();
  scene.remove(group);
  group.traverse(o => o.geometry?.dispose());
  return url;
}

/** One rim tile of a one-ring hexagon with settings `p`, on its foot, as a PNG data URL `size` pixels square. */
function draw(p, size) {
  kit ??= setup();
  const plan = petalPlan(p, layout(p))[2]; // a tile of the rim, leaning to +x
  const group = new THREE.Group();
  const foot = hexPrism((p.hexSize - 2 * FOOT_GAP) / Math.sqrt(3), FOOT_T);
  for (const geometry of [foot, ...draftPetals(p, plan).map(toGeometry)]) group.add(new THREE.Mesh(geometry, kit.look));
  return snap(group, size, size, [-0.45, -0.75, 1]);
}

/** The whole wall of settings `p`, bases and petals, from 45 degrees below, as a `width` x `height` PNG data URL. */
export function wallPicture(p, width, height) {
  kit ??= setup();
  const lay = layout(p);
  if (lay.error) return '';
  const group = new THREE.Group(), base = hexPrism((p.hexSize - 0.2) / Math.sqrt(3), p.depth);
  petalPlan(p, lay).forEach((plan, i) => {
    const b = new THREE.Mesh(i ? base.clone() : base, kit.plate);
    b.position.set(plan.x, plan.y, 0);
    group.add(b);
    for (const geometry of draftPetals(p, plan).map(toGeometry)) {
      const petal = new THREE.Mesh(geometry, kit.look);
      petal.position.set(plan.x, plan.y, p.depth);
      group.add(petal);
    }
  });
  return snap(group, width, height, [0, -1, 1.1], 1.2);
}

/** A picture of each shape, with its suggested settings, keyed by shape id. */
export const shapePictures = ids => Object.fromEntries(ids.map(id => [id, draw({ ...defaults(), shape: id }, 150)]));

/** One rim petal with the petal settings of `params`, close up. Layout settings that would change it are left out. */
export const petalPicture = params => draw({
  ...params, outline: 'hex', rings: 1, hollow: 0, variation: 0, lean: 'out', twist: 0, turn: 0,
  ...Object.fromEntries(Array.from({ length: 7 }, (_, ring) => [`shapeRing${ring}`, 'same'])), // the main shape
}, 240);
