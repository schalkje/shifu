// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import { forwardKinematics } from '../skeleton/skeleton';
import type { Skeleton, StickPlusJointName } from '../skeleton/types';
import { TEST_WAVE } from '../movements/test-wave';
import {
  deepFreeze,
  distance,
  kneeFlexionDeg,
  restPositions,
  sampleTimes,
} from '../testing/helpers';
import { evaluate } from './evaluate';
import { interpolateChannel } from './interpolate';
import { createPlayback } from './playback';
import type { Movement } from './types';

type J = StickPlusJointName;

const SKELETON = STICK_PLUS_SKELETON;
const REST = restPositions(SKELETON);
const limitsOf = (name: J) => SKELETON.joints.find((j) => j.name === name)?.limits;
const SHOULDER_Z = limitsOf('leftShoulder')?.z as { min: number; max: number };

const shoulderMovement = (duration: number, keys: readonly [number, number][]): Movement<J> => ({
  name: 'Shoulder test',
  duration,
  keyframes: keys.map(([time, z]) => ({ time, rotations: { leftShoulder: { z } } })),
});

describe('evaluate: clamping', () => {
  it('FIGURE-5.1: an overshoot between two keys at the limit is clamped at every 10 ms sample', () => {
    const { max } = SHOULDER_Z;
    const keys: [number, number][] = [
      [0, 0],
      [0.5, max],
      [0.6, max],
      [1.1, 0],
    ];
    const movement = shoulderMovement(1.1, keys);
    // The raw Catmull-Rom curve rises above the limit between the two keys at the limit.
    const raw = interpolateChannel(
      keys.map(([time, value]) => ({ time, value })),
      0.55,
    );
    expect(raw).toBeGreaterThan(max + 0.01 * max);
    expect(
      Math.abs((evaluate(movement, SKELETON, 0.55).rotations.leftShoulder?.z ?? NaN) - max),
    ).toBeLessThanOrEqual(1e-9);

    const times = sampleTimes(1.1, 0.01);
    expect(times.length).toBe(111);
    for (const t of times) {
      const pose = evaluate(movement, SKELETON, t);
      for (const joint of SKELETON.joints) {
        const e = pose.rotations[joint.name];
        for (const axis of ['x', 'y', 'z'] as const) {
          const range = joint.limits[axis];
          expect(e?.[axis] ?? NaN).toBeGreaterThanOrEqual(range.min - 1e-9);
          expect(e?.[axis] ?? NaN).toBeLessThanOrEqual(range.max + 1e-9);
        }
      }
    }
  });

  it('FIGURE-5.1: a key 40 degrees past the limit evaluates to the limit', () => {
    const movement = shoulderMovement(2, [
      [0, 0],
      [1, SHOULDER_Z.max + 40],
    ]);
    const z = evaluate(movement, SKELETON, 1).rotations.leftShoulder?.z ?? NaN;
    expect(Math.abs(z - SHOULDER_Z.max)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(z - (SHOULDER_Z.max + 40))).toBeGreaterThan(1);
  });

  it('FIGURE-5.2: a key within the limit evaluates to that angle', () => {
    const movement = shoulderMovement(2, [[1, 0.5 * SHOULDER_Z.max]]);
    const z = evaluate(movement, SKELETON, 1).rotations.leftShoulder?.z ?? NaN;
    expect(Math.abs(z - 0.5 * SHOULDER_Z.max)).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-5.2: a frozen movement and skeleton are accepted', () => {
    const movement = deepFreeze(shoulderMovement(2, [[1, 30]]));
    const skeleton = deepFreeze(structuredClone(SKELETON));
    expect(() => evaluate(movement, skeleton, 1)).not.toThrow();
    expect(evaluate(movement, skeleton, 1).rotations.leftShoulder?.z).toBe(30);
  });
});

