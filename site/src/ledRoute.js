// The order the LED cable visits the bases, and the map of it that the firmware in firmware/ reads.
import { rows } from './hexgrid.js';
import { encodeHash } from './params.js';
import { hexCorner } from './constants.js';
import { VERSION } from './version.js';

const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Along the top row, back along the next, and so on. */
const backAndForth = bases => rows(bases).flatMap((row, i) => i % 2 ? row.reverse() : row);

/** Round the outer ring, then the next one in, each entered next to where the last one ended. */
function ringByRing(bases) {
  const route = [];
  for (const ring of [...new Set(bases.map(b => b.ring))].sort((a, b) => b - a)) {
    const members = bases.filter(b => b.ring === ring), end = route.at(-1);
    const nearest = end ? members.reduce((best, b) => apart(b, end) < apart(best, end) ? b : best) : members[0];
    const at = members.indexOf(nearest);
    route.push(...members.slice(at), ...members.slice(0, at));
  }
  return route;
}

/** Steps of the route between bases that do not touch: { from, to, mm }. */
export const longHops = route => route.slice(1).map((to, i) => ({ from: route[i], to, mm: apart(route[i], to) }))
  .filter(({ from, to }) => !from.neighbours.includes(to.n));

/** The bases in cable order: whichever way round has the shortest longest hop, then the fewest long ones. */
export function ledRoute(lay) {
  const scored = [backAndForth, ringByRing].map(way => {
    const route = way(lay.bases), hops = longHops(route);
    return { route, longest: Math.max(0, ...hops.map(h => h.mm)), count: hops.length };
  });
  return scored.reduce((best, s) => s.longest < best.longest - 0.01
    || Math.abs(s.longest - best.longest) <= 0.01 && s.count < best.count ? s : best).route;
}

/** Lines for the order sheet: which base each LED on the string goes into. */
export function routeLines(lay) {
  const route = ledRoute(lay), numbers = route.map(b => b.n), hops = longHops(route), lines = [];
  for (let i = 0; i < numbers.length; i += 12)
    lines.push(`     ${numbers.slice(i, i + 12).join(', ')}${i + 12 < numbers.length ? ',' : ''}`);
  return [
    '   Follow the string from the controller: the first LED goes into the first base listed here,',
    '   and so on. The firmware counts on this order.', ...lines,
    '   firmware/wiring.svg shows the route from behind, the side you work on.',
    ...hops.map(h => `   From base ${h.from.n} to base ${h.to.n} the cable crosses a gap of about ${Math.round(h.mm / 10)} cm, middle to middle.`),
  ];
}

/** firmware/wiring.svg: the route from behind, so left and right are swapped. Big number: place on the string. */
export function wiringSvg(params, lay) {
  const route = ledRoute(lay), R = params.hexSize / Math.sqrt(3), pad = 8, key = 18, f = v => v.toFixed(2);
  const at = b => [-b.x, -b.y]; // from behind, and SVG y runs down
  const xs = route.map(b => at(b)[0]), ys = route.map(b => at(b)[1]);
  const x0 = Math.min(...xs) - params.hexSize / 2 - pad, y0 = Math.min(...ys) - R - pad - key;
  const w = Math.max(Math.max(...xs) + params.hexSize / 2 + pad - x0, 150), h = Math.max(...ys) + R + pad - y0;
  const cells = route.map((b, i) => {
    const [x, y] = at(b), corners = [0, 1, 2, 3, 4, 5].map(k => { const [cx, cy] = hexCorner(k, R); return `${f(x + cx)},${f(y + cy)}`; });
    return `<g id="led-${i + 1}"><polygon points="${corners.join(' ')}"/><circle cx="${f(x)}" cy="${f(y)}" r="8"/>`
      + `<text x="${f(x)}" y="${f(y + 3)}" font-size="8" font-weight="bold">${i + 1}</text>`
      + `<text x="${f(x)}" y="${f(y + 17)}" font-size="4">base ${b.n}</text></g>`;
  });
  const lines = ['The cable route, seen from behind. Big number: the LED\'s place on the string.', 'LED 1 is the one nearest the controller.'];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}mm" height="${f(h)}mm" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}">\n`
    + `<title>Cable route, seen from behind. Petal wall generator ${VERSION}.</title>\n`
    + '<style>polygon{fill:none;stroke:#222;stroke-width:.4}circle{fill:#fff;stroke:#222;stroke-width:.4}'
    + '.cable{fill:none;stroke:#c2410c;stroke-width:1.5}text{font-family:sans-serif;text-anchor:middle;fill:#222}text.key{text-anchor:start}</style>\n'
    + lines.map((l, i) => `<text class="key" x="${f(x0 + pad)}" y="${f(y0 + pad + 5 * i)}" font-size="3.5">${l}</text>`).join('\n')
    + `\n<polyline class="cable" points="${route.map(b => at(b).map(f).join(',')).join(' ')}"/>\n${cells.join('\n')}\n</svg>\n`;
}

/** firmware/flower_map.h: where each LED is, in cable order (the editor's, unless another is given). */
export function flowerMap(params, lay, route = ledRoute(lay)) {
  const mm = v => `${(Math.round(v * 100) / 100 || 0).toFixed(2)}f`;
  return [
    '// Where each LED of the wall is, in the order the cable visits them.',
    `// Made with the petal wall generator, version ${VERSION}. Copy it over firmware/src/flower_map.h.`,
    `// Design: https://blog.abluestar.com/3d-wall-art/#${encodeHash(params).replace(/^#/, '')}`,
    '#pragma once', '',
    'struct Flower { unsigned char base; float x, y; }; // base number; mm from the middle, seen from the front', '',
    `#define FLOWER_COUNT ${route.length}`,
    'const Flower FLOWERS[FLOWER_COUNT] = {',
    ...route.map(b => `  { ${b.n}, ${mm(b.x)}, ${mm(b.y)} },`),
    '};', '',
  ].join('\n');
}
