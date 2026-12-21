import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../site/src/params.js';
import { layout } from '../site/src/hexgrid.js';
import { flowerMap, ledRoute, longHops, routeLines, wiringSvg } from '../site/src/ledRoute.js';

const make = over => { const params = { ...defaults(), ...over }; return { params, lay: layout(params) }; };
const hexes = [1, 2, 3, 4, 5].flatMap(rings => Array.from({ length: Math.min(4, rings) + 1 }, (_, hollow) => ({ rings, hollow })));
const rounds = [150, 220, 300, 400].map(diameter => ({ outline: 'round', diameter }));
const rectangles = [[200, 150], [300, 200], [250, 300], [400, 200], [350, 350]].map(([panelWidth, panelHeight]) => ({ outline: 'rectangle', panelWidth, panelHeight }));

test('the cable visits every base once, always stepping to one that touches', () => {
  for (const over of [...hexes, ...rounds, ...rounds.map(r => ({ ...r, hollow: 1 })), ...rectangles]) {
    const { lay } = make(over), route = ledRoute(lay);
    assert.deepEqual(route.map(b => b.n).sort((a, b) => a - b), lay.bases.map(b => b.n), JSON.stringify(over));
    assert.equal(longHops(route).length, 0, JSON.stringify(over));
  }
});

test('a rectangle with an empty middle has one longer hop, and the order sheet says so', () => {
  for (const over of rectangles) {
    const { lay } = make({ ...over, hollow: 1 }), hops = longHops(ledRoute(lay));
    assert.equal(hops.length, 1); assert.ok(Math.abs(hops[0].mm - 100) < 0.01);
    assert.match(routeLines(lay).join('\n'), new RegExp(`From base ${hops[0].from.n} to base ${hops[0].to.n} .* about 10 cm`));
  }
  assert.ok(!routeLines(make({ rings: 2 }).lay).join('\n').includes('crosses a gap'));
});

test('finding the route leaves the layout alone, and the map lists it in order', () => {
  const { params, lay } = make({ rings: 3 }), before = JSON.stringify(lay), text = flowerMap(params, lay);
  assert.equal(JSON.stringify(lay), before);
  assert.match(text, /#define FLOWER_COUNT 37\n/);
  const listed = [...text.matchAll(/^  \{ (\d+), (-?[\d.]+)f, (-?[\d.]+)f \},$/gm)].map(m => m.slice(1).map(Number));
  const route = ledRoute(lay);
  assert.equal(listed.length, 37);
  listed.forEach(([n, x, y], i) => {
    assert.equal(n, route[i].n); assert.ok(Math.abs(x - route[i].x) < 0.006 && Math.abs(y - route[i].y) < 0.006);
  });
});

test('the wiring picture is drawn from behind, with every LED in order', () => {
  const { params, lay } = make({ rings: 2 }), svg = wiringSvg(params, lay), route = ledRoute(lay);
  const spots = [...svg.matchAll(/id="led-(\d+)".*?cx="(-?[\d.]+)" cy="(-?[\d.]+)".*?base (\d+)</g)].map(m => m.slice(1).map(Number));
  assert.equal(spots.length, 19);
  spots.forEach(([place, x, y, n], i) => {
    assert.equal(place, i + 1); assert.equal(n, route[i].n);
    assert.ok(Math.abs(x + route[i].x) < 0.01 && Math.abs(y + route[i].y) < 0.01);
  });
});
