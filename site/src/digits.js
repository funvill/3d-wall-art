// Seven-segment digits built from rectangles, so recessed numbers need no font.
const SEGMENTS = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  // letters for petal types, as seven segments show them
  A: 'abcefg', b: 'cdefg', C: 'adef', d: 'bcdeg', E: 'adefg', F: 'aefg', H: 'bcefg', J: 'bcde',
  L: 'def', n: 'ceg', o: 'cdeg', P: 'abefg', r: 'eg', t: 'defg', U: 'bcdef', y: 'bcdfg',
};

export function digitsSection(wasm, text, height, mirror = false) {
  const { CrossSection } = wasm;
  const h = height, w = 0.6 * h, s = 0.2 * h, step = w + 0.2 * h;
  const boxes = { // x, y, width, height within one digit cell
    a: [0, h - s, w, s], g: [0, (h - s) / 2, w, s], d: [0, 0, w, s],
    b: [w - s, h / 2, s, h / 2], c: [w - s, 0, s, h / 2],
    e: [0, 0, s, h / 2], f: [0, h / 2, s, h / 2],
  };
  const parts = [...text].flatMap((ch, i) => [...SEGMENTS[ch]].map(seg => {
    const [x, y, bw, bh] = boxes[seg];
    return CrossSection.square([bw, bh]).translate([x + i * step, y]);
  }));
  const total = text.length * step - 0.2 * h;
  const section = CrossSection.union(parts).translate([-total / 2, -h / 2]);
  return mirror ? section.mirror([1, 0]) : section;
}
