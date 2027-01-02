/**
 * The Part the Wild Horse's Mane movement: three bow steps forward, left, right
 * and left, as data (FIGURE-21; decisions 1 to 3 of
 * `docs/changes/24-lesson-2/design.md`; the tangents are ADR 0009's,
 * `docs/adr/0009-monotone-keyframe-interpolation.md`). The references it follows
 * are in that design and in `../lessons/lesson-2.md`.
 *
 * It starts in the last pose of Wuji to Qi Shi and runs 26 s at speed 1: still
 * for 1 s, three bow steps of 8 s, and still for 1 s. A bow step has five phases,
 * in seconds from its start:
 * 1. Sit back (0 to 1.5 s): the weight goes to the back foot, and the front foot
 *    turns out on its heel. In the first bow step the weight goes left while the
 *    right foot turns out.
 * 2. Hold the ball (1.5 to 3 s): the weight goes over the foot that turned, the
 *    other foot is drawn in beside it, and the hands come to the ball, the upper
 *    one on the side of the standing foot.
 * 3. Step (3 to 4.5 s): the free foot steps out and lands on its heel.
 * 4. Part (4.5 to 7 s): the foot comes down flat, the weight goes forward, and
 *    the hands part, the front one up and out, the other down beside the hip.
 * 5. Settle (7 to 8 s): the bow stance.
 *
 * The waist leads the arms: halfway the parting it has done two thirds of its
 * turn, the hands half their way. It turns the same way from one ball through the
 * bow stance to the next, so the figure does not stop between two bow steps. The
 * trunk stays upright, and the neck turns the head back towards the way ahead.
 *
 * The palms are relaxed, but settled, with the wrist bent up, where a hand has
 * pressed down: both in the first pose, and in a bow stance the one beside the
 * hip (FIGURE-21.5).
 *
 * Every pose is written once, for a step of the left foot. The right side is its
 * mirror image in the plane x = `MIDDLE_X`, halfway between the two lines the
 * feet land on, where x angles are equal and y and z angles are negated. Every
 * keyed angle and the curves between keys stay inside the Stick+ limits.
 */

