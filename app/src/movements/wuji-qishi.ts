/**
 * The Wuji to Qi Shi movement: the opening of the form, as data (FIGURE-7,
 * FIGURE-8; decisions 1 to 3 of `docs/changes/22-lesson-1/design.md`; the
 * tangents are ADR 0009's, `docs/adr/0009-monotone-keyframe-interpolation.md`).
 * The references it follows are in `../lessons/lesson-1.md`.
 *
 * It runs 16 s at speed 1 in five phases:
 * 1. Wuji (0 to 2 s): feet together, the arms hanging relaxed, soft knees.
 * 2. Stepping (2 to 6 s): the pelvis moves over the right foot, the left foot
 *    steps out to shoulder width, the pelvis moves to the middle.
 * 3. Rising (6 to 10 s): both arms rise forward to shoulder height, the elbows
 *    slightly bent, the wrists soft, the palms turning down.
 * 4. Lowering (10 to 14 s): the arms lower to the front of the abdomen, palms
 *    down, while the pelvis drops and the knees bend. The wrists seat and the
 *    palms settle (FIGURE-8.3).
 * 5. Settling (14 to 16 s): a still hold of the lowered pose.
 *
 * The feet step as foot keys (ADR 0013), so there are no plant constraints: a
 * plant at the rest ankle would pull a blend off the stance. The root keys
 * carry the weight shift, and the pelvis stays a little below its rest height,
 * which keeps the knees soft.
 *
 * The palms are relaxed while the arms hang and rise, the raised hands hanging a
 * little, and settled, with the wrist bent up, once they have pressed down.
 *
 * Right-side angles mirror the left ones: x is equal, y and z are negated.
 * Every keyed angle and the curves between keys stay inside the Stick+ limits.
 */

import type { FootSteps, Keyframe, Movement } from '../animation/types';
import { STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type { HandShape, StickPlusJointName } from '../skeleton/types';

/**
 * The phase boundaries in seconds: the start of the step, its end, the arms at
 * their highest, the end of the knee bend, and the end of the movement.
 */
export const WUJI_QISHI_PHASES = {
  start: 0,
  step: 2,
  stepped: 6,
  peak: 10,
  lowered: 14,
  end: 16,
} as const;

/** The arms' angles and hands at one moment, left side; the right side mirrors them. */
interface ArmPose {
  readonly shoulder: { readonly x: number; readonly y: number; readonly z: number };
  readonly elbow: { readonly x: number; readonly y: number };
  readonly wrist: { readonly x: number; readonly z: number };
  /** The shape of both hands. */
  readonly hand: HandShape;
}

/** The pelvis from its rest place, metres: x to the figure's left, y up. */
interface Pelvis {
  readonly x: number;
  readonly y: number;
}

function key(time: number, root: Pelvis, arm: ArmPose): Keyframe<StickPlusJointName> {
  const { shoulder, elbow, wrist, hand } = arm;
  return {
    time,
    root,
    rotations: {
      leftShoulder: { x: shoulder.x, y: shoulder.y, z: shoulder.z },
      rightShoulder: { x: shoulder.x, y: -shoulder.y, z: -shoulder.z },
      leftElbow: { x: elbow.x, y: elbow.y },
      rightElbow: { x: elbow.x, y: -elbow.y },
      leftWrist: { x: wrist.x, z: wrist.z },
      rightWrist: { x: wrist.x, z: -wrist.z },
    },
    hands: { left: hand, right: hand },
  };
}

/** Hanging, far enough out that the fingers clear the thigh of the foot that steps. */
const HANGING: ArmPose = {
  shoulder: { x: 0, y: 0, z: 11 },
  elbow: { x: -8, y: 0 },
  wrist: { x: 0, z: 0 },
  hand: 'relaxed',
};

/** Raised: a negative wrist z on the left lets the hand hang a little from the wrist. */
const RAISED: ArmPose = {
  shoulder: { x: -80, y: -40, z: 6 },
  elbow: { x: -10, y: -40 },
  wrist: { x: 8, z: -15 },
  hand: 'relaxed',
};

/** Pressed down: a positive wrist z on the left lifts the fingers, which seats the wrist. */
const LOWERED: ArmPose = {
  shoulder: { x: -20, y: -30, z: 10 },
  elbow: { x: -60, y: -70 },
  wrist: { x: 5, z: 35 },
  hand: 'settled',
};

/** Standing with soft knees: over both feet together, then in the middle of the wide stance. */
const TOGETHER: Pelvis = { x: -0.15, y: -0.02 };
const MIDDLE: Pelvis = { x: 0, y: -0.02 };
/** Over the right foot while the left one is in the air. */
const ON_RIGHT: Pelvis = { x: -0.2, y: -0.035 };
const LANDING: Pelvis = { x: -0.18, y: -0.035 };
/** The Qi Shi knee bend. */
const BENT: Pelvis = { x: 0, y: -0.07 };

/** The left foot starts beside the right one and steps out to shoulder width. */
const LEFT_FOOT: FootSteps<StickPlusJointName> = {
  chain: { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' },
  sole: STICK_PLUS_SOLE,
  start: { x: -0.1, z: 0, heading: 0 },
  keys: [
    { time: 3.5, contact: 'flat' },
    { time: 5, contact: 'air', to: { x: 0.2, z: 0 }, lift: 0.05 },
  ],
};

/** The right foot stays where it is. */
const RIGHT_FOOT: FootSteps<StickPlusJointName> = {
  chain: { start: 'rightHip', mid: 'rightKnee', end: 'rightAnkle' },
  sole: STICK_PLUS_SOLE,
  start: { x: -0.2, z: 0, heading: 0 },
  keys: [],
};

export const WUJI_QISHI: Movement<StickPlusJointName> = {
  name: 'Wuji to Qi Shi',
  duration: WUJI_QISHI_PHASES.end,
  keyframes: [
    key(WUJI_QISHI_PHASES.start, TOGETHER, HANGING),
    key(WUJI_QISHI_PHASES.step, TOGETHER, HANGING),
    key(3.5, ON_RIGHT, HANGING),
    key(5, LANDING, HANGING),
    key(WUJI_QISHI_PHASES.stepped, MIDDLE, HANGING),
    key(WUJI_QISHI_PHASES.peak, MIDDLE, RAISED),
    key(WUJI_QISHI_PHASES.lowered, BENT, LOWERED),
    key(WUJI_QISHI_PHASES.end, BENT, LOWERED),
  ],
  steps: [LEFT_FOOT, RIGHT_FOOT],
};
