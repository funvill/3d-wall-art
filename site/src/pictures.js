// Still pictures of single petals: one of each shape for the shape cards, and a close-up of the petal as set.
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
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8f96', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(-60, 80, 120);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  camera.up.set(0, 0, 1);
  return { renderer, scene, look, camera };
}

const toGeometry = ({ positions, indices }) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.computeVertexNormals();
  return g;
};

/** One rim tile of a one-ring hexagon with settings `p`, on its foot, as a PNG data URL `size` pixels square. */
function draw(p, size) {
  kit ??= setup();
  const { renderer, scene, look, camera } = kit;
  renderer.setSize(size, size);
  const plan = petalPlan(p, layout(p))[2]; // a tile of the rim, leaning to +x
  const group = new THREE.Group();
  const foot = new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2).toNonIndexed();
  const across = (p.hexSize - 2 * FOOT_GAP) / Math.sqrt(3);
  foot.scale(across, across, FOOT_T).translate(0, 0, FOOT_T / 2);
  foot.computeVertexNormals();
  for (const geometry of [foot, ...draftPetals(p, plan).map(toGeometry)]) group.add(new THREE.Mesh(geometry, look));
  scene.add(group);
  const box = new THREE.Box3().setFromObject(group), middle = box.getCenter(new THREE.Vector3());
  const reach = box.getSize(new THREE.Vector3()).length();
  camera.position.copy(middle).add(new THREE.Vector3(-0.45, -0.75, 1).setLength(1.7 * reach));
  camera.lookAt(middle);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL();
  scene.remove(group);
  group.traverse(o => o.geometry?.dispose());
  return url;
}

/** A picture of each shape, with its suggested settings, keyed by shape id. */
export const shapePictures = ids => Object.fromEntries(ids.map(id => [id, draw({ ...defaults(), shape: id }, 150)]));

/** One rim petal with the petal settings of `params`, close up. Layout settings that would change it are left out. */
export const petalPicture = params =>
  draw({ ...params, outline: 'hex', rings: 1, hollow: 0, variation: 0, lean: 'out', twist: 0, turn: 0 }, 240);
