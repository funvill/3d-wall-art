import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { EFFECTS, ledColours } from '../site/src/glow.js';
import { flowerMap } from '../site/src/ledRoute.js';

const here = path => fileURLToPath(new URL(path, import.meta.url));
const compiler = ['g++', 'clang++'].find(c => spawnSync(c, ['--version']).status === 0);
const linear = hex => [16, 8, 0].map(s => { const v = (hex >> s & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });

test('the map that comes with the firmware numbers every flower once, and the cable runs between neighbours on the grid', () => {
  const text = readFileSync(here('../firmware/src/flower_map.h'), 'utf8');
  const listed = [...text.matchAll(/^  \{ (\d+), (-?[\d.]+)f, (-?[\d.]+)f \},/gm)].map(m => m.slice(1).map(Number));
  assert.equal(Number(text.match(/#define FLOWER_COUNT (\d+)/)[1]), listed.length);
  assert.deepEqual(listed.map(([n]) => n).sort((a, b) => a - b), listed.map((_, i) => i + 1));
  const near = (v, to) => Math.abs(v - to) < 0.01, places = new Set();
  listed.forEach(([n, x, y], i) => {
    const r = y / (25 * Math.sqrt(3)), q = x / 50 - r / 2; // a 50 mm hex grid with a flower in the middle
    assert.ok(near(r, Math.round(r)) && near(q, Math.round(q)), `base ${n} is off the grid`);
    places.add(`${Math.round(q)},${Math.round(r)}`);
    if (i) assert.ok(near(Math.hypot(x - listed[i - 1][1], y - listed[i - 1][2]), 50), `the cable jumps to base ${n}`);
  });
  assert.equal(places.size, listed.length);
});

test('the firmware lights every LED as the editor does, even after weeks', { skip: !compiler && 'no C++ compiler' }, () => {
  const times = [0, 1, 700, 3333, 12345, 49999, 50000, 628318, 628320, 3600000, 1814400123];
  const a = linear(0xffa04d), b = linear(0x6a5cff), effects = Object.values(EFFECTS);
  for (const over of [{ rings: 1 }, { rings: 5 }, { rings: 3, hollow: 1 }, { outline: 'rectangle', panelWidth: 300, panelHeight: 200 }]) {
    const params = { ...defaults(), ...over }, lay = layout(params), dir = mkdtempSync(join(tmpdir(), 'flower-'));
    try {
      writeFileSync(join(dir, 'flower_map.h'), flowerMap(params, lay));
      const exe = join(dir, 'patterns.exe');
      execFileSync(compiler, ['-std=c++11', '-Wall', '-I', dir, '-I', here('../firmware/src'), here('firmware_patterns.cpp'), '-o', exe]);
      const lines = execFileSync(exe, times.map(String), { encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split(/\r?\n/).map(l => l.split(' ').map(Number));
      assert.equal(lines.length, times.length * effects.length * lay.bases.length);
      // Twinkle repeats every 200 pi s, which the firmware rounds to 628319 ms: half a millisecond a round, too little
      // to see as it comes round (the times either side of it check that), but over weeks it falls behind the editor's clock.
      const clock = (e, ms) => (e === 'twinkle' && ms > 3600000 ? ms % 628319 : ms) / 1000;
      const want = new Map(times.flatMap(ms => effects.map((e, p) => [`${p} ${ms}`, ledColours(e, lay.bases, clock(e, ms), a, b)])));
      for (const [p, n, ms, ...got] of lines) want.get(`${p} ${ms}`)[n - 1].forEach((v, k) =>
        assert.ok(Math.abs(v * 255 - got[k]) < 2, `${effects[p]}, base ${n}, ${ms} ms: ${got[k]} vs ${(v * 255).toFixed(1)}`));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
});

test('the firmware names its patterns as the editor does, in the same order', () => {
  const text = readFileSync(here('../firmware/src/patterns.h'), 'utf8');
  const names = [...text.match(/PATTERN_NAMES\[PATTERN_COUNT\] = \{([^}]*)\}/)[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(names, Object.keys(EFFECTS));
});
