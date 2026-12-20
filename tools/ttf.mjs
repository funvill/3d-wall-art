// A minimal TrueType reader: cmap format 4, glyf simple glyphs, hmtx advances. Curves flattened.
import { readFileSync } from 'fs';
export function readTtf(path, steps = 6) {
  const b = readFileSync(path), u16 = o => b.readUInt16BE(o), i16 = o => b.readInt16BE(o), u32 = o => b.readUInt32BE(o);
  const tables = {}, n = u16(4);
  for (let k = 0; k < n; k++) { const o = 12 + 16 * k; tables[b.toString('latin1', o, o + 4)] = u32(o + 8); }
  const head = tables.head, unitsPerEm = u16(head + 18), longLoca = i16(head + 50) === 1;
  const numGlyphs = u16(tables.maxp + 4), numH = u16(tables.hhea + 34);
  const loca = k => (longLoca ? u32(tables.loca + 4 * k) : 2 * u16(tables.loca + 2 * k));
  // cmap format 4
  const cmap = tables.cmap, sub = [...Array(u16(cmap + 2))].map((_, k) => ({ p: u16(cmap + 4 + 8 * k), e: u16(cmap + 6 + 8 * k), o: u32(cmap + 8 + 8 * k) }))
    .find(s => u16(cmap + s.o) === 4);
  const f = cmap + sub.o, segX2 = u16(f + 6), ends = f + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
  const glyphOf = code => {
    for (let s = 0; s < segX2 / 2; s++) {
      const end = u16(ends + 2 * s), start = u16(starts + 2 * s);
      if (code > end || code < start) continue;
      const delta = i16(deltas + 2 * s), ro = u16(ranges + 2 * s);
      if (!ro) return (code + delta) & 0xffff;
      const g = u16(ranges + 2 * s + ro + 2 * (code - start));
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  const advance = g => u16(tables.hmtx + 4 * Math.min(g, numH - 1));
  function outline(g) {
    const o = tables.glyf + loca(g), len = loca(g + 1) - loca(g);
    if (!len) return [];
    const nc = i16(o);
    if (nc < 0) throw new Error('composite glyph ' + g);
    const endPts = [...Array(nc)].map((_, k) => u16(o + 10 + 2 * k)), np = endPts.at(-1) + 1;
    let p = o + 10 + 2 * nc; p += 2 + u16(p);
    const flags = [];
    while (flags.length < np) { const fl = b[p++]; flags.push(fl); if (fl & 8) { let r = b[p++]; while (r--) flags.push(fl); } }
    const coord = (short, same) => { let v = 0; return flags.map(fl => { if (fl & short) { const d = b[p++]; v += fl & same ? d : -d; } else if (!(fl & same)) { v += i16(p); p += 2; } return v; }); };
    const xs = coord(2, 16), ys = coord(4, 32);
    const contours = []; let s = 0;
    for (const e of endPts) {
      const pts = []; for (let k = s; k <= e; k++) pts.push({ x: xs[k], y: ys[k], on: !!(flags[k] & 1) });
      s = e + 1;
      // flatten quadratic B-splines
      const m = pts.length, out = [];
      let startIdx = pts.findIndex(q => q.on), start;
      if (startIdx < 0) { start = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2, on: true }; startIdx = 0; } else start = pts[startIdx];
      out.push([start.x, start.y]);
      let prev = start;
      for (let k = 1; k <= m; k++) {
        const q = pts[(startIdx + k) % m];
        if (k === m && q === start) break;
        if (q.on) { if (prev.on) out.push([q.x, q.y]); prev = q; continue; }
        const nx = pts[(startIdx + k + 1) % m], next = nx.on ? nx : { x: (q.x + nx.x) / 2, y: (q.y + nx.y) / 2, on: true };
        const from = out.at(-1);
        for (let t = 1; t <= steps; t++) { const u = t / steps; out.push([(1 - u) ** 2 * from[0] + 2 * (1 - u) * u * q.x + u * u * next.x, (1 - u) ** 2 * from[1] + 2 * (1 - u) * u * q.y + u * u * next.y]); }
        prev = next; if (nx.on) k++;
      }
      if (out.length > 1 && out[0][0] === out.at(-1)[0] && out[0][1] === out.at(-1)[1]) out.pop();
      contours.push(out);
    }
    return contours;
  }
  const capH = (() => { const c = outline(glyphOf(72)); return Math.max(...c.flat().map(p => p[1])); })();
  return { unitsPerEm, capH, glyph: ch => { const g = glyphOf(ch.codePointAt(0)); return { contours: outline(g), advance: advance(g) }; } };
}
