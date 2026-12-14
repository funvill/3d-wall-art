// Loads the Manifold geometry kernel and reads solids back out of it.
let cached = null;

export function loadKernel(wasmUrl) {
  cached ??= (async () => {
    const { default: Module } = await import('manifold-3d');
    const wasm = await Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
    wasm.setup();
    return wasm;
  })();
  return cached;
}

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
