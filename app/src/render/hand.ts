/**
 * One hand of the Stick+ figure (decision 4 of
 * `docs/changes/98-hand-shapes/design.md`; FIGURE-22.1 to FIGURE-22.3): a palm,
 * four fingers of three parts and a thumb of two.
 *
 * A shape is a row of angles, and a hand between shapes has the weighted mean of
 * their rows, so its fingers curl and never shrink. The sizes and angles are those
 * the owner approved in the trials of #98.
 *
 * Every part is a `Group` with its origin at the part's base and the part along its
 * local -y. It holds two blocks of half the thickness: `...Palm` in the palm's colour
 * on the side the palm faces, and `...Back` in the back's colour on the other.
 *
 * Lengths are in metres, in the wrist's local frame: the fingertips are towards -y,
 * the thumb is on the +z side in both hands, and the palm faces -x or +x.
 */

import {
  type BufferGeometry,
  ExtrudeGeometry,
  Group,
  type Material,
  MathUtils,
  Mesh,
  Shape,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HAND_SHAPES, type HandShape, type HandWeights } from '../skeleton/types';

/** One number for each finger: index, middle, ring and little. */
type PerFinger = readonly [number, number, number, number];

/** The angles of a hand, in degrees, and the one factor beside them. */
interface HandAngles {
  /** How far each part of each finger bends towards the palm, from the part before it. */
  readonly bend1: PerFinger;
  readonly bend2: PerFinger;
  readonly bend3: PerFinger;
  /** The angle between two neighbouring fingers; negative brings their tips together. */
  readonly fan: number;
  /**
   * The direction of each part of the thumb, in the hand's own frame. Down: 0 is
   * towards the fingertips, 90 square to them. Across: 0 is to the thumb's side, 90 to
   * where the palm faces, 180 to the little finger.
   */
  readonly thumb1Down: number;
  readonly thumb1Across: number;
  readonly thumb2Down: number;
  readonly thumb2Across: number;
  /** The thickness of the palm, as a factor. */
  readonly palmThickness: number;
}

const ANGLES: Readonly<Record<HandShape, HandAngles>> = {
  relaxed: {
    bend1: [15, 20, 25, 30],
    bend2: [15, 15, 17, 20],
    bend3: [8, 8, 9, 10],
    fan: 2.5,
    thumb1Down: 25,
    thumb1Across: 30,
    thumb2Down: 15,
    thumb2Across: 62,
    palmThickness: 1,
  },
  settled: {
    bend1: [5, 7, 10, 15],
    bend2: [8, 8, 9, 10],
    bend3: [4, 4, 5, 5],
    fan: 3.2,
    thumb1Down: 32,
    thumb1Across: 14,
    thumb2Down: 24,
    thumb2Across: 28,
    palmThickness: 1.2,
  },
  fist: {
    bend1: [86, 86, 86, 86],
    bend2: [98, 98, 98, 98],
    bend3: [70, 70, 70, 70],
    fan: 0,
    thumb1Down: 66,
    thumb1Across: 84,
    thumb2Down: 70,
    thumb2Across: 170,
    palmThickness: 1.1,
  },
  hook: {
    bend1: [45, 45, 45, 45],
    bend2: [15, 15, 15, 15],
    bend3: [8, 8, 8, 8],
    fan: -6,
    thumb1Down: 24,
    thumb1Across: 108,
    thumb2Down: 26,
    thumb2Across: 112,
    palmThickness: 1,
  },
};

/** The size of a part: along the hand, across the palm, and from palm to back. */
interface PartSize {
  readonly length: number;
  readonly width: number;
  readonly thickness: number;
}

/** The gap between the wrist and the palm. */
const HAND_GAP = 0.02;

const PALM: PartSize = { length: 0.078, width: 0.08, thickness: 0.034 };
/** The palm's middle, from the middle finger towards the thumb: that finger is not in its middle. */
const PALM_SIDE = -0.0085;
/** How much narrower the palm is at the wrist than at the knuckles, as a part of its width. */
const PALM_NARROWING = 0.28;

/** The parts of a finger from the knuckle: the length of the middle finger's, and the bend. */
const FINGER_PARTS = [
  { length: 0.038, taper: 1, bend: 'bend1' },
  { length: 0.028, taper: 0.95, bend: 'bend2' },
  { length: 0.022, taper: 0.88, bend: 'bend3' },
] as const satisfies readonly { length: number; taper: number; bend: keyof HandAngles }[];

const FINGER_THICKNESS = 0.022;

/**
 * The fingers. `side` is where one stands, from the middle finger towards the thumb;
 * `knuckle` how much nearer to the wrist than the middle one's; `length` its length as a
 * part of that finger's; `fan` how many gaps it is away from it.
 */
