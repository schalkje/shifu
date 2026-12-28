/**
 * The planted test movement: the Wuji to Qi Shi movement as it was before
 * lesson 1, both feet planted. It is a test fixture kept from before lesson 1,
 * because the recorded poses of FIGURE-18.7 rest on its values; only tests and
 * the sample lesson use it.
 *
 * It runs 12 s at speed 1 in four phases:
 * 1. Wuji (0 to 2 s): standing, soft knees, the arms hanging relaxed.
 * 2. Rising (2 to 6 s): both arms rise forward to shoulder height, the
 *    elbows slightly bent, the wrists soft, the palms turning down.
 * 3. Lowering (6 to 10 s): the arms lower in front of the body while the pelvis
 *    drops and the knees bend.
 * 4. Settling (10 to 12 s): a still hold of the lowered pose, at rest at 12 s.
 *
 * Both feet stay planted at their rest positions, so the knees bend as the
 * pelvis drops. The pelvis starts a little below its rest height, which gives
 * the soft knee at time 0 (the plant target is the rest ankle).
 *
 * Right-side angles mirror the left ones: x is equal, y and z are negated.
 * Every keyed angle and the curves between keys stay inside the Stick+ limits.
 */

import type { Keyframe, Movement } from '../animation/types';
import type { StickPlusJointName } from '../skeleton/types';

/** The phase boundaries in seconds: the end of phase 2, of phase 3, and of the movement. */
export const TEST_PLANTED_PHASES = {
  start: 0,
  peak: 6,
  lowered: 10,
  end: 12,
} as const;

/** The arms' angles at one moment, left side; the right side mirrors them. */
interface ArmPose {
  readonly shoulder: { readonly x: number; readonly y: number; readonly z: number };
  readonly elbow: { readonly x: number; readonly y: number };
  readonly wrist: { readonly x: number; readonly z: number };
}

function key(time: number, rootY: number, arm: ArmPose): Keyframe<StickPlusJointName> {
  const { shoulder, elbow, wrist } = arm;
  return {
    time,
    root: { y: rootY },
    rotations: {
      leftShoulder: { x: shoulder.x, y: shoulder.y, z: shoulder.z },
      rightShoulder: { x: shoulder.x, y: -shoulder.y, z: -shoulder.z },
      leftElbow: { x: elbow.x, y: elbow.y },
      rightElbow: { x: elbow.x, y: -elbow.y },
      leftWrist: { x: wrist.x, z: wrist.z },
      rightWrist: { x: wrist.x, z: -wrist.z },
    },
  };
}

const HANGING: ArmPose = {
  shoulder: { x: 0, y: 0, z: 8 },
  elbow: { x: -8, y: 0 },
  wrist: { x: 0, z: 0 },
};

const RELAXED: ArmPose = {
  shoulder: { x: -4, y: 0, z: 10 },
  elbow: { x: -10, y: 0 },
  wrist: { x: 0, z: 0 },
};

const RAISED: ArmPose = {
  shoulder: { x: -80, y: -40, z: 6 },
  elbow: { x: -10, y: -40 },
  wrist: { x: 8, z: 0 },
};

const LOWERED: ArmPose = {
  shoulder: { x: -40, y: -40, z: 10 },
  elbow: { x: -35, y: -40 },
  wrist: { x: 5, z: 0 },
};

/** The pelvis's height from rest, metres: soft knees, then the deeper bend. */
const SOFT_DROP = -0.02;
const BENT_DROP = -0.07;

export const TEST_PLANTED: Movement<StickPlusJointName> = {
  name: 'Test planted',
  duration: TEST_PLANTED_PHASES.end,
  keyframes: [
    key(0, SOFT_DROP, HANGING),
    key(2, SOFT_DROP, RELAXED),
    key(TEST_PLANTED_PHASES.peak, SOFT_DROP, RAISED),
    key(TEST_PLANTED_PHASES.lowered, BENT_DROP, LOWERED),
    key(TEST_PLANTED_PHASES.end, BENT_DROP, LOWERED),
  ],
  constraints: [
    {
      type: 'plant',
      chain: { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' },
      target: 'rest',
      pole: { x: 0, y: 0, z: 1 },
    },
    {
      type: 'plant',
      chain: { start: 'rightHip', mid: 'rightKnee', end: 'rightAnkle' },
      target: 'rest',
      pole: { x: 0, y: 0, z: 1 },
    },
  ],
};
