// The user-facing settings, and their coding as a link and as a preset file.
import { SHAPES } from './shapes/index.js';
import { VERSION } from './version.js';

const num = (key, def, min, max) => ({ key, type: 'number', def, min, max });
const int = (key, def, min, max) => ({ key, type: 'int', def, min, max });
const choice = (key, def, choices) => ({ key, type: 'choice', def, choices });

export const PARAM_DEFS = [
  choice('outline', 'hex', ['hex', 'round', 'rectangle']),
  int('rings', 1, 1, 5),
  int('hollow', 0, 0, 4),     // rings left empty in the middle (1.0.13)
  num('diameter', 150, 80, 480),
  num('panelWidth', 300, 100, 440),
  num('panelHeight', 200, 100, 440),
  num('hexSize', 50, 50, 50), // one size for every base, so any petal fits any base,
  num('depth', 16, 16, 40),
  choice('shape', SHAPES[0], SHAPES), // the first in shapes/index.js
  num('reach', 1.6, 0.8, 2.5),
  num('widthRatio', 0.6, 0.2, 0.8),
  num('tipSharpness', 0.6, 0, 1),
  num('ridgeCup', 0.35, 0, 1),
  num('tipCurl', 0, -1, 1),
  num('thickness', 2.5, 1.2, 6),
  num('sideBend', 0, -1, 1),  // leaves bend sideways (1.0.13)
  num('ruffle', 0, 0, 1),     // leaves' edges rise and fall (1.0.13)
  int('ruffleWaves', 4, 2, 8), // ruffles along an edge
  num('sway', 0, 0, 1),       // full tiles wave sideways as they rise (1.0.13)
  num('widest', 0.5, 0, 1),   // where a leaf is widest, or how late a full tile narrows; 0.5: as the shape is (1.0.27)
  num('waist', 0, 0, 1),      // leaves narrow into a stem at the root (1.0.27)
  num('arch', 0, -1, 1),      // leaves bow back or forward along their length (1.0.27)
  num('bladeTwist', 0, -1, 1), // leaves twist like a ribbon; full tiles turn their ridges as they rise (1.0.27)
  num('blendSize', 0.8, 0.3, 1),
  num('tiltCentre', 65, 35, 75),
  num('tiltRim', 50, 35, 75),
  choice('lean', 'out', ['out', 'in', 'sweep']),
  num('twist', 0, -90, 90),
  num('turn', 0, -180, 180),   // every petal turned this far (1.0.13)
  num('rimSize', 1, 0.5, 1.3), // petal size at the rim (1.0.13)
  num('tiltCurve', 1, 0.4, 2.5), // how tilt goes from centre to rim: below 1 changes early, above 1 late (1.0.13)
  num('varyLength', 1, 0, 2),  // how much Variation changes length, tilt and turn (1.0.13)
  num('varyTilt', 1, 0, 2),
  num('varyTurn', 1, 0, 2),
  int('ringCount', 2, 1, 3),
  int('extraReach', 1, 0, 3),
  num('minWall', 1.2, 0.8, 3),
  num('clearance', 0.15, 0, 0.4),
  num('ledHole', 12.2, 10.5, 13),
  { key: 'numbers', type: 'bool', def: false }, // numbers inside each base: on until 1.0.26
  { key: 'footMarks', type: 'bool', def: false }, // number or type letter cut under each petal's foot: on until 1.0.14
  choice('basePieces', 'single', ['single', 'rows', 'clusters']), // bases printed one by one, or joined into bigger pieces (1.0.10)
  choice('printAs', 'parts', ['parts', 'joined', 'solid']), // petals one by one, the petals over each base piece joined into one part (1.0.10), or bases and petals as one solid (1.0.13)
  // A shape for each ring, from the centre (ring 0) out; 'same' is the main shape (1.0.28). Six rings is the most an outline has.
  ...Array.from({ length: 7 }, (_, ring) => choice(`shapeRing${ring}`, 'same', ['same', ...SHAPES])),
  num('variation', 0, 0, 1), // 1 until 1.0.10: see olderThan
  int('seed', 1, 0, 999999),
];

export const defaults = () => Object.fromEntries(PARAM_DEFS.map(d => [d.key, d.def]));

function cleanValue(def, value) {
  if (def.type === 'choice') return def.choices.includes(value) ? value : def.def;
  if (def.type === 'bool') {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return def.def;
  }
  const isText = typeof value === 'string' && value.trim() !== '';
  const n = typeof value === 'number' || isText ? Number(value) : NaN;
  if (!Number.isFinite(n)) return def.def;
  const clamped = Math.min(def.max, Math.max(def.min, n));
  return def.type === 'int' ? Math.round(clamped) : clamped;
}

export function sanitize(obj) {
  const src = obj && typeof obj === 'object' ? obj : {};
  return Object.fromEntries(PARAM_DEFS.map(d => [d.key, cleanValue(d, src[d.key])]));
}

/** A link to a design. It starts with the version that made it, so feedback on a link names its version. */
export function encodeHash(params) {
  const q = new URLSearchParams({ v: VERSION });
  for (const d of PARAM_DEFS) if (params[d.key] !== d.def) q.set(d.key, String(params[d.key]));
  return `#${q}`;
}

/** The version a link was made with, or null for a link from before links carried one. */
export const linkVersion = str => new URLSearchParams(str.replace(/^#/, '')).get('v');

/** True when version `made` (like '1.0.9') came before `than`. */
export const olderThan = (made, than) => {
  const a = String(made).split('.').map(Number), b = than.split('.').map(Number);
  for (let i = 0; i < b.length; i++) if ((a[i] || 0) !== b[i]) return (a[i] || 0) < b[i];
  return false;
};
/** Settings whose default changed: links and presets from before the change left them out, meaning the old one. */
const OLD_DEFAULTS = [{ key: 'variation', until: '1.0.10', value: 1 }, { key: 'footMarks', until: '1.0.14', value: true },
  { key: 'numbers', until: '1.0.26', value: true }];
// A design with settings but no version is from before versions were recorded (1.0.4), so it is old too.
function withOldDefaults(raw, made = Object.keys(raw).length ? '0' : null) {
  if (!made) return raw;
  const out = { ...raw };
  for (const { key, until, value } of OLD_DEFAULTS) if (!(key in out) && olderThan(made, until)) out[key] = value;
  return out;
}

export function decodeHash(str) {
  const raw = Object.fromEntries(new URLSearchParams(str.replace(/^#/, '')));
  return sanitize(withOldDefaults(raw, raw.v ?? undefined));
}

export const toPreset = params => JSON.stringify({ version: 1, generator: VERSION, params }, null, 2);

export function fromPreset(str) {
  try {
    const preset = JSON.parse(str);
    return sanitize(withOldDefaults(preset?.params ?? {}, preset?.generator));
  } catch {
    return defaults();
  }
}
