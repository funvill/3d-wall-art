// Seven-segment digits built from rectangles, so recessed numbers need no font.
export const SEGMENTS = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  // letters for petal types, as seven segments show them
  A: 'abcefg', b: 'cdefg', C: 'adef', d: 'bcdeg', E: 'adefg', F: 'aefg', H: 'bcefg', J: 'bcde',
  L: 'def', n: 'ceg', o: 'cdeg', r: 'eg', t: 'defg', U: 'bcdef', y: 'bcdfg',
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

/**
 * Seven segments with a gap at every joint, as on an LED display, for marks on a face that prints on the bed
 * (under a petal's foot, 1.0.15). Joined segments close a loop around a loose island of plastic on the first
 * layer (inside A, b, d, o, 0, 6, 8 and 9), which comes off the bed and spoils the print; with the gaps every
 * part of the face reaches the rest. `stroke` and `gap` are in mm: keep both at least two nozzle widths.
 */
export function gappedSection(wasm, text, height, { stroke = 1.2, gap = 0.8, mirror = false } = {}) {
  const { CrossSection } = wasm;
  const h = height, s = stroke, w = 0.6 * h, step = w + s + gap;
  const x0 = s / 2, x1 = w - s / 2, y0 = s / 2, y1 = h / 2, y2 = h - s / 2;
  const ends = {
    a: [[x0, y2], [x1, y2]], g: [[x0, y1], [x1, y1]], d: [[x0, y0], [x1, y0]],
    b: [[x1, y1], [x1, y2]], c: [[x1, y0], [x1, y1]], e: [[x0, y0], [x0, y1]], f: [[x0, y1], [x0, y2]],
  };
  const short = (s + gap) / 2; // each end stops this far short of the joint's middle
  const parts = [...text].flatMap((ch, i) => [...SEGMENTS[ch]].map(seg => {
    const [[ax, ay], [bx, by]] = ends[seg], len = Math.hypot(bx - ax, by - ay) - 2 * short;
    return CrossSection.square(ax === bx ? [s, len] : [len, s], true).translate([(ax + bx) / 2 + i * step, (ay + by) / 2]);
  }));
  const total = text.length * step - s - gap;
  const section = CrossSection.union(parts).translate([-total / 2, -h / 2]);
  return mirror ? section.mirror([1, 0]) : section;
}
