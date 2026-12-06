/**
 * The test movement: an arm wave unrelated to Tai Chi, with the left foot
 * planted. It is a test fixture for FIGURE-13 (a second movement plays with no
 * engine change): no shipped module imports it.
 *
 * `rightShoulder.z` swings the right arm out to the side (a negative z raises
 * the right arm sideways). The root keys only at 0, 2 and 4 s, which shows
 * that a keyframe keys only the channels it names. The pelvis drops so that
 * the planted left leg is bent, away from the straight-leg singularity.
 */

import type { Keyframe, Movement } from '../animation/types';
import type { StickPlusJointName } from '../skeleton/types';

function wave(
  time: number,
  z: number,
  root?: { x: number; y: number },
): Keyframe<StickPlusJointName> {
  const rotations = { rightShoulder: { z } };
  return root === undefined ? { time, rotations } : { time, root, rotations };
}

export const TEST_WAVE: Movement<StickPlusJointName> = {
  name: 'Test wave',
  duration: 4,
  keyframes: [
    wave(0, 0, { x: 0, y: -0.03 }),
    wave(1, -90),
    wave(1.5, -60),
    wave(2, -90, { x: 0.03, y: -0.05 }),
    wave(2.5, -60),
    wave(3, -90),
    wave(4, 0, { x: 0, y: -0.03 }),
  ],
  constraints: [
    {
      type: 'plant',
      chain: { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' },
      target: 'rest',
      pole: { x: 0, y: 0, z: 1 },
    },
  ],
};
