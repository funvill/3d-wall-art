import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKernel, checkSolid, toTriangles } from '../site/src/kernel.js';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { buildBase, buildBasePiece, baseToPrint, baseEnvelope, boltHeights } from '../site/src/base.js';
import { basePieces } from '../site/src/hexgrid.js';
import { checkPrint } from '../site/src/printcheck.js';
import { pinsInPlace } from '../site/src/pin.js';
import { BOLT_Z1, NOTCH_H, NUT_AF, PLATE } from '../site/src/constants.js';
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);

test('default base 1', async () => {
  const wasm = await loadKernel(); const p = defaults();
  const c = checkSolid(buildBase(wasm, p, layout(p).bases[0]));
  assert.equal(c.ok, true);
  assert.equal(c.genus, 13); // six bolt holes, six pin sockets and the LED hole
  assert.ok(c.volume > 10000 && c.volume < 12500, `volume ${c.volume}`);
  near(c.max[0], 26.5, 0.05); near(c.min[0], -26.5, 0.05); // a cone peg on every face near(c.max[1], 28.868, 0.05);
  near(c.min[2], 0, 0.01); near(c.max[2], 16, 0.01);
});
test('two bolts per face from 26 mm depth', async () => {
  const wasm = await loadKernel();
  for (const [depth, genus] of [[25, 13], [26, 19]]) {
    const p = { ...defaults(), depth }, c = checkSolid(buildBase(wasm, p, layout(p).bases[0]));
    assert.equal(c.ok, true); assert.equal(c.genus, genus, `depth ${depth}`); near(c.max[2], depth, 0.01);
  }
});
test('labels and numbers only remove material', async () => {
  const wasm = await loadKernel(); const p = { ...defaults(), numbers: true }; const { bases } = layout(p);
  const vol = b => checkSolid(buildBase(wasm, p, b)).volume;
  const plain = checkSolid(buildBase(wasm, p, null));
  assert.equal(plain.ok, true); assert.equal(plain.genus, 13);
  assert.ok(plain.volume > vol(bases[1]) && vol(bases[1]) > vol(bases[0]));
  near(checkSolid(buildBase(wasm, { ...p, numbers: false }, bases[0])).volume, plain.volume, 0.01);
});
test('neighbouring bases mate without overlapping', async () => {
  const wasm = await loadKernel(); const p = defaults(); const { bases } = layout(p);
  const at = b => buildBase(wasm, p, b).translate([b.x, b.y, 0]);
  const centre = at(bases[0]);
  for (const b of bases.slice(1)) near(centre.intersect(at(b)).volume(), 0, 0.01, `base ${b.n}`);
});
test('a bolt passes straight through both walls of a joint', async () => {
  const wasm = await loadKernel(); const p = defaults(); const { bases } = layout(p);
  const pair = buildBase(wasm, p, bases[0]).add(buildBase(wasm, p, bases[2]).translate([50, 0, 0]));
  const bolt = wasm.Manifold.cylinder(10, 1.5, 1.5, 32, true).rotate([0, 90, 0]).translate([25, 0, BOLT_Z1]);
  near(pair.intersect(bolt).volume(), 0, 0.001);
});
test('print orientation puts the plate on the bed', async () => {
  const wasm = await loadKernel(); const p = defaults();
  const s = buildBase(wasm, p, null), c = checkSolid(baseToPrint(s, p.depth));
  near(c.min[2], 0, 0.01); near(c.max[2], 16, 0.01); near(c.volume, s.volume(), 0.01);
});
test('envelope', async () => {
  near((baseEnvelope(await loadKernel(), defaults())).volume(), 34641, 2);
});
test('a 6 x 6 mm wire gap runs through every wall, and lines up across every joint', async () => {
  const wasm = await loadKernel(), p = defaults(), { bases } = layout(p);
  const at = b => buildBase(wasm, p, b).translate([b.x, b.y, 0]);
  const bar = (k, size) => wasm.Manifold.cube([14, size, size]).translate([18, -size / 2, 0]).rotate([0, 0, 60 * k]);
  const centre = at(bases[0]);
  bases[0].neighbours.forEach((n, k) => {
    const joint = centre.add(at(bases[n - 1]));
    near(joint.intersect(bar(k, 5.98)).volume(), 0, 0.001, `face ${k}`);
    assert.ok(joint.intersect(bar(k, 6.5)).volume() > 1, `face ${k} is wider than it should be`);
  });
  const rim = at(bases[2]); // outer faces have gaps too, for the cable in and out
  for (let k = 0; k < 6; k++) near(rim.intersect(bar(k, 5.98).translate([bases[2].x, bases[2].y, 0])).volume(), 0, 0.001, `rim face ${k}`);
});
test('a plain base is the same turned a half turn, and fits its neighbours turned any of six ways', async () => {
  const wasm = await loadKernel(), p = defaults(), plain = buildBase(wasm, p, null);
  near(plain.subtract(plain.rotate([0, 0, 180])).volume(), 0, 0.001, 'turned 180'); // posts top and bottom
  // A neighbour through face 0, turned each way: every peg lands in a socket, nothing else touches.
  for (let k = 0; k < 6; k++) {
    const other = plain.rotate([0, 0, 60 * k]).translate([50, 0, 0]);
    near(plain.intersect(other).volume(), 0, 0.001, `neighbour turned ${60 * k}`);
    assert.ok(plain.add(other).volume() > 2 * plain.volume() - 0.01);
  }
});
test("a petal's pins go into a base turned any of six ways", async () => {
  const wasm = await loadKernel(), p = defaults(), plain = buildBase(wasm, p, null);
  for (let k = 0; k < 6; k++)
    near(pinsInPlace(wasm).rotate([0, 0, 60 * k]).translate([0, 0, p.depth]).intersect(plain).volume(), 0, 0.001, `turned ${60 * k}`);
});
test('the numbers are on the underside of the plate, the neighbours by their faces', async () => {
  const wasm = await loadKernel(), p = { ...defaults(), numbers: true };
  for (const base of [layout(p).bases[0], layout({ ...p, rings: 3 }).bases[36]]) { // base 1, and base 37 with two-digit numbers
    const cut = buildBase(wasm, p, null).subtract(buildBase(wasm, p, base)), under = p.depth - PLATE;
  const c = checkSolid(cut);
  near(c.min[2], under, 0.01); near(c.max[2], under + 0.6, 0.01); // nothing cut into the walls or posts
  // base 1 meets base k + 1... on face k; each number sits out toward its face
  base.neighbours.forEach((n, k) => {
    const a = 60 * k * Math.PI / 180, spot = wasm.Manifold.cylinder(1, 4.5, 4.5, 32).translate([17 * Math.cos(a), 17 * Math.sin(a), under]);
    if (n !== null) assert.ok(cut.intersect(spot).volume() > 1, `base ${base.n}: face ${k} names base ${n}`);
  });
  }
});
test('a socket-head screw sits in a nut pocket, and pockets keep a wall between them', () => {
  assert.ok(NUT_AF >= 5.5 + 0.4); // M3 socket head is 5.5 mm across
  for (const depth of [16, 25, 26, 40]) {
    const zs = boltHeights(depth), half = NUT_AF / Math.sqrt(3); // corner toward +Z
    assert.ok(zs[0] - half >= NOTCH_H + 1, 'clear of the wire gap');
    assert.ok(zs.at(-1) + half <= depth - PLATE, `depth ${depth}: under the plate`);
    if (zs.length > 1) assert.ok(zs[1] - zs[0] - 2 * half >= 1.2, `depth ${depth}: wall between pockets`);
  }
});
test('printed plate-down, nothing hangs over a pin socket or post', async () => {
  const wasm = await loadKernel();
  for (const depth of [16, 30]) {
    const p = { ...defaults(), depth }, { positions: v, indices: t } = toTriangles(baseToPrint(buildBase(wasm, p, null), depth));
    const r = Math.hypot(16.5, 9.5), axes = [0, 1, 2, 3, 4, 5].map(k => [r * Math.cos((30 + 60 * k) * Math.PI / 180), r * Math.sin((30 + 60 * k) * Math.PI / 180)]);
    let hanging = 0;
    for (let i = 0; i < t.length; i += 3) {
      const [a, b, c] = [t[i], t[i + 1], t[i + 2]].map(j => [v[3 * j], v[3 * j + 1], v[3 * j + 2]]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], area = Math.hypot(...n) / 2;
      const mid = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3);
      if (area < 1e-9 || mid[2] < 0.05 || n[2] / (2 * area) > -0.72) continue; // only faces looking down, off the bed
      if (axes.some(([x, y]) => Math.hypot(mid[0] - x, mid[1] - y) < 5)) hanging += area;
    }
    near(hanging, 0, 0.5, `depth ${depth}: mm² facing down by a corner`);
  }
});

