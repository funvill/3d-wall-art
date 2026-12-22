// The editor's four steps: which settings each one shows, when, by what name, and in what words.
// The page is built from this table, so every setting has exactly one home (tests/steps.test.js checks it).
import { PARAM_DEFS } from './params.js';
import { closeIn, isHorn, petalControls, PETAL_KEYS, shapeOf, SHAPE_LIST } from './shapes/index.js';
import { layout } from './hexgrid.js';
import { shapeAt } from './pose.js';
import { printingLines } from './printcheck.js';

export const STEP_NAMES = ['Wall', 'Petals', 'Arrangement', 'Check and print'];

/** The Petals settings under headings, in the order the page shows them. Thickness and ruffle waves are under More. */
export const PETAL_GROUPS = [
  ['Outline', ['reach', 'widthRatio', 'widest', 'waist', 'tipSharpness']],
  ['Surface', ['ridgeCup', 'ruffle']],
  ['Bend', ['tipCurl', 'arch', 'bladeTwist', 'sideBend', 'sway']],
  ['Shape by ring', Array.from({ length: 7 }, (_, ring) => `shapeRing${ring}`)],
];

const DEF = new Map(PARAM_DEFS.map(d => [d.key, d]));
const never = () => false, always = () => true;
const fmt = v => String(Number(Number(v).toFixed(2)));
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Slider steps, as in the old editor. */
const INC = {
  diameter: 5, panelWidth: 5, panelHeight: 5, depth: 1, reach: 0.05, widthRatio: 0.01, tipSharpness: 0.05, ridgeCup: 0.05, tipCurl: 0.05,
  thickness: 0.1, blendSize: 0.05, variation: 0.05, sideBend: 0.05, ruffle: 0.05, sway: 0.05, turn: 1, rimSize: 0.05, tiltCurve: 0.05,
  widest: 0.05, waist: 0.05, arch: 0.05, bladeTwist: 0.05, varyLength: 0.05, varyTilt: 0.05, varyTurn: 0.05, tiltCentre: 1, tiltRim: 1, twist: 1, minWall: 0.1, clearance: 0.01, ledHole: 0.1,
};

/** The angle a petal really gets: full tiles stand between 45° and 88°. */
const realTilt = (value, params) => (isHorn(params.shape) ? Math.min(88, Math.max(45, value)) : value);
const tiltWords = (value, params) => {
  const a = realTilt(value, params);
  return `${fmt(a)}°, ${a < 45 ? 'nearly flat' : a < 58 ? 'half open' : a < 70 ? 'standing up' : 'upright'}`;
};
/** The rings this wall has, from the centre out. */
const ringsOf = params => {
  const lay = layout(params);
  return lay.error ? [] : [...new Set(lay.bases.map(b => b.ring))];
};
/** Every shape on the wall: the main one first, then any ring's own. */
export const shapesInUse = params => [...new Set([params.shape, ...ringsOf(params).map(r => shapeAt(params, r))])];
const canLeanIn = params => shapesInUse(params).some(s => closeIn(s) > 0);
const anyLeaf = params => shapesInUse(params).some(s => !isHorn(s));

/** Ends of the Petals sliders, in words, for leaves and for full tiles. */
const PETAL_ENDS = {
  leaf: {
    reach: ['short', 'long'], widthRatio: ['narrow', 'wide'], tipSharpness: ['round', 'sharp'], ridgeCup: ['flat', 'deep'],
    tipCurl: ['down', 'up'], sideBend: ['left', 'right'], ruffle: ['smooth', 'wavy'], thickness: ['thin', 'thick'], ruffleWaves: ['few', 'many'],
    widest: ['near the root', 'near the tip'], waist: ['none', 'thin stem'], arch: ['bows back', 'bows forward'], bladeTwist: ['left', 'right'],
  },
  tile: {
    reach: ['low', 'tall'], widthRatio: ['slim', 'full'], tipSharpness: ['round', 'sharp'], ridgeCup: ['none', 'strong'],
    tipCurl: ['down', 'up'], sway: ['straight', 'wavy'], thickness: ['thin', 'thick'],
    widest: ['narrows early', 'stays full'], bladeTwist: ['left', 'right'],
  },
};
const PETAL_UNITS = { reach: ' × base', thickness: ' mm', ruffleWaves: ' waves' };