const FINGERS = [
  { name: 'Index', side: 0.0205, knuckle: 0.003, length: 0.92, width: 0.0185, fan: 1 },
  { name: 'Middle', side: 0, knuckle: 0, length: 1, width: 0.019, fan: 0 },
  { name: 'Ring', side: -0.0203, knuckle: 0.004, length: 0.93, width: 0.0182, fan: -1 },
  { name: 'Little', side: -0.0392, knuckle: 0.011, length: 0.74, width: 0.0158, fan: -2 },
] as const;

const THUMB_1: PartSize = { length: 0.048, width: 0.025, thickness: 0.025 };
const THUMB_2: PartSize = { length: 0.035, width: 0.021, thickness: 0.023 };

/** The thumb's base: towards the palm side, below the wrist, and towards the thumb's side. */
const THUMB_BASE = { palm: 0.006, below: 0.04, side: 0.026 } as const;

/** How much nearer to the wrist the arc of the knuckles is, at `side` from the middle finger. */
const knuckleAt = (side: number): number =>
  side > 0 ? 0.003 * (side / 0.0205) ** 2 : 0.011 * (side / 0.0392) ** 2;

/** How much longer a block is than its part, so that no gap opens where two parts bend. */
const BLOCK_OVERLAP = 0.004;
const BLOCK_EDGE_RADIUS = 0.006;
/** One: a second step is hardly visible, and made a frame 30% slower without a GPU. */
const BLOCK_EDGE_SEGMENTS = 1;

/** The geometries of half a part's thickness, which both hands share. */
export interface HalfBlocks {
  /** The palm's. */
  readonly palm: BufferGeometry;
  /** A block: one geometry for all parts of that size. */
  block(size: PartSize): BufferGeometry;
}

/** How far the palm's edges are cut off, and into how many steps its curved end is drawn. */
const PALM_EDGE = 0.005;
const PALM_STEPS = 6;

/**
 * Half the palm's thickness, flat, narrower towards the wrist, with its other end along
 * the arc of the knuckles. Its origin is the middle of the palm.
 */
