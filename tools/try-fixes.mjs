// Tries each candidate fix on a design with problems, to see which advice actually helps.
// node tools/try-fixes.mjs '{"rings":2,"reach":2.5}'   (one design per run: the kernel runs out of memory on many)
import { loadKernel } from '../site/src/kernel.js';
import { defaults, sanitize } from '../site/src/params.js';
import { generate } from '../site/src/exporters.js';
import { printingLines } from '../site/src/printcheck.js';

const FIXES = {
  shorter: p => ({ reach: p.reach * 0.85 }),
  slimmer: p => ({ widthRatio: p.widthRatio - 0.15 }),
  upright: p => ({ tiltCentre: p.tiltCentre + 10, tiltRim: p.tiltRim + 10 }),
  flatter: p => ({ tiltCentre: p.tiltCentre - 10, tiltRim: p.tiltRim - 10 }),
  lessSpiral: p => ({ twist: p.twist / 2 }),
  lessVariety: p => ({ variation: p.variation / 2 }),
  smallerRim: p => ({ rimSize: p.rimSize * 0.8 }),
  outward: () => ({ lean: 'out' }),
};
const count = ({ clashes, insertion, printing }) => ({
  clash: clashes.pairs.length, base: clashes.baseHits.length, stuck: insertion.stuck.length,
  blocked: (insertion.blocked ?? []).length, print: printingLines(printing).problems.length, supports: printing.filter(r => r.overhang > 0).length,
});
const wasm = await loadKernel(), only = process.argv[3];
const p = sanitize({ ...defaults(), ...JSON.parse(process.argv[2]) }), before = count(generate(wasm, p).checks);
console.log(`${process.argv[2]}: ${JSON.stringify(before)}`);
if (only !== 'count') for (const [fix, patch] of Object.entries(FIXES)) {
  const q = sanitize({ ...p, ...patch(p) });
  if (JSON.stringify(q) === JSON.stringify(p)) continue;
  const after = count(generate(wasm, q).checks);
  console.log(`  ${fix.padEnd(12)} ${Object.keys(before).map(k => before[k] || after[k] ? `${k} ${before[k]}->${after[k]}` : '').filter(Boolean).join(', ')}`);
}