/** The shape whose name for setting `key` the page uses: the main shape if it has the setting, else the first other one. */
const ownerOf = (params, key) => shapesInUse(params).find(s => petalControls(s).some(c => c.key === key));
const controlOf = (params, key) => petalControls(ownerOf(params, key) ?? params.shape).find(c => c.key === key);

// With a shape per ring, the Petals settings are those of every shape on the wall; each applies where its shape uses it.
const petalSetting = key => ({
  key, step: 2,
  // The shape's own name for it, without the unit in brackets: the readout says the unit.
  label: params => (controlOf(params, key)?.label ?? key).replace(/\s*\(.*\)$/, ''),
  show: params => Boolean(ownerOf(params, key)),
  more: params => controlOf(params, key)?.advanced ?? false,
  ends: params => PETAL_ENDS[shapeOf(ownerOf(params, key) ?? params.shape).kind][key] ?? ['', ''],
  unit: PETAL_UNITS[key] ?? '',
});

/** One choice per ring, shown for the rings the wall has. */
const ringShape = ring => S(`shapeRing${ring}`, 2, {
  label: ring === 0 ? 'Centre' : `Ring ${ring}`,
  show: params => ringsOf(params).includes(ring),
  choices: [{ value: 'same', label: 'Same as the shape above' }, ...SHAPE_LIST.map(s => ({ value: s.id, label: s.name.split(',')[0] }))],
});

const S = (key, step, rest = {}) => ({ key, step, more: never, show: always, unit: '', ...rest });

