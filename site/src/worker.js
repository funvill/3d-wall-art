// Runs the jobs of tasks.js away from the page, so the page never freezes.
import { createKernel } from './kernel.js';
import { TASKS } from './tasks.js';

const WASM_URL = new URL('../vendor/manifold.wasm', import.meta.url).href;
const NO_KERNEL = ['zip', 'scene', 'shade'];
let kernel = null, round = -1; // a fresh kernel per design, because solids are never freed one by one

/** Buffers inside a result, to hand over instead of copying. */
function buffers(value, found = new Set()) {
  if (ArrayBuffer.isView(value)) found.add(value.buffer);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) buffers(v, found);
  return found;
}

let queue = Promise.resolve();
onmessage = ({ data: { id, kind, data } }) => {
  queue = queue.then(async () => {
    try {
      if (!NO_KERNEL.includes(kind) && data.round !== round) {
        kernel = await createKernel(WASM_URL);
        round = data.round;
      }
      const result = TASKS[kind](kernel, data);
      postMessage({ id, result }, [...buffers(result)]);
    } catch (error) {
      console.error(error);
      round = -1; // the kernel may have run out of memory
      postMessage({ id, error: error.message, stack: error.stack }); // the stack goes into a copied error report
    }
  });
};
