// Copies the pinned libraries from node_modules into site/vendor/.
import { copyFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const files = {
  'three/build/three.module.js': 'three.module.js',
  'three/build/three.core.js': 'three.core.js',
  'three/examples/jsm/controls/OrbitControls.js': 'OrbitControls.js',
  'three/examples/jsm/libs/lil-gui.module.min.js': 'lil-gui.module.min.js',
  'manifold-3d/manifold.js': 'manifold.js',
  'manifold-3d/manifold.wasm': 'manifold.wasm',
  'fflate/esm/browser.js': 'fflate.js',
};
await mkdir(new URL('site/vendor/', root), { recursive: true });
for (const [from, to] of Object.entries(files))
  await copyFile(new URL(`node_modules/${from}`, root), new URL(`site/vendor/${to}`, root));
console.log(`vendored ${Object.keys(files).length} files`);