export const SETTINGS = [
  // 1: Wall
  S('outline', 1, {
    label: 'Outline',
    choices: [{ value: 'hex', label: 'Hexagon' }, { value: 'round', label: 'Round' }, { value: 'rectangle', label: 'Rectangle' }],
  }),
  S('rings', 1, { label: 'Rings', show: p => p.outline === 'hex', words: v => `${plural(v, 'ring')} round the middle`, ends: ['1', '5'] }),
  S('diameter', 1, { label: 'Diameter', show: p => p.outline === 'round', unit: ' mm' }),
  S('panelWidth', 1, { label: 'Width', show: p => p.outline === 'rectangle', unit: ' mm' }),
  S('panelHeight', 1, { label: 'Height', show: p => p.outline === 'rectangle', unit: ' mm' }),
  S('hollow', 1, {
    label: 'Empty middle', more: always, max: p => (p.outline === 'hex' ? p.rings : 4),
    words: v => (v === 0 ? 'none' : plural(v, 'ring')),
  }),
  S('depth', 1, { label: 'Base depth', more: always, unit: ' mm' }),
  S('numbers', 1, { label: 'Numbers on the bases', more: always }),

  // 2: Petals
  S('shape', 2, { label: 'Shape' }),
  ...PETAL_KEYS.map(petalSetting),
  ...Array.from({ length: 7 }, (_, ring) => ringShape(ring)),

  // 3: Arrangement
  S('tiltCentre', 3, {
    label: 'Tilt at the centre', words: tiltWords, ends: p => (isHorn(p.shape) ? ['45°', 'upright'] : ['flat', 'upright']),
    show: p => !(canLeanIn(p) && p.lean === 'in'),
  }),
  S('tiltRim', 3, { label: 'Tilt at the rim', words: tiltWords, ends: p => (isHorn(p.shape) ? ['45°', 'upright'] : ['flat', 'upright']) }),
  S('lean', 3, {
    label: 'Pointing',
    choices: [
      { value: 'out', label: 'Outward', note: 'away from the centre, like a flower' },
      { value: 'in', label: 'Inward', note: 'tips close toward the centre', disabled: p => (canLeanIn(p) ? '' : 'This shape cannot lean in, so it leans outward.') },
      { value: 'sweep', label: 'Sweep across', note: 'all one way, like grass in the wind' },
    ],
  }),
  S('twist', 3, { label: 'Spiral', unit: '°', ends: ['left', 'right'], words: v => (v === 0 ? 'none' : `${fmt(Math.abs(v))}° ${v < 0 ? 'left' : 'right'}`) }),
  S('variation', 3, {
    label: 'Variety', ends: ['all the same', 'most varied'],
    words: v => (v === 0 ? 'all the same' : v < 0.4 ? 'a little' : v < 0.8 ? 'some' : 'a lot'),
  }),
  S('blendSize', 3, { label: 'Centre petal size', more: always, unit: ' ×' }),
  S('rimSize', 3, { label: 'Rim petal size', more: always, unit: ' ×' }),
  S('tiltCurve', 3, {
    label: 'Tilt change', more: always, ends: ['early', 'late'],
    words: v => (v === 1 ? 'even from centre to rim' : v < 1 ? 'early, near the centre' : 'late, near the rim'),
  }),
  S('turn', 3, { label: 'Turn every petal', more: always, unit: '°' }),
  S('varyLength', 3, { label: 'Length variety', more: always, unit: ' ×' }),
  S('varyTilt', 3, { label: 'Tilt variety', more: always, unit: ' ×' }),
  S('varyTurn', 3, { label: 'Turn variety', more: always, unit: ' ×' }),
  S('ringCount', 3, { label: 'Petals on inner bases', more: always, show: anyLeaf }),
  S('extraReach', 3, { label: 'Inner rings with more petals', more: always, show: anyLeaf }),

  // 4: Check and print
  S('basePieces', 4, {
    label: 'How the bases print',
    choices: [
      { value: 'single', label: 'Each base on its own', note: 'the smallest prints, the most parts to put together' },
      { value: 'rows', label: 'Rows of up to 4 bases', note: 'fewer parts to line up' },
      { value: 'clusters', label: 'Clusters of up to 7 bases', note: 'the fewest parts; needs a bigger printer' },
    ],
  }),
  S('printAs', 4, {
    label: 'How the petals print',
    choices: [
      { value: 'parts', label: 'Petals separate', note: 'each petal presses onto pins in its base' },
      {
        value: 'joined', label: 'Petals joined over each piece', note: 'the petals on one base piece print as one part',
        disabled: p => (p.basePieces === 'single' ? 'With single bases there is nothing to join: print the bases in rows or clusters first.' : ''),
      },
      { value: 'solid', label: 'Bases and petals as one solid', note: 'no pins, nothing to press in' },
    ],
  }),
  S('minWall', 4, { label: 'Minimum wall', more: always, unit: ' mm' }),
  S('clearance', 4, { label: 'Fit clearance', more: always, unit: ' mm' }),
  S('ledHole', 4, { label: 'LED hole', more: always, unit: ' mm' }),
  S('footMarks', 4, { label: 'Marks under petal feet', more: always }),
].map(s => {
  const def = DEF.get(s.key);
  return {
    ...s, type: def.type,
    min: s.min ?? (() => def.min), max: s.max ?? (() => def.max), inc: INC[s.key] ?? 1,
  };
});

/** The settings of step `n`, in order. */
export const settingsOf = n => SETTINGS.filter(s => s.step === n);
export const settingFor = key => SETTINGS.find(s => s.key === key);
export const shown = (setting, params) => setting.show(params);
export const labelOf = (setting, params) => (typeof setting.label === 'function' ? setting.label(params) : setting.label);
export const endsOf = (setting, params) => (typeof setting.ends === 'function' ? setting.ends(params) : setting.ends ?? null);
/** A value in words, for its readout and for screen readers. */
export const describe = (setting, value, params) => (setting.words ? setting.words(value, params) : `${fmt(value)}${setting.unit}`);
/** A choice setting's choices; `disabled` is the reason it cannot be picked, or ''. */
export const choicesOf = (setting, params) => setting.choices.map(c => ({ ...c, note: c.note ?? '', disabled: c.disabled?.(params) ?? '' }));

const LEANS = { out: 'outward', in: 'inward', sweep: 'sweeping' };
const OUTLINES = { hex: 'hexagon', round: 'round', rectangle: 'rectangle' };

