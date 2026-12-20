import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { stamp } from '../tools/stamp.mjs';

const site = new URL('../site/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]);
const LINK = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\bnew URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g;

test('stamping: every link between the site\'s own files names the release, and nothing else changes', () => {
  const tag = '1.2.3-abc';
  for (const path of files(site).filter(p => p.endsWith('.js'))) {
    const text = readFileSync(path, 'utf8'), out = stamp(text, tag, 'js');
    const before = [...text.matchAll(LINK)].map(m => m[1]), after = [...out.matchAll(LINK)].map(m => m[1]);
    assert.deepEqual(after, before.map(p => `${p}?v=${tag}`), path);
    assert.equal(out.replaceAll(`?v=${tag}`, ''), text, `${path}: only links change`);
    assert.equal(stamp(out, tag, 'js'), out, `${path}: stamping twice changes nothing more`);
  }
  const html = readFileSync(join(site, 'index.html'), 'utf8'), out = stamp(html, tag, 'html');
  assert.match(out, /<script type="module" src="src\/app\.js\?v=1\.2\.3-abc"><\/script>/);
  assert.match(out, /<link rel="stylesheet" href="style\.css\?v=1\.2\.3-abc">/);
  assert.match(out, /"three": "\.\/vendor\/three\.module\.js\?v=1\.2\.3-abc"/);
  assert.match(out, /"three\/addons\/controls\/OrbitControls\.js": "\.\/vendor\/OrbitControls\.js\?v=/); // keys stay as they are
  assert.ok(out.includes('href="data:,"'), 'links to other sites and data stay');
  assert.equal(out.replaceAll(`?v=${tag}`, ''), html);
  const app = stamp(readFileSync(join(site, 'src/pool.js'), 'utf8'), tag, 'js');
  assert.match(app, /new URL\('\.\/worker\.js\?v=1\.2\.3-abc', import\.meta\.url\)/);
});
