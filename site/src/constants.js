// Fixed design values, in millimetres. See docs/spec.md, "Conventions and design values".
export const WALL = 3;
export const PLATE = 2;
export const BOLT_D = 3.4;
export const BOLT_Z1 = 4;
export const NUT_AF = 5.7;
export const NUT_DEPTH = 1.5;
export const CONE_BASE_D = 5;
export const CONE_TIP_D = 2;
export const CONE_H = 1.5;
export const CONE_U = -7;        // negative: keeps the wire gaps away from the cleat post
export const CONE_Z = 4;
export const LABEL_H = 6;         // neighbour's number on each face
export const LABEL_U = -7.5;      // the wire gap sits below it, at the same place along the face
export const LABEL_Z = 10.5;
export const LABEL_RECESS = 0.8;
export const RECESS = 0.6;
export const NUM_H = 6;
export const NUM_X = -16.5;
export const UP_SIZE = 4;
export const UP_X = 16.5;
export const MARK_Y = -9.5;       // number and triangle sit beside the LED
export const PIN_D = 5;
export const PIN_FLAT = 1.9;
export const PIN_SPOTS = [[16.5, 9.5], [-16.5, 9.5]]; // both above the middle, so a petal fits one way only
export const BOSS_D = 9;
export const BOSS_H = 3;
export const PIN_IN_BASE = 4.7;
export const PIN_IN_PETAL = 4;
export const POST_D = 7;
export const POST_Y = 21.5;       // in the top corner, clear of the LED's mounting ears
export const PILOT_D = 2.7;
export const PILOT_DEPTH = 8;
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