describe('evaluate: planted legs', () => {
  it('FIGURE-5.3: a deep squat is not clamped: the knee exceeds its limit and the foot stays planted', () => {
    const knee = SKELETON.joints.find((j) => j.name === 'leftKnee');
    const flexionLimit = knee?.limits[knee.hinge?.axis ?? 'x'].max as number;
    const squat: Movement<J> = {
      name: 'Squat',
      duration: 1,
      keyframes: [{ time: 0, root: { y: -0.75 } }],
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
    const world = forwardKinematics(SKELETON, evaluate(squat, SKELETON, 0));
    // The squat must be deep enough for the test to mean something.
    expect(kneeFlexionDeg(world, 'left')).toBeGreaterThan(flexionLimit);
    expect(distance(world.leftAnkle.position, REST.leftAnkle)).toBeLessThanOrEqual(1e-6);
    expect(distance(world.rightAnkle.position, REST.rightAnkle)).toBeLessThanOrEqual(1e-6);
  });
});

describe('evaluate: a pure function of the time', () => {
  it('FIGURE-11.1: evaluating other times in between does not change the result at a time', () => {
    const movement = deepFreeze(structuredClone(TEST_WAVE));
    const skeleton = deepFreeze(structuredClone(SKELETON));
    const first = evaluate(movement, skeleton, 1.3);
    evaluate(movement, skeleton, 3.1);
    const third = evaluate(movement, skeleton, 1.3);
    expect(third).toEqual(first);
  });

  it('FIGURE-13.1: the first and the last pose hold outside the movement', () => {
    expect(evaluate(TEST_WAVE, SKELETON, 9)).toEqual(evaluate(TEST_WAVE, SKELETON, 4));
    expect(evaluate(TEST_WAVE, SKELETON, -2)).toEqual(evaluate(TEST_WAVE, SKELETON, 0));
  });
});

describe('evaluate: another skeleton', () => {
  const LIMITS = {
    x: { min: -180, max: 180 },
    y: { min: -180, max: 180 },
    z: { min: -180, max: 180 },
  };
  const OTHER: Skeleton<'base' | 'arm' | 'tip'> = {
    height: 2,
    directions: {},
    joints: [
      { name: 'base', parent: null, offset: { x: 0, y: 1, z: 0 }, limits: LIMITS },
      {
        name: 'arm',
        parent: 'base',
        offset: { x: 0, y: 0.5, z: 0 },
        limits: { ...LIMITS, z: { min: -90, max: 90 } },
      },
      { name: 'tip', parent: 'arm', offset: { x: 0, y: 0.5, z: 0 }, limits: LIMITS },
    ],
  };
  const MOVEMENT: Movement<'base' | 'arm' | 'tip'> = {
    name: 'Other',
    duration: 3,
    keyframes: [
      { time: 0, rotations: { arm: { z: 0 } } },
      { time: 1, rotations: { arm: { z: 60 } } },
      { time: 2, rotations: { arm: { z: 0 } } },
      { time: 3, rotations: { arm: { z: 120 } } },
    ],
  };

  it('FIGURE-13.1: a movement on a different skeleton evaluates and plays with no engine change', () => {
    const pose = evaluate(MOVEMENT, OTHER, 1);
    expect(Math.abs((pose.rotations.arm?.z ?? NaN) - 60)).toBeLessThanOrEqual(1e-9);
    const tip = forwardKinematics(OTHER, pose).tip.position;
    expect(Math.abs(tip.x - -0.4330127019)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(tip.y - 1.75)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(tip.z)).toBeLessThanOrEqual(1e-9);
    // 120 degrees is past the arm's limit of 90.
    expect(evaluate(MOVEMENT, OTHER, 3).rotations.arm?.z).toBe(90);

    const playback = createPlayback(MOVEMENT);
    playback.play();
    playback.advance(1000);
    expect(playback.time).toBe(1);
    const played = evaluate(playback.movement, OTHER, playback.time);
    expect(played).toEqual(pose);
    playback.advance(10000);
    expect(playback.time).toBe(3);
    expect(playback.playing).toBe(false);
  });
});
