import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../site/src/params.js';
import { basePieces, layout, rows } from '../site/src/hexgrid.js';
import { BED } from '../site/src/constants.js';
const near = (a, b) => Math.abs(a - b) < 1e-3;

test('one ring: positions, numbers, neighbours', () => {
  const { bases, maxRing, error } = layout(defaults());
  assert.equal(error, null); assert.equal(bases.length, 7); assert.equal(maxRing, 1);
  const want = [[0,0],[25,43.301],[50,0],[25,-43.301],[-25,-43.301],[-50,0],[-25,43.301]];
  want.forEach((w, i) => assert.ok(near(bases[i].x, w[0]) && near(bases[i].y, w[1]), `base ${i + 1}`));
  assert.deepEqual(bases[0].neighbours, [3, 2, 7, 6, 5, 4]);
  assert.deepEqual(bases[1].neighbours, [null, null, null, 7, 1, 3]);
});
test('ring counts', () => {
  for (const [rings, n] of [[2, 19], [3, 37], [4, 61], [5, 91]])
    assert.equal(layout({ ...defaults(), rings }).bases.length, n);
});
test('round outline', () => {
  assert.equal(layout({ ...defaults(), outline: 'round', diameter: 150, hexSize: 40 }).bases.length, 13);
  const one = layout({ ...defaults(), outline: 'round', diameter: 80, hexSize: 100 });
  assert.equal(one.bases.length, 1);
  assert.deepEqual(one.bases[0].neighbours, [null, null, null, null, null, null]);
  const big = layout({ ...defaults(), outline: 'round', diameter: 480, hexSize: 40 });
  assert.equal(big.bases.length, 0); assert.equal(big.error, 'Too many bases (max 99)');
});
test('rows', () => {
  assert.deepEqual(rows(layout(defaults()).bases).map(r => r.map(b => b.n)), [[7, 2], [6, 1, 3], [5, 4]]);
});
test('rectangle outline: centred, even on both sides, never too many bases', () => {
  const size = (panelWidth, panelHeight) => layout({ ...defaults(), outline: 'rectangle', panelWidth, panelHeight });
  const { bases } = size(300, 200);
  assert.ok(bases.every(b => Math.abs(b.x) <= 150 && Math.abs(b.y) <= 100));
  for (const b of bases) assert.ok(bases.some(o => near(o.x, -b.x) && near(o.y, -b.y)));
  assert.deepEqual(rows(bases).map(r => r.length), [7, 6, 7, 6, 7]);
  assert.equal(size(440, 100).error, null); assert.equal(size(100, 440).error, null);
  assert.equal(size(440, 440).error, null);
});

test('base pieces: every base in one piece, each piece touching and small enough for the bed', () => {
  const A = 50, H = A * 2 / Math.sqrt(3), PEGS = 3; // a hex is 50 across the flats, 57.7 corner to corner; pegs stand out 1.5 each side
  for (const over of [{ rings: 2 }, { rings: 5 }, { outline: 'round', diameter: 320 }, { outline: 'rectangle', panelWidth: 360, panelHeight: 260 }]) {
    const lay = layout({ ...defaults(), ...over }), byN = new Map(lay.bases.map(b => [b.n, b]));
    assert.deepEqual(basePieces(lay, 'single'), lay.bases.map(b => [b.n]));
    for (const mode of ['rows', 'clusters']) {
      const pieces = basePieces(lay, mode), all = pieces.flat().sort((a, b) => a - b);
      assert.deepEqual(all, lay.bases.map(b => b.n), `${mode} ${JSON.stringify(over)}`);
      for (const piece of pieces) {
        assert.ok(piece.length <= (mode === 'rows' ? 4 : 7));
        const seen = new Set([piece[0]]), todo = [piece[0]];
        while (todo.length) for (const m of byN.get(todo.pop()).neighbours) if (piece.includes(m) && !seen.has(m)) { seen.add(m); todo.push(m); }
        assert.equal(seen.size, piece.length, `piece ${piece} is in one part`);
        const xs = piece.map(n => byN.get(n).x), ys = piece.map(n => byN.get(n).y);
        const size = [Math.max(...xs) - Math.min(...xs) + A + PEGS, Math.max(...ys) - Math.min(...ys) + H];
        assert.ok(size[0] <= BED[0] - 10 && size[1] <= BED[1] - 10 || size[1] <= BED[0] - 10 && size[0] <= BED[1] - 10, `piece ${piece} fits`);
      }
    }
  }
  assert.deepEqual(basePieces(layout({ ...defaults(), rings: 2 }), 'clusters')[0], [1, 2, 3, 4, 5, 6, 7]); // the middle and its ring
  assert.deepEqual(basePieces(layout({ ...defaults(), rings: 2 }), 'rows').map(p => p.length), [3, 4, 2, 4, 3, 3]); // the middle row of 5 splits 2 + 3
});
