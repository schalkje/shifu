/**
 * The Wuji to Qi Shi movement: the opening of the form, as data (FIGURE-7,
 * FIGURE-8; decisions 3 and 4 of `docs/changes/5-stick-plus-figure/design.md`).
 *
 * It runs 12 s at speed 1 in four phases:
 * 1. Wuji (0 to 2 s): standing, soft knees, the arms hanging relaxed.
 * 2. Rising (2 to 6 s): both arms rise forward to shoulder height, the
 *    elbows slightly bent, the wrists soft, the palms turning down.
 * 3. Lowering (6 to 10 s): the arms lower in front of the body while the pelvis
 *    drops and the knees bend.
 * 4. Settling (10 to 12 s): the arms and pelvis ease past the lowered pose by
 *    about 2 degrees and 3 mm and settle back into it, at rest at 12 s.
 *
 * Both feet stay planted at their rest positions, so the knees bend as the
 * pelvis drops. The pelvis starts a little below its rest height, which gives
 * the soft knee at time 0 (the plant target is the rest ankle).
 *
 * The keys are interpolated with Catmull-Rom tangents (decision 4), which are
 * not zero at the inner keys, so each phase eases slightly past its keys: the
 * arms swing about 1.3 degrees back during Wuji and peak a little after 6 s,
 * and the pelvis lifts about 4 mm during Rising. FIGURE-7 and FIGURE-8 hold.
 *
 * Right-side angles mirror the left ones: x is equal, y and z are negated.
 * Every keyed angle and the curves between keys stay inside the Stick+ limits.
 */

import type { Keyframe, Movement } from '../animation/types';
import type { StickPlusJointName } from '../skeleton/types';

/** The phase boundaries in seconds: the end of phase 2, of phase 3, and of the movement. */
export const WUJI_QISHI_PHASES = {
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

/** The pelvis's height from rest, metres: soft knees, then the Qi Shi bend. */
const WUJI_DROP = -0.02;
const QI_SHI_DROP = -0.07;

export const WUJI_QISHI: Movement<StickPlusJointName> = {
  name: 'Wuji to Qi Shi',
  duration: WUJI_QISHI_PHASES.end,
  keyframes: [
    key(0, WUJI_DROP, HANGING),
    key(2, WUJI_DROP, RELAXED),
    key(WUJI_QISHI_PHASES.peak, WUJI_DROP, RAISED),
    key(WUJI_QISHI_PHASES.lowered, QI_SHI_DROP, LOWERED),
    key(WUJI_QISHI_PHASES.end, QI_SHI_DROP, LOWERED),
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
