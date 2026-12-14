// Seven-segment digits built from rectangles, so recessed numbers need no font.
const SEGMENTS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];

export function digitsSection(wasm, text, height, mirror = false) {
  const { CrossSection } = wasm;
  const h = height, w = 0.6 * h, s = 0.2 * h, step = w + 0.2 * h;
  const boxes = { // x, y, width, height within one digit cell
    a: [0, h - s, w, s], g: [0, (h - s) / 2, w, s], d: [0, 0, w, s],
    b: [w - s, h / 2, s, h / 2], c: [w - s, 0, s, h / 2],
    e: [0, 0, s, h / 2], f: [0, h / 2, s, h / 2],
  };
  const parts = [...text].flatMap((ch, i) => [...SEGMENTS[Number(ch)]].map(seg => {
    const [x, y, bw, bh] = boxes[seg];
    return CrossSection.square([bw, bh]).translate([x + i * step, y]);
  }));
  const total = text.length * step - 0.2 * h;
  const section = CrossSection.union(parts).translate([-total / 2, -h / 2]);
  return mirror ? section.mirror([1, 0]) : section;
}
