/**
 * The stepping test movement (decision 9 of `docs/changes/19-stepping/design.md`;
 * FIGURE-18). The feet start together. The left one steps to shoulder width,
 * then steps forward, heel first, and turns out on its heel; the right one turns
 * on its ball, later lifts its heel and steps through. It is a test fixture: no
 * shipped module imports it.
 *
 * The engine does not move the pelvis in a movement, so the root keys carry the
 * weight shift: before a foot leaves the ground the pelvis moves over the other
 * one. It sinks for the long steps, so that the knees stay bent and the leg
 * angles stay within their limits. Only the root is keyed; the legs are solved
 * from `steps`. In a lesson the root is at rest at 4 s.
 */

import type { FootSteps, Keyframe, Movement } from '../animation/types';
import { STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';

function rootKey(
  time: number,
  root: { x?: number; y?: number; z?: number },
): Keyframe<StickPlusJointName> {
  return { time, root };
}

const LEFT: FootSteps<StickPlusJointName> = {
  chain: { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' },
  sole: STICK_PLUS_SOLE,
  start: { x: 0.05, z: 0, heading: 0 },
  keys: [
    { time: 2, contact: 'flat' },
    // To shoulder width.
    { time: 4, contact: 'air', to: { x: 0.25, z: 0 } },
    { time: 7, contact: 'flat' },
    // Forward, landing on the heel.
    { time: 9, contact: 'air', to: { x: 0.25, z: 0.45 }, pitch: 20 },
    { time: 10, contact: 'heel', heading: 0, pitch: 0 },
    { time: 12, contact: 'flat' },
    // Turns out on the heel.
    { time: 13, contact: 'heel', heading: 30, pitch: 15 },
    { time: 13.6, contact: 'heel', heading: 30, pitch: 0 },
    { time: 20, contact: 'flat' },
  ],
};

const RIGHT: FootSteps<StickPlusJointName> = {
  chain: { start: 'rightHip', mid: 'rightKnee', end: 'rightAnkle' },
  sole: STICK_PLUS_SOLE,
  start: { x: -0.05, z: 0, heading: 0 },
  keys: [
    { time: 5, contact: 'flat' },
    // Turns on the ball.
    { time: 6, contact: 'ball', heading: -15, pitch: 0 },
    { time: 14, contact: 'flat' },
    // Lifts the heel, then steps through.
    { time: 15, contact: 'ball', heading: -15, pitch: -35 },
    { time: 17, contact: 'air', to: { x: -0.05, z: 0.8 }, heading: 0, pitch: 15, lift: 0.1 },
    { time: 18, contact: 'heel', heading: 0, pitch: 0 },
    { time: 20, contact: 'flat' },
  ],
};

export const TEST_STEPS: Movement<StickPlusJointName> = {
  name: 'Test steps',
  duration: 20,
  keyframes: [
    rootKey(0, { x: 0, y: -0.03, z: 0.03 }),
    rootKey(1.8, { x: -0.05 }),
    rootKey(2, { y: -0.05 }),
    rootKey(4, { x: -0.05 }),
    rootKey(5, { x: 0.05 }),
    rootKey(6, { x: 0.05 }),
    rootKey(6.8, { x: -0.05, y: -0.05, z: 0.03 }),
    rootKey(8.5, { y: -0.12 }),
    rootKey(9, { x: -0.05, z: 0.08 }),
    rootKey(11, { x: 0.2, z: 0.36 }),
    rootKey(12, { x: 0.1, z: 0.3 }),
    rootKey(13.6, { x: 0.1, y: -0.1, z: 0.3 }),
    rootKey(14.5, { x: 0.25, z: 0.45 }),
    rootKey(17, { x: 0.25, y: -0.11, z: 0.52 }),
    rootKey(20, { x: 0.1, y: -0.08, z: 0.65 }),
  ],
  steps: [LEFT, RIGHT],
};