function createPalmGeometry(): BufferGeometry {
  const halfWidth = PALM.width / 2 - PALM_EDGE;
  const halfThickness = PALM.thickness / 4 - PALM_EDGE;
  // Points along both long sides, for the curve.
  const profile = new Shape();
  profile.moveTo(halfThickness, -halfWidth);
  for (let step = 1; step <= PALM_STEPS; step++) {
    profile.lineTo(halfThickness, halfWidth * ((2 * step) / PALM_STEPS - 1));
  }
  for (let step = PALM_STEPS; step >= 0; step--) {
    profile.lineTo(-halfThickness, halfWidth * ((2 * step) / PALM_STEPS - 1));
  }
  const depth = PALM.length + BLOCK_OVERLAP - 2 * PALM_EDGE;
  const geometry = new ExtrudeGeometry(profile, {
    depth,
    bevelThickness: PALM_EDGE,
    bevelSize: PALM_EDGE,
    bevelSegments: 1,
  });
  // The profile's x is the hand's x and its y the hand's z; the extrusion runs along y.
  geometry.translate(0, 0, -depth / 2);
  geometry.rotateX(Math.PI / 2);
  const place = geometry.getAttribute('position');
  for (let i = 0; i < place.count; i++) {
    const side = place.getZ(i);
    /** 0 at the knuckles, 1 at the wrist. */
    const up = place.getY(i) / PALM.length + 0.5;
    place.setY(i, place.getY(i) + knuckleAt(side + PALM_SIDE) * (1 - up));
    place.setZ(i, side * (1 - PALM_NARROWING * up));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Creates the blocks' geometries as they are needed; `own` takes each, to release it later. */
export function createHalfBlocks(own: (geometry: BufferGeometry) => void): HalfBlocks {
  const blocks = new Map<string, BufferGeometry>();
  const palm = createPalmGeometry();
  own(palm);
  const block = (size: PartSize): BufferGeometry => {
    const key = `${size.length} ${size.width} ${size.thickness}`;
    let geometry = blocks.get(key);
    if (geometry === undefined) {
      geometry = new RoundedBoxGeometry(
        size.thickness / 2,
        size.length + BLOCK_OVERLAP,
        size.width,
        BLOCK_EDGE_SEGMENTS,
        BLOCK_EDGE_RADIUS,
      );
      blocks.set(key, geometry);
      own(geometry);
    }
    return geometry;
  };
  return { palm, block };
}

export interface HandOptions {
  readonly side: 'left' | 'right';
  /** Where the palm faces along the wrist's local x. */
  readonly palmSide: 1 | -1;
  /** The wrist's frame, which the hand's parts are added to. */
  readonly wrist: Group;
  /** Shared by both hands. */
  readonly blocks: HalfBlocks;
  readonly palmMaterial: Material;
  readonly backMaterial: Material;
}

/** One hand of the figure. */
export interface Hand {
  /** Gives the hand the shape of these weights. Reads them, never keeps or changes them. */
  setShape(weights: HandWeights): void;
}

/** The mean of one number of the table of shapes, weighted by `weights`. */
function meanOf(weights: HandWeights, angleOf: (angles: HandAngles) => number): number {
  let sum = 0;
  for (const shape of HAND_SHAPES) sum += weights[shape] * angleOf(ANGLES[shape]);
  return sum;
}

/** Creates a hand in the wrist's frame. It has no shape until `setShape` gives it one. */
export function createHand({
  side,
  palmSide,
  wrist,
  blocks,
  palmMaterial,
  backMaterial,
}: HandOptions): Hand {
  const addPart = (parent: Group, name: string, size: PartSize): Group => {
    const part = new Group();
    part.name = name;
    const palm = new Mesh(blocks.block(size), palmMaterial);
    palm.name = `${name}Palm`;
    palm.position.set((palmSide * size.thickness) / 4, -size.length / 2, 0);
    const back = new Mesh(blocks.block(size), backMaterial);
    back.name = `${name}Back`;
    back.position.set((-palmSide * size.thickness) / 4, -size.length / 2, 0);
    part.add(palm, back);
    parent.add(part);
    return part;
  };

  const palm = new Group();
  palm.name = `${side}Hand`;
  palm.position.set(0, -HAND_GAP - PALM.length / 2, PALM_SIDE);
  const palmMesh = new Mesh(blocks.palm, palmMaterial);
  palmMesh.name = `${side}Palm`;
  palmMesh.position.x = (palmSide * PALM.thickness) / 4;
  const backMesh = new Mesh(blocks.palm, backMaterial);
  backMesh.name = `${side}HandBack`;
  backMesh.position.x = (-palmSide * PALM.thickness) / 4;
  palm.add(palmMesh, backMesh);
  wrist.add(palm);

  // Fingers: each part hangs at the end of the one before, and turns with it. Only
  // the first stands beside the other fingers and takes the finger's fan.
  const fingerParts = FINGERS.flatMap((finger, number) => {
    let parent = wrist;
    let base = HAND_GAP + PALM.length - finger.knuckle;
    return FINGER_PARTS.map(({ length, taper, bend }, index) => {
      const first = index === 0;
      const size: PartSize = {
        length: length * finger.length,
        width: finger.width * taper,
        thickness: FINGER_THICKNESS * taper,
      };
      const group = addPart(parent, `${side}${finger.name}${index + 1}`, size);
      group.position.set(0, -base, first ? finger.side : 0);
      // The fan first, then the bend.
      group.rotation.order = 'ZXY';
      parent = group;
      base = size.length;
      return { group, number, bend, fan: first ? finger.fan : 0 };
    });
  });

  // Thumb: both parts hang in the wrist's frame, since their directions are the hand's.
  const thumb1 = addPart(wrist, `${side}Thumb1`, THUMB_1);
  const thumb2 = addPart(wrist, `${side}Thumb2`, THUMB_2);
  thumb1.position.set(palmSide * THUMB_BASE.palm, -THUMB_BASE.below, THUMB_BASE.side);
  // Down first, then across.
  thumb1.rotation.order = 'YXZ';
  thumb2.rotation.order = 'YXZ';
  const turnThumb = (part: Group, down: number, across: number): void => {
    part.rotation.set(-MathUtils.degToRad(down), palmSide * MathUtils.degToRad(across), 0);
  };

  return {
    setShape: (weights) => {
      palm.scale.x = meanOf(weights, (angles) => angles.palmThickness);

      const gap = MathUtils.degToRad(meanOf(weights, (angles) => angles.fan));
      for (const { group, number, bend, fan } of fingerParts) {
        const angle = MathUtils.degToRad(meanOf(weights, (angles) => angles[bend][number]));
        group.rotation.set(-fan * gap, 0, palmSide * angle);
      }

      turnThumb(
        thumb1,
        meanOf(weights, (angles) => angles.thumb1Down),
        meanOf(weights, (angles) => angles.thumb1Across),
      );
      turnThumb(
        thumb2,
        meanOf(weights, (angles) => angles.thumb2Down),
        meanOf(weights, (angles) => angles.thumb2Across),
      );
      // The second part starts where the first one ends.
      thumb2.position
        .set(0, -THUMB_1.length, 0)
        .applyQuaternion(thumb1.quaternion)
        .add(thumb1.position);
    },
  };
}
