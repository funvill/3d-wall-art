// Loads the Manifold geometry kernel and reads solids back out of it.
let shared = null;
const compiled = new Map(); // wasm URL -> Promise<WebAssembly.Module>

/**
 * A fresh kernel with its own memory. Solids are never freed one by one, so the
 * page drops a whole kernel, and everything built with it, per redesign.
 */
export async function createKernel(wasmUrl) {
  // By address in the browser: workers have no import map.
  const { default: Module } = await import(wasmUrl ? new URL('../vendor/manifold.js', import.meta.url).href : 'manifold-3d');
  const options = {};
  if (wasmUrl) {
    // Compile once, from bytes, so any static host works whatever type it sends.
    if (!compiled.has(wasmUrl))
      compiled.set(wasmUrl, fetch(wasmUrl).then(r => {
        if (!r.ok) throw new Error(`Could not load ${wasmUrl} (${r.status})`);
        return r.arrayBuffer();
      }).then(bytes => WebAssembly.compile(bytes)));
    const module = await compiled.get(wasmUrl);
    options.instantiateWasm = (imports, done) => {
      WebAssembly.instantiate(module, imports).then(instance => done(instance, module));
      return {};
    };
  }
  const wasm = await Module(options);
  wasm.setup();
  return wasm;
}

/** One kernel shared by every caller. */
export const loadKernel = wasmUrl => (shared ??= createKernel(wasmUrl));

export function toTriangles(solid) {
  const { numProp, vertProperties, triVerts } = solid.getMesh();
  const count = vertProperties.length / numProp;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++)
    for (let k = 0; k < 3; k++) positions[i * 3 + k] = vertProperties[i * numProp + k];
  return { positions, indices: new Uint32Array(triVerts) };
}

export function checkSolid(solid) {
  const status = solid.status();
  const volume = solid.volume();
  const { min, max } = solid.boundingBox();
  return {
    ok: status === 'NoError' && volume > 0,
    status, volume, genus: solid.genus(), min: [...min], max: [...max],
  };
}