/** One line under each step's name, so you can see what it holds without opening it. */
export function summaryOf(n, params) {
  if (n === 1) {
    const how = { hex: plural(params.rings, 'ring'), round: `${fmt(params.diameter)} mm across`, rectangle: `${fmt(params.panelWidth)} × ${fmt(params.panelHeight)} mm` };
    return `${OUTLINES[params.outline]}, ${how[params.outline]}`;
  }
  if (n === 2) {
    const shapes = shapesInUse(params), main = shapeOf(params.shape).name.split(',')[0];
    return shapes.length > 1 ? `${main} + ${shapes.length - 1} more` : main;
  }
  if (n === 3) {
    const lean = params.lean === 'in' && !canLeanIn(params) ? 'out' : params.lean;
    const rim = fmt(realTilt(params.tiltRim, params));
    return lean === 'in' ? `inward, ${rim}° at the rim` : `${LEANS[lean]}, ${fmt(realTilt(params.tiltCentre, params))}° to ${rim}°`;
  }
  return '';
}

/** "in ring 2", "in rings 1 to 3", "in the centre", or "from the centre to ring 2". */
function where(petals, lay) {
  const rings = [...new Set(petals.map(n => lay.bases.find(b => b.n === n)?.ring).filter(r => r !== undefined))].sort((a, b) => a - b);
  if (!rings.length) return '';
  const [lo, hi] = [rings[0], rings.at(-1)];
  if (lo === hi) return lo === 0 ? ', in the centre' : `, in ring ${lo}`;
  return lo === 0 ? `, from the centre to ring ${hi}` : `, in rings ${lo} to ${hi}`;
}

/**
 * The checks' findings, grouped by what to do about them. Each group names the steps whose settings can fix it.
 * `kind` is 'bad' for a problem and 'warn' for something that prints, but needs supports.
 */
export function problemGroups({ clashes, insertion, thin, printing }, lay) {
  const groups = [];
  const add = (id, kind, title, lines, steps, more = {}) => lines.length && groups.push({ id, kind, title, lines, steps, ...more });
  const touching = [...new Set(clashes.pairs.flatMap(p => [p.a, p.b]))];
  add('clash', 'bad', `${plural(touching.length, 'petal')} hit or nearly touch each other${where(touching, lay)}`,
    clashes.pairs.map(p => `petal ${p.a} ${p.kind === 'clash' ? 'hits' : 'nearly touches'} petal ${p.b}`), [2, 3]);
  const onBases = [...new Set(clashes.baseHits.map(h => h.petal))];
  add('base', 'bad', `${plural(onBases.length, 'petal')} hit${onBases.length === 1 ? 's' : ''} a base${where(onBases, lay)}`,
    clashes.baseHits.map(h => `petal ${h.petal} hits base ${h.base}`), [2, 3]);
  add('stuck', 'bad', `${plural(insertion.stuck.length, 'petal')} cannot be pressed in in order`,
    insertion.stuck.map(n => `petal ${n} cannot be inserted in order`), [3, 4]);
  const blocked = insertion.blocked ?? [];
  add('blocked', 'bad', `${plural(blocked.length, 'part')} cannot slide in beside the next`,
    blocked.map(([a, b]) => `part ${b} cannot slide in beside part ${a}: their petals are in the way`), [4]);
  add('thin', 'bad', 'Some walls are thinner than the minimum', thin, [2, 4]);
  const { problems, supports } = printingLines(printing);
  add('printing', 'bad', 'Some parts will not print well', problems, [2, 4], {
    big: printing.some(r => !r.fits), topples: printing.some(r => r.topples), thinPrint: printing.some(r => r.thinnest < r.minWall - 0.05),
  });
  add('supports', 'warn', 'Needs supports to print', supports, [2, 3]);
  return groups;
}

// ---------- what to try when the check finds a problem ----------
// Each suggestion is one change, applied with one click and undone with Undo; the check then says whether it worked.
// The order and the choices come from trying them on designs that fail (tools/try-fixes.mjs):
// slimmer petals part clashes best, less spiral frees petals that cannot be pressed in, and standing petals up
// takes away supports and clears clashes of flat petals, but does nothing for petals that sweep.

