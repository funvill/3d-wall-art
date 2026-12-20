// Usage: node tools/bake-foot-glyphs.mjs Bead-Medium-Open.ttf site/src/footGlyphs.js AbCdEFHJLnortUy
// (the font is in bead-fonts.zip from https://printago.io/bead; the letters are LETTERS in site/src/pose.js)
// Bake the outlines of the characters the generator cuts under petal feet into a JS module.
import { readTtf } from './ttf.mjs';
import { writeFileSync } from 'fs';
const [font, out, letters] = process.argv.slice(2);
const f = readTtf(font, 6);
const chars = [...new Set('0123456789' + letters)].sort();
const glyphs = {};
for (const ch of chars) {
  const g = f.glyph(ch);
  // counter-clockwise outer contours, as the geometry kernel wants them; whole font units
  glyphs[ch] = { advance: g.advance, contours: g.contours.map(c => c.map(([x, y]) => [Math.round(x), Math.round(y)]).reverse()) };
}
const body = Object.entries(glyphs).map(([ch, g]) =>
  `  '${ch}': { advance: ${g.advance}, contours: ${JSON.stringify(g.contours)} },`).join('\n');
writeFileSync(out, `// Outlines of the characters cut under a petal's foot (1.0.16), from Bead Medium Open, a font drawn for FDM
// printing: every stroke is two extrusion lines wide, and its "Open" cut bridges every counter, so no character
// leaves a loose island of plastic on the first layer when cut into the face that prints on the bed.
// Bead: Copyright 2026 Printago, Inc. (https://printago.io/bead), with Reserved Font Name Bead.
// Licensed under the SIL Open Font License 1.1: see footGlyphs.OFL.txt beside this file.
// Generated from Bead-Medium-Open.ttf: quadratic curves flattened to ${6} segments, in font units.
export const UNITS = { capHeight: ${f.capH}, unitsPerEm: ${f.unitsPerEm} };
export const GLYPHS = {
${body}
};
`);
console.log(chars.join(''), 'baked');
