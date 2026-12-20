// Before publishing: adds ?v=<tag> to every link between the site's own files, in place, so a browser
// that cached one release never runs its scripts with another's. Each release's files then have
// addresses of their own. Run on the copy being published, never on the source:
//   node tools/stamp.mjs site <tag>
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const LOCAL = String.raw`\.{1,2}\/[^'"?#\s]+`; // ./x.js or ../vendor/x.wasm, not yet stamped

/** One file's text with its links stamped. `kind`: 'js' or 'html'. */
export function stamp(text, tag, kind) {
  const v = `?v=${encodeURIComponent(tag)}`;
  if (kind === 'js') return text
    .replace(new RegExp(String.raw`(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\bnew URL\(\s*)(['"])(${LOCAL})\2`, 'g'), `$1$2$3${v}$2`);
  return text
    .replace(/(<script\b[^>]*\bsrc=")([^"?:]+)"/g, `$1$2${v}"`)
    .replace(/(<link\b[^>]*\bhref=")([^"?:]+\.css)"/g, `$1$2${v}"`)
    .replace(/(<script type="importmap">)([\s\S]*?)(<\/script>)/, (_, a, map, b) =>
      a + map.replace(new RegExp(String.raw`:\s*"(${LOCAL})"`, 'g'), (m, path) => m.replace(path, path + v)) + b);
}

async function* filesIn(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* filesIn(path);
    else if (/\.(js|html)$/.test(entry.name)) yield path;
  }
}

if (process.argv[1]?.endsWith('stamp.mjs')) {
  const [dir, tag] = process.argv.slice(2);
  if (!dir || !tag) throw new Error('usage: node tools/stamp.mjs <site folder> <tag>');
  let count = 0;
  for await (const path of filesIn(dir)) {
    const text = await readFile(path, 'utf8'), out = stamp(text, tag, path.endsWith('.html') ? 'html' : 'js');
    if (out !== text) { await writeFile(path, out); count++; }
  }
  console.log(`stamped ${count} files with ?v=${tag}`);
}
