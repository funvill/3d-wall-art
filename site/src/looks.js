// Whole designs to start from. Each lists only what differs from the defaults.
import { defaults } from './params.js';

export const LOOKS = {
  Succulent: {},
  'Ocean swell': { shape: 'horn', outline: 'round', diameter: 320, lean: 'in', widthRatio: 0.65 },
  'Lotus buds': { shape: 'lotus', outline: 'rectangle', panelWidth: 360, panelHeight: 260, blendSize: 1, tiltCentre: 48, tiltRim: 62, reach: 1.9, widthRatio: 0.42, tipSharpness: 1 },
  'Sweeping sprouts': { shape: 'sprout', outline: 'rectangle', panelWidth: 300, panelHeight: 300, lean: 'sweep', tiltCentre: 75, tiltRim: 50, blendSize: 0.65 },
  'Crystal burst': { shape: 'crystal', rings: 2, tiltCentre: 72, tiltRim: 52, blendSize: 0.6 },
  Tentacles: { shape: 'tentacle', rings: 2, reach: 1.9, tiltCentre: 70, tiltRim: 50, twist: 30 },
  'Flame flower': { shape: 'flame', rings: 2, reach: 1.8, widthRatio: 0.5, twist: 25 },
  'Scallop shells': { shape: 'shell', rings: 2, reach: 1.2, widthRatio: 0.75 },
};

/** What fits this printer, these LEDs and these bases stays as it is. */
const KEPT = ['hexSize', 'depth', 'numbers', 'footMarks', 'minWall', 'clearance', 'ledHole', 'basePieces', 'printAs', 'variation', 'seed'];

export const applyLook = (params, name) =>
  ({ ...defaults(), ...LOOKS[name], ...Object.fromEntries(KEPT.map(k => [k, params[k]])) });
