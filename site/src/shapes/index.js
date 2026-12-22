// Every petal shape, one file each. To add a shape: copy the file of one of its kind, change it, and list it
// below. A shape file holds only its own geometry and how the Petals settings apply to it; the engines that
// turn it into parts are leafShape (petalShape.js) for leaves and tileShape (hornShape.js) for full tiles.
//
// A leaf: { id, name, kind: 'leaf', outline(t, sharpness, root), section(...), grid?, cup?, flare?, sizeScale? }
// A full tile: { id, name, kind: 'tile', closeIn, flick, wave?, flat?, profile(s, tip, full), section?(a, s, ridge) }
// Both: controls, the Petals settings it relabels ('Label') or does not use (null); suggested, the Petals settings
// it starts from when picked.
import agave from './agave.js';
import echeveria from './echeveria.js';
import quill from './quill.js';
import teardrop from './teardrop.js';
import faceted from './faceted.js';
import pinecone from './pinecone.js';
import horn from './horn.js';
import sprout from './sprout.js';
import tentacle from './tentacle.js';
import crystal from './crystal.js';
import lotus from './lotus.js';
import shell from './shell.js';
import flame from './flame.js';

/** In the order the shape picker shows them. The order is also the order of the `shape` setting's choices. */
export const SHAPE_LIST = [agave, echeveria, quill, teardrop, faceted, pinecone, horn, sprout, tentacle, crystal, lotus, shell, flame];
const BY_ID = new Map(SHAPE_LIST.map(s => [s.id, s]));

export const SHAPES = SHAPE_LIST.map(s => s.id);
export const LEAVES = SHAPE_LIST.filter(s => s.kind === 'leaf').map(s => s.id);
export const HORNS = SHAPE_LIST.filter(s => s.kind === 'tile').map(s => s.id);

export const shapeOf = id => BY_ID.get(id) ?? agave;
/** Full-tile shapes stand over the LED as a hollow shell. */
export const isHorn = id => shapeOf(id).kind === 'tile';
/** How far tips may close in when leaning in; 0 for shapes that cannot lean in. */
export const closeIn = id => shapeOf(id).closeIn ?? 0;
/** Length of a petal of this shape, as a share of the usual. */
export const sizeScale = id => shapeOf(id).sizeScale ?? 1;

/** The Petals settings of each kind of shape, in order: [key, label, advanced]. */
const KIND_CONTROLS = {
  leaf: [
    ['reach', 'Reach (x hex size)'], ['widthRatio', 'Width (x length)'], ['widest', 'Widest point'], ['waist', 'Narrow stem'],
    ['tipSharpness', 'Tip sharpness'], ['ridgeCup', 'Ridge or cup depth'], ['ruffle', 'Edge ruffle'],
    ['tipCurl', 'Tip curl'], ['arch', 'Arch'], ['bladeTwist', 'Twist along its length'], ['sideBend', 'Sideways bend'],
    ['thickness', 'Thickness (mm)', true], ['ruffleWaves', 'Ruffles along the edge', true],
  ],
  tile: [
    ['reach', 'Height (x hex size)'], ['widthRatio', 'Fullness'], ['widest', 'Taper'], ['tipSharpness', 'Tip sharpness'],
    ['ridgeCup', 'Ridges'], ['tipCurl', 'Tip flick'], ['bladeTwist', 'Ridges turn'], ['sway', 'Sway'],
    ['thickness', 'Wall (mm)', true],
  ],
};
/** Every key any shape's Petals section can show. */
export const PETAL_KEYS = [...new Set(Object.values(KIND_CONTROLS).flat().map(([key]) => key))];

/** The Petals settings shape `id` uses: { key, label, advanced }[]. */
export function petalControls(id) {
  const shape = shapeOf(id), own = shape.controls ?? {};
  return KIND_CONTROLS[shape.kind]
    .filter(([key]) => own[key] !== null)
    .map(([key, label, advanced = false]) => ({ key, label: own[key] ?? label, advanced }));
}

/** Petals settings a shape starts from when picked, besides the defaults. */
export const suggestedFor = id => shapeOf(id).suggested ?? {};