const SMALLER_PIECES = { clusters: 'rows', rows: 'single' };
const PIECE_WORDS = { single: 'each base on its own', rows: 'rows of up to 4 bases', clusters: 'clusters of up to 7 bases' };

/** Suggestions for one problem group: { text, step, patch }[], most likely to help first. */
export function fixesFor(group, params) {
  const out = [];
  const can = key => shown(settingFor(key), params);
  const def = key => DEF.get(key);
  const label = key => labelOf(settingFor(key), params);
  const change = (key, to, verb) => {
    const d = def(key), value = Math.min(d.max, Math.max(d.min, Number(fmt(to))));
    if (!can(key) || Math.abs(value - params[key]) < 1e-9) return;
    out.push({ text: `${verb}: ${label(key)} ${fmt(params[key])} → ${fmt(value)}`, step: settingFor(key).step, patch: { [key]: value } });
  };
  const slimmer = () => change('widthRatio', params.widthRatio - 0.1, 'Slimmer petals');
  const shorter = () => change('reach', params.reach * 0.85, 'Shorter petals');
  const lessSpiral = () => params.twist && change('twist', Math.round(params.twist / 2), 'Less spiral');
  const lessVariety = () => params.variation && change('variation', params.variation / 2, 'Less variety');
  const upright = () => {
    const [c, r] = [Math.min(75, params.tiltCentre + 10), Math.min(75, params.tiltRim + 10)];
    if (c === params.tiltCentre && r === params.tiltRim) return;
    const patch = { tiltCentre: c, tiltRim: r }, centre = can('tiltCentre');
    if (!centre) delete patch.tiltCentre;
    const from = centre ? `${fmt(realTilt(params.tiltCentre, params))}° and ${fmt(realTilt(params.tiltRim, params))}°` : `${fmt(realTilt(params.tiltRim, params))}°`;
    const to = centre ? `${fmt(realTilt(c, params))}° and ${fmt(realTilt(r, params))}°` : `${fmt(realTilt(r, params))}°`;
    if (from !== to) out.push({ text: `Stand the petals up: tilt ${from} → ${to}`, step: 3, patch });
  };
  const smallerPieces = () => {
    const next = SMALLER_PIECES[params.basePieces];
    if (next) out.push({ text: `Smaller printed pieces: ${PIECE_WORDS[next]}`, step: 4,
      patch: { basePieces: next, ...(next === 'single' && params.printAs === 'joined' ? { printAs: 'parts' } : {}) } });
  };
  const sweeps = params.lean === 'sweep';
  switch (group.id) {
    case 'clash':
      slimmer(); lessSpiral(); lessVariety();
      if (!sweeps) upright();
      shorter();
      break;
    case 'base':
      if (!sweeps) upright();
      shorter(); slimmer(); lessSpiral();
      break;
    case 'stuck':
      lessSpiral(); slimmer();
      if (!sweeps) upright();
      shorter();
      break;
    case 'blocked':
      smallerPieces();
      if (params.printAs !== 'parts') out.push({ text: 'Print the petals separate, each on its own pins', step: 4, patch: { printAs: 'parts' } });
      break;
    case 'thin':
      if (params.thickness < params.minWall) change('thickness', params.minWall, 'Thicker petals');
      if (params.minWall > def('minWall').def) change('minWall', def('minWall').def, 'Lower the minimum wall');
      break;
    case 'printing':
      if (group.big) {
        if (params.printAs === 'solid') out.push({ text: 'Print the petals separate, so the pieces are smaller', step: 4, patch: { printAs: 'parts' } });
        smallerPieces();
        shorter();
      }
      if (group.topples) { upright(); shorter(); }
      if (group.thinPrint) change('thickness', params.thickness + 0.5, 'Thicker petals');
      break;
    case 'supports':
      upright();
      break;
  }
  const seen = new Set(); // one of each, in the order found
  return out.filter(f => !seen.has(f.text) && seen.add(f.text));
}
