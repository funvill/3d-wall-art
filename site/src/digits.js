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

/** Digits with a bar beneath, so 6 and 9 or 12 and 21 cannot be mistaken when turned over. */
export function underlinedDigits(wasm, text, height, mirror = false) {
  const { CrossSection } = wasm;
  const gap = 0.15 * height, bar = 0.2 * height;
  const width = text.length * 0.8 * height - 0.2 * height;
  return digitsSection(wasm, text, height, mirror)
    .add(CrossSection.square([width, bar]).translate([-width / 2, -height / 2 - gap - bar]))
    .translate([0, (gap + bar) / 2]);
}