import type { FootKey, FootSteps, Keyframe, Movement } from '../animation/types';
import { STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type { HandShape, StickPlusJointName } from '../skeleton/types';

/**
 * Times in seconds: the starts of the three bow steps, the last stillness and the
 * end; and from the start of a bow step, the starts of its second to fifth phase.
 */
export const PART_MANE_PHASES = {
  start: 0,
  first: 1,
  second: 9,
  third: 17,
  still: 25,
  end: 26,
  hold: 1.5,
  step: 3,
  part: 4.5,
  settle: 7,
} as const;

const { hold, step, part, settle } = PART_MANE_PHASES;

type Side = 'left' | 'right';

const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');

/**
 * How far each foot lands in front of the other, metres. A longer step makes the
 * legs move faster than 2 mm in 1 ms when a lesson steps back from a bow stance.
 */
const STEP_LENGTH = 0.61;

/** The plane of the mirror: the left foot lands at x = 0.05, the right one at -0.2. */
const MIDDLE_X = -0.075;
const LANDING_OUT = 0.125;

/** An arm's angles in degrees and its hand, for the left arm. */
interface ArmPose {
  readonly shoulder: { readonly x: number; readonly y: number; readonly z: number };
  readonly elbow: { readonly x: number; readonly y: number };
  readonly wrist: { readonly x: number; readonly z: number };
  readonly hand: HandShape;
}

/**
 * How far the pelvis and the parts above it turn, each from the one below, in
 * degrees. Positive turns towards the side of the stepping foot.
 */
interface Waist {
  readonly pelvis: number;
  readonly lowerSpine: number;
  readonly chest: number;
  readonly neck: number;
}

/** The body at one moment of a bow step. What a pose leaves out is not keyed. */
interface StepPose {
  /**
   * The pelvis, metres: `out` from the middle towards the stepping side, `up`
   * from its rest height, `ahead` of where the standing foot landed.
   */
  readonly pelvis?: { readonly out: number; readonly up: number; readonly ahead: number };
  readonly waist?: Waist;
  /** The arm on the side of the stepping foot, and the one on the standing side. */
  readonly arms?: { readonly stepping: ArmPose; readonly standing: ArmPose };
}

// The arms, in the order in which one arm goes through them in two bow steps.

/** Upper hand of the ball: at chest height, palm down. */
const BALL_TOP: ArmPose = {
  shoulder: { x: -16, y: -52, z: 43 },
  elbow: { x: -109, y: -30 },
  wrist: { x: -2, z: -14 },
  hand: 'relaxed',
};
/** On its way down past the other forearm, the palm down. */
const PRESSING: ArmPose = {
  shoulder: { x: 16, y: -31, z: 47 },
  elbow: { x: -101, y: -50 },
  wrist: { x: 4, z: 7 },
  hand: 'relaxed',
};
/** Beside the hip, the palm down and the fingers forward. */
const PRESSED: ArmPose = {
  shoulder: { x: 35, y: -27, z: 28 },
  elbow: { x: -65, y: -41 },
  wrist: { x: 15, z: 60 },
  hand: 'settled',
};
/** In front of the hip, the palm turning up. */
const SCOOPING: ArmPose = {
  shoulder: { x: 17, y: -21, z: 19 },
  elbow: { x: -86, y: 57 },
  wrist: { x: 2, z: 14 },
  hand: 'relaxed',
};
/** Lower hand of the ball: in front of the abdomen, palm up. */
const BALL_BOTTOM: ArmPose = {
  shoulder: { x: -6, y: -35, z: -1 },
  elbow: { x: -78, y: 78 },
  wrist: { x: 13, z: -6 },
  hand: 'relaxed',
};
/** On its way up and out, in front of the other hand. */
const OPENING: ArmPose = {
  shoulder: { x: -26, y: -19, z: 9 },
  elbow: { x: -86, y: 80 },
  wrist: { x: 4, z: 20 },
  hand: 'relaxed',
};
/** In front of the shoulder, the palm obliquely up, the elbow low and soft. */
const OPENED: ArmPose = {
  shoulder: { x: -53, y: -7, z: 13 },
  elbow: { x: -68, y: 69 },
  wrist: { x: 1, z: 22 },
  hand: 'relaxed',
};
/** Drawn in, the palm turning down. */
const TURNING: ArmPose = {
  shoulder: { x: -27, y: -24, z: 38 },
  elbow: { x: -101, y: 16 },
  wrist: { x: 12, z: -8 },
  hand: 'relaxed',
};

/** The arms of the last pose of Wuji to Qi Shi. */
const QI_SHI: ArmPose = {
  shoulder: { x: -20, y: -30, z: 10 },
  elbow: { x: -60, y: -70 },
  wrist: { x: 5, z: 35 },
  hand: 'settled',
};

/** The arm pose a fraction `w` of the way from `a` to `b`, with the hand of `a`. */
function between(a: ArmPose, b: ArmPose, w: number): ArmPose {
  const mix = (from: number, to: number): number => from + (to - from) * w;
  return {
    shoulder: {
      x: mix(a.shoulder.x, b.shoulder.x),
      y: mix(a.shoulder.y, b.shoulder.y),
      z: mix(a.shoulder.z, b.shoulder.z),
    },
    elbow: { x: mix(a.elbow.x, b.elbow.x), y: mix(a.elbow.y, b.elbow.y) },
    wrist: { x: mix(a.wrist.x, b.wrist.x), z: mix(a.wrist.z, b.wrist.z) },
    hand: a.hand,
  };
}

/**
 * The keyframe of `pose` in a bow step of the foot on `side`, past the other one,
 * which landed at `z`.
 */
function key(time: number, side: Side, z: number, pose: StepPose): Keyframe<StickPlusJointName> {
  const { pelvis, waist, arms } = pose;
  const sign = side === 'left' ? 1 : -1;
  const turn = (y: number) => ({ y: sign * y });
  const arm = (of: Side, { shoulder, elbow, wrist }: ArmPose) => {
    const mirror = of === 'left' ? 1 : -1;
    return {
      [`${of}Shoulder`]: { x: shoulder.x, y: mirror * shoulder.y, z: mirror * shoulder.z },
      [`${of}Elbow`]: { x: elbow.x, y: mirror * elbow.y },
      [`${of}Wrist`]: { x: wrist.x, z: mirror * wrist.z },
    };
  };
  return {
    time,
    ...(pelvis && {
      root: { x: MIDDLE_X + sign * pelvis.out, y: pelvis.up, z: z + pelvis.ahead },
    }),
    rotations: {
      ...(waist && {
        pelvis: turn(waist.pelvis),
        lowerSpine: turn(waist.lowerSpine),
        chest: turn(waist.chest),
        neck: turn(waist.neck),
      }),
      ...(arms && { ...arm(side, arms.stepping), ...arm(other(side), arms.standing) }),
    },
    ...(arms && {
      hands: {
        left: (side === 'left' ? arms.stepping : arms.standing).hand,
        right: (side === 'right' ? arms.stepping : arms.standing).hand,
      },
    }),
  };
}

const START: StepPose = {
  pelvis: { out: 0.075, up: -0.07, ahead: 0 },
  waist: { pelvis: 0, lowerSpine: 0, chest: 0, neck: 0 },
  arms: { stepping: QI_SHI, standing: QI_SHI },
};

/**
 * The first bow step, from the parallel stance: the weight goes left. The numbers
 * are seconds from the start of the bow step.
 */
const FROM_QI_SHI: readonly (readonly [number, StepPose])[] = [
  [
    0.9,
    {
      pelvis: { out: 0.18, up: -0.09, ahead: 0 },
      waist: { pelvis: -2, lowerSpine: -1, chest: -1, neck: 2 },
    },
  ],
];

/** The other two, from the bow stance before: the weight goes back. */
const FROM_BOW: readonly (readonly [number, StepPose])[] = [
  [
    0.9,
    {
      pelvis: { out: 0.04, up: -0.13, ahead: -0.42 },
      waist: { pelvis: 6, lowerSpine: -4, chest: -4, neck: 2 },
    },
  ],
  [hold, { waist: { pelvis: 3, lowerSpine: -6, chest: -6, neck: 4 } }],
  [1.6, { arms: { stepping: SCOOPING, standing: TURNING } }],
];

/**
 * The rest of every bow step: over the standing foot, the ball, the foot landing,
 * halfway the parting, and the bow stance.
 */
const TO_BOW: readonly (readonly [number, StepPose])[] = [
  [
    2.1,
    {
      pelvis: { out: -0.07, up: -0.13, ahead: -0.15 },
      waist: { pelvis: -7, lowerSpine: -7, chest: -7, neck: 10 },
    },
  ],
  [
    step,
    {
      pelvis: { out: -0.12, up: -0.115, ahead: 0 },
      waist: { pelvis: -32, lowerSpine: -5, chest: -5, neck: 22 },
      arms: { stepping: BALL_BOTTOM, standing: BALL_TOP },
    },
  ],
  [
    part,
    {
      pelvis: { out: -0.15, up: -0.13, ahead: 0.07 },
      waist: { pelvis: -36, lowerSpine: -3, chest: -3, neck: 24 },
      arms: {
        stepping: between(BALL_BOTTOM, OPENING, 0.2),
        standing: between(BALL_TOP, PRESSING, 0.2),
      },
    },
  ],
  [
    6,
    {
      pelvis: { out: -0.07, up: -0.13, ahead: 0.25 },
      waist: { pelvis: -18, lowerSpine: 2, chest: 2, neck: 10 },
      arms: { stepping: OPENING, standing: PRESSING },
    },
  ],
  [settle, { pelvis: { out: -0.03, up: -0.13, ahead: 0.37 } }],
  [
    8,
    {
      pelvis: { out: -0.02, up: -0.13, ahead: 0.385 },
      waist: { pelvis: -10, lowerSpine: 6, chest: 6, neck: 0 },
      arms: { stepping: OPENED, standing: PRESSED },
    },
  ],
];

function bowStep(
  start: number,
  side: Side,
  z: number,
  poses: readonly (readonly [number, StepPose])[],
): Keyframe<StickPlusJointName>[] {
  return poses.map(([after, pose]) => key(start + after, side, z, pose));
}

/** The foot on `side` turns out on its heel, from the start of a bow step. */
function turnOut(start: number, side: Side): FootKey[] {
  const sign = side === 'left' ? 1 : -1;
  return [
    { time: start + 0.8, contact: 'heel', heading: sign * 20, pitch: 14 },
    { time: start + hold, contact: 'heel', heading: sign * 45, pitch: 0 },
  ];
}

/**
 * The back foot steps past the other one, which landed at `z`. Its heel lifts and
 * it turns straight on its ball, it is drawn in and touches with its ball, it
 * steps out and lands on its heel, and it comes down flat.
 */
function stepOut(start: number, side: Side, z: number): FootKey[] {
  const sign = side === 'left' ? 1 : -1;
  return [
    { time: start + hold, contact: 'flat' },
    { time: start + 2.1, contact: 'ball', heading: -5 * sign, pitch: -35 },
    {
      time: start + 2.95,
      contact: 'air',
      to: { x: MIDDLE_X + sign * 0.01, z },
      heading: -15 * sign,
      pitch: -20,
      lift: 0.05,
    },
    { time: start + 3.05, contact: 'ball', pitch: -20 },
    {
      time: start + part,
      contact: 'air',
      to: { x: MIDDLE_X + sign * LANDING_OUT, z: z + STEP_LENGTH },
      heading: 0,
      pitch: 18,
      lift: 0.08,
    },
    { time: start + 5.4, contact: 'heel', pitch: 0 },
  ];
}

const { first, second, third } = PART_MANE_PHASES;

const LEFT_FOOT: FootSteps<StickPlusJointName> = {
  chain: { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' },
  sole: STICK_PLUS_SOLE,
  start: { x: 0.2, z: 0, heading: 0 },
  keys: [
    ...stepOut(first, 'left', 0),
    { time: second, contact: 'flat' },
    ...turnOut(second, 'left'),
    ...stepOut(third, 'left', 2 * STEP_LENGTH),
  ],
};

const RIGHT_FOOT: FootSteps<StickPlusJointName> = {
  chain: { start: 'rightHip', mid: 'rightKnee', end: 'rightAnkle' },
  sole: STICK_PLUS_SOLE,
  start: { x: -0.2, z: 0, heading: 0 },
  keys: [
    { time: first, contact: 'flat' },
    ...turnOut(first, 'right'),
    ...stepOut(second, 'right', STEP_LENGTH),
    { time: third, contact: 'flat' },
    ...turnOut(third, 'right'),
  ],
};

export const PART_MANE: Movement<StickPlusJointName> = {
  name: "Part the Wild Horse's Mane",
  duration: PART_MANE_PHASES.end,
  keyframes: [
    key(PART_MANE_PHASES.start, 'left', 0, START),
    key(first, 'left', 0, START),
    ...bowStep(first, 'left', 0, [...FROM_QI_SHI, ...TO_BOW]),
    ...bowStep(second, 'right', STEP_LENGTH, [...FROM_BOW, ...TO_BOW]),
    ...bowStep(third, 'left', 2 * STEP_LENGTH, [...FROM_BOW, ...TO_BOW]),
  ],
  steps: [LEFT_FOOT, RIGHT_FOOT],
};
