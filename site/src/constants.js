// Fixed design values, in millimetres. See docs/spec.md, "Conventions and design values".
export const WALL = 3;
export const PLATE = 2;
export const BOLT_D = 3.4;
export const BOLT_Z1 = 10.5;      // above the wire gap, which sits in the middle of every face
export const NUT_AF = 5.9;        // a nut pocket in every face; the screw head sits in the one opposite
export const NUT_DEPTH = 1.5;
export const CONE_BASE_D = 5;
export const CONE_TIP_D = 2;
export const CONE_H = 1.5;
export const CONE_U = -7;        // every face: a peg at u = −7 and a socket at u = +7, so any face meets any face
export const CONE_Z = 4;
export const LABEL_H = 5;         // numbers on the underside of a base's plate
export const LABEL_R = 17;        // a neighbour's number sits this far out toward the face it names
export const BASE_NUM_Y = -9.5;   // the base's own number, below the LED hole; its up mark is above it
export const RECESS = 0.6;
export const NUM_H = 7.2;         // the rest are the marks under a petal's foot: capital height in Bead Medium Open (1.0.16)
export const NUM_X = -16.5;
export const UP_SIZE = 4;
export const UP_X = 16.5;
export const MARK_Y = -9.5;
/** Corner k of a pointy-top hex, r from its middle: k = 0 is at 30°, then every 60° anticlockwise. */
export const hexCorner = (k, r) => [r * Math.cos((30 + 60 * k) * Math.PI / 180), r * Math.sin((30 + 60 * k) * Math.PI / 180)];
export const CORNER = { TOP: 1, BOTTOM: 4 };
export const PIN_R = Math.hypot(16.5, 9.5); // 19.05: pins sit this far out, toward the corners
export const PIN_D = 1.75;        // pins are cut from 1.75 mm filament (1.0.7; printed 5 mm D-pins before)
export const PIN_HOLE_EXTRA = 0.15; // mm more all round than the fit clearance: small holes print that much undersize (1.0.19)
export const PIN_MOUTH = 0.8;     // mm a pin hole widens, at 45°, where it opens on the bed (1.0.19)
export const POST_SPOKES = { count: 8, wide: 1.5, high: 1.5, reach: 3 }; // ribs out from a post on the bed, as thick as a wall needs to be (1.0.19)
export const PIN_LEN = 9;         // cut length
export const PIN_LEN_RANGE = [8, 10]; // any cut length in here works
export const PIN_SPOTS = [0, 2, 4].map(k => hexCorner(k, PIN_R)); // a petal's three pins, a third of a turn apart; a base has a hole in all six corners
export const BOSS_D = 6;
export const BOSS_H = 3;
export const PIN_IN_BASE = 5;     // the holes in a base have no floor, so a long pin just goes further in
export const PIN_IN_PETAL = 4;   // blind: the pins are glued into the petal first
export const POST_D = 7;
export const POST_Y = PIN_R;      // cleat posts in the top and bottom corners, each under a pin hole
export const PILOT_D = 2.7;
export const NOTCH_W = 6;         // wire gap in the back rim of every face
export const NOTCH_H = 6;
export const FOOT_T = 6;      // hex foot under every petal
export const FOOT_GAP = 0.3;  // set back on each side, so feet never rub
export const ROOT_T = 7;      // petal thickness where it leaves the foot
export const CLEAT_T = 11;
export const CLEAT_Y = POST_Y;
export const CLEAT_MAX_LEN = 200;

// The LED, measured from the real one: a 12 mm pixel in a clear box, on a flat three-wire cable.
// Its z runs from the front of the box toward the viewer.
export const LED_BOX = [22, 20, 10];   // wires leave the two ends of the 22 mm side
export const LED_EAR = { d: 5, hole: 2.5, t: 1.5, y: 12.2, z: -8 }; // two screw ears, read off the photos
export const LED_NECK_D = 11;          // goes through the hole in the plate
export const LED_CLIP_D = 12;          // tabs that snap behind the plate
export const LED_CLIP_Z = [2.5, 6.5];
export const LED_LENS_D = 8;
export const LED_LENS_TOP = 13;
export const LED_WIRE = [4, 6, 2];     // a stub of the cable: length, width, thickness
export const LED_WELL_D = 13.5;        // hole through the petal's foot, clear of the tabs
export const LED_CLEAR = 1.5;          // air kept between lens and petals

// Printing limits
export const BED = [250, 210, 210]; // Prusa MK3.5 build volume
export const MAX_OVERHANG = 45;     // degrees from upright a wall can lean without support
export const MAX_INSIDE_OVERHANG = 55; // the hidden inside of a hollow tile's thin wall, held up by the wall itself (1.0.18)