test('a base piece: solid joints inside, wire gaps kept, nothing sealed in, prints like a base', async () => {
  const wasm = await loadKernel(), p = { ...defaults(), rings: 2 }, lay = layout(p), A = p.hexSize;
  const members = basePieces(lay, 'clusters')[0].map(n => lay.bases[n - 1]); // the middle base and its ring, centred on base 1
  const piece = buildBasePiece(wasm, p, members, { marks: false });
  checkSolid(piece);
  const solidAt = ([x, y, z]) => piece.intersect(wasm.Manifold.cube([0.4, 0.4, 0.4], true).translate([x, y, z])).volume() > 0.05;
  const face = (k, out, u, z) => { const a = k * Math.PI / 3; return [out * Math.cos(a) - u * Math.sin(a), out * Math.sin(a) + u * Math.cos(a), z]; };
  for (let k = 0; k < 6; k++) { // base 1 meets bases 2 to 7 inside the piece
    assert.ok(solidAt(face(k, A / 2, 0, BOLT_Z1)), `no bolt hole in joint ${k}`);
    assert.ok(solidAt(face(k, A / 2 + 0.2, 7, 4)) && solidAt(face(k, A / 2 - 0.2, -7, 4)), `no cone socket in joint ${k}`);
    assert.ok(!solidAt(face(k, A / 2, 0, NOTCH_H / 2)), `the wire gap stays in joint ${k}`);
  }
  const outer = members[1]; // an outside face of the ring keeps its bolt hole
  const k = outer.neighbours.findIndex(n => !members.some(m => m.n === n)), [x, y] = face(k, A / 2 - 1.5, 0, 0);
  assert.ok(!solidAt([outer.x + x, outer.y + y, BOLT_Z1]), 'outside faces keep their bolt holes');
  const air = wasm.Manifold.cube([400, 400, 100], true).subtract(piece).decompose();
  assert.equal(air.length, 1, 'no air sealed inside a joint');
  const single = checkPrint(baseToPrint(buildBase(wasm, p, null), p.depth), p.minWall), joined = checkPrint(baseToPrint(piece, p.depth), p.minWall);
  for (const key of ['overhang', 'midAir', 'topples', 'fits']) assert.equal(joined[key], single[key], key);
  assert.equal(buildBasePiece(wasm, p, [lay.bases[0]], { marks: false }).volume(), buildBase(wasm, p, null).volume()); // one base is just a base
});

