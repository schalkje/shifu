/**
 * One hand of the Stick+ figure (decision 4 of
 * `docs/changes/98-hand-shapes/design.md`; FIGURE-22.1 to FIGURE-22.3): a palm,
 * four fingers of three parts and a thumb of two.
 *
 * A shape is a row of angles, and a hand between shapes has the weighted mean of
 * their rows, so its fingers curl and never shrink. The sizes and angles are those
 * the owner approved in the trial of #98.
 *
 * Every part is a `Group` with its origin at the part's base and the part along its
 * local -y. It holds two blocks of half the thickness: `...Palm` in the palm's colour
 * on the side the palm faces, and `...Back` in the back's colour on the other.
 *
 * Lengths are in metres, in the wrist's local frame: the fingertips are towards -y,
 * the thumb is on the +z side in both hands, and the palm faces -x or +x.
 */

import { type BufferGeometry, Group, type Material, MathUtils, Mesh } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HAND_SHAPES, type HandShape, type HandWeights } from '../skeleton/types';

/** The angles of a hand, in degrees, and the one factor beside them. */
interface HandAngles {
  /** How far each part of a finger bends towards the palm, from the part before it. */
  readonly bend1: number;
  readonly bend2: number;
  readonly bend3: number;
  /** Turns the outer fingers apart, or together when negative; the inner ones a third of it. */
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
    bend1: 10,
    bend2: 14,
    bend3: 10,
    fan: 3,
    thumb1Down: 42,
    thumb1Across: 18,
    thumb2Down: 24,
    thumb2Across: 22,
    palmThickness: 1,
  },
  settled: {
    bend1: 3,
    bend2: 8,
    bend3: 8,
    fan: 7,
    thumb1Down: 62,
    thumb1Across: 5,
    thumb2Down: 42,
    thumb2Across: 8,
    palmThickness: 1.35,
  },
  fist: {
    bend1: 86,
    bend2: 98,
    bend3: 70,
    fan: 0,
    thumb1Down: 76,
    thumb1Across: 84,
    thumb2Down: 70,
    thumb2Across: 170,
    palmThickness: 1.1,
  },
  hook: {
    bend1: 45,
    bend2: 15,
    bend3: 8,
    fan: -9,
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

const PALM: PartSize = { length: 0.078, width: 0.086, thickness: 0.034 };

const FINGER_WIDTH = 0.0195;
const FINGER_THICKNESS = 0.024;

/** The parts of a finger from the knuckle, each with the angle that bends it. */
const FINGER_PARTS = [
  { length: 0.037, width: FINGER_WIDTH, thickness: FINGER_THICKNESS, bend: 'bend1' },
  { length: 0.028, width: FINGER_WIDTH, thickness: FINGER_THICKNESS, bend: 'bend2' },
  { length: 0.022, width: FINGER_WIDTH, thickness: FINGER_THICKNESS, bend: 'bend3' },
] as const satisfies readonly (PartSize & { readonly bend: keyof HandAngles })[];

/** The distance between the middles of two neighbouring fingers. */
const FINGER_DISTANCE = 0.0215;

/**
 * The fingers. `place` is where one stands from the middle of the palm, in finger
 * distances towards the thumb; `fan` is its share of the fan.
 */
const FINGERS = [
  { name: 'Index', place: 1.5, fan: 1 },
  { name: 'Middle', place: 0.5, fan: 1 / 3 },
  { name: 'Ring', place: -0.5, fan: -1 / 3 },
  { name: 'Little', place: -1.5, fan: -1 },
] as const;

const THUMB_1: PartSize = { length: 0.042, width: 0.025, thickness: 0.026 };
const THUMB_2: PartSize = { length: 0.034, width: 0.022, thickness: 0.026 };

/** The thumb's base: towards the palm side, below the wrist, and towards the thumb's side. */
const THUMB_BASE = { palm: 0.006, below: 0.05, side: 0.035 } as const;

/** How much longer a block is than its part, so that no gap opens where two parts bend. */
const BLOCK_OVERLAP = 0.004;
const BLOCK_EDGE_RADIUS = 0.006;
/** One: a second step is hardly visible, and made a frame 30% slower without a GPU. */
const BLOCK_EDGE_SEGMENTS = 1;

/** Gives the block of half a part's thickness, one geometry for all parts of that size. */
export type HalfBlocks = (size: PartSize) => BufferGeometry;

/** Creates the blocks' geometries as they are needed; `own` takes each, to release it later. */
export function createHalfBlocks(own: (geometry: BufferGeometry) => void): HalfBlocks {
  const blocks = new Map<PartSize, BufferGeometry>();
  return (size) => {
    let block = blocks.get(size);
    if (block === undefined) {
      block = new RoundedBoxGeometry(
        size.thickness / 2,
        size.length + BLOCK_OVERLAP,
        size.width,
        BLOCK_EDGE_SEGMENTS,
        BLOCK_EDGE_RADIUS,
      );
      blocks.set(size, block);
      own(block);
    }
    return block;
  };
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
function meanOf(weights: HandWeights, key: keyof HandAngles): number {
  let sum = 0;
  for (const shape of HAND_SHAPES) sum += weights[shape] * ANGLES[shape][key];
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
  const addPart = (
    parent: Group,
    name: string,
    size: PartSize,
    palmName = `${name}Palm`,
    backName = `${name}Back`,
  ): Group => {
    const part = new Group();
    part.name = name;
    const palm = new Mesh(blocks(size), palmMaterial);
    palm.name = palmName;
    palm.position.set((palmSide * size.thickness) / 4, -size.length / 2, 0);
    const back = new Mesh(blocks(size), backMaterial);
    back.name = backName;
    back.position.set((-palmSide * size.thickness) / 4, -size.length / 2, 0);
    part.add(palm, back);
    parent.add(part);
    return part;
  };

  const palm = addPart(wrist, `${side}Hand`, PALM, `${side}Palm`, `${side}HandBack`);
  palm.position.y = -HAND_GAP;

  // Fingers: each part hangs at the end of the one before, and turns with it. Only
  // the first stands beside the other fingers and takes the finger's fan.
  const fingerParts = FINGERS.flatMap(({ name, place, fan }) => {
    let parent = wrist;
    let base = HAND_GAP + PALM.length;
    return FINGER_PARTS.map((size, index) => {
      const first = index === 0;
      const group = addPart(parent, `${side}${name}${index + 1}`, size);
      group.position.set(0, -base, first ? place * FINGER_DISTANCE : 0);
      // The fan first, then the bend.
      group.rotation.order = 'ZXY';
      parent = group;
      base = size.length;
      return { group, bend: size.bend, fan: first ? fan : 0 };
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
      palm.scale.x = meanOf(weights, 'palmThickness');

      const spread = MathUtils.degToRad(meanOf(weights, 'fan'));
      for (const { group, bend, fan } of fingerParts) {
        const angle = MathUtils.degToRad(meanOf(weights, bend));
        group.rotation.set(-fan * spread, 0, palmSide * angle);
      }

      turnThumb(thumb1, meanOf(weights, 'thumb1Down'), meanOf(weights, 'thumb1Across'));
      turnThumb(thumb2, meanOf(weights, 'thumb2Down'), meanOf(weights, 'thumb2Across'));
      // The second part starts where the first one ends.
      thumb2.position
        .set(0, -THUMB_1.length, 0)
        .applyQuaternion(thumb1.quaternion)
        .add(thumb1.position);
    },
  };
}