test('pin holes take a pin without force, and open wide on the bed', async () => {
  const { loadKernel } = await import('../site/src/kernel.js');
  const { defaults: defs } = await import('../site/src/params.js');
  const { layout: lay } = await import('../site/src/hexgrid.js');
  const { petalPlan } = await import('../site/src/pose.js');
  const { buildPiece } = await import('../site/src/petal.js');
  const { buildBase: base, baseToPrint } = await import('../site/src/base.js');
  const wasm = await loadKernel(), { CrossSection } = wasm, p = defs();
  const holes = (solid, z) => {
    const layer = solid.slice(z), { min, max } = layer.bounds();
    const box = CrossSection.square([max[0] - min[0] + 20, max[1] - min[1] + 20]).translate([min[0] - 10, min[1] - 10]);
    return box.subtract(layer).decompose().map(a => 2 * Math.sqrt(a.area() / Math.PI)).filter(d => d < 5);
  };
  const foot = buildPiece(wasm, p, petalPlan(p, lay(p))[0]).print, plate = baseToPrint(base(wasm, p, lay(p).bases[0]), p.depth);
  for (const [name, solid, count] of [['foot', foot, 3], ['base', plate, 6]]) {
    const deep = holes(solid, 2).filter(d => d < 2.5), mouth = holes(solid, 0.1);
    assert.equal(deep.length, count, `${name}: ${count} pin holes`);
    for (const d of deep) assert.ok(Math.abs(d - 2.35) < 0.03, `${name}: bore ${d.toFixed(2)} mm`);
    assert.equal(mouth.length, count, `${name}: mouths on the first layer`);
    for (const d of mouth) assert.ok(d > 3.6, `${name}: mouth ${d.toFixed(2)} mm`);
  }
});

test('one solid: posts standing on the bed have spokes out 3 mm, inside the base and clear of the pilot hole', async () => {
  const { loadKernel: kernel } = await import('../site/src/kernel.js');
  const { defaults: defs } = await import('../site/src/params.js');
  const { layout: lay } = await import('../site/src/hexgrid.js');
  const { buildBasePiece, postSpokes } = await import('../site/src/base.js');
  const { basePieceInPlace } = await import('../site/src/exporters.js');
  const wasm = await kernel(), p = { ...defs(), rings: 1, printAs: 'solid' }, b = lay(p).bases[0];
  const plain = buildBasePiece(wasm, p, [b]), spoked = basePieceInPlace(wasm, p)([b]).translate([-b.x, -b.y, 0]);
  const islands = s => s.slice(0.1).decompose().map(a => a.area()).sort((x, y) => x - y);
  assert.ok(islands(spoked)[0] > islands(plain)[0] + 20, `smallest first-layer island ${islands(plain)[0].toFixed(0)} -> ${islands(spoked)[0].toFixed(0)} mm²`);
  const spokes = postSpokes(wasm, p, [b]), { min, max } = spokes.boundingBox();
  assert.ok(max[2] <= 1.51 && min[2] >= 0, 'low ribs, at the back');
  assert.ok(Math.max(...max.slice(0, 2).map(Math.abs), ...min.slice(0, 2).map(Math.abs)) < p.hexSize / Math.sqrt(3), 'inside the base');
  for (const [x, y] of [[0, 19.05], [0, -19.05]]) assert.ok(spokes.slice(0.2).subtract(wasm.CrossSection.circle(1.3, 32).translate([x, y])).area() > spokes.slice(0.2).area() - 1e-6, 'pilot hole left open');
  assert.ok(Math.abs(spoked.volume() - plain.add(spokes).volume()) < 0.01 && spoked.volume() > plain.volume() + 10, 'the spokes are all that is added');
});
