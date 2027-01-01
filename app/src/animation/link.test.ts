// @vitest-environment node
/**
 * Linking parts of movements (LESSON-15.1 a to c and g to l), on the link fixtures
 * of `docs/changes/94-learn-and-flow/test-design.md`. Cases d to f are about the
 * Flow of the lessons that ship and are in `lessons/flow.test.ts`.
 */

import { describe, expect, it } from 'vitest';
import { PART_MANE } from '../movements/part-mane';
import { TEST_PLANTED } from '../movements/test-planted';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { STICK_PLUS_SOLE } from '../skeleton/stickplus';
import { deepFreeze, sampleTimes } from '../testing/helpers';
import { interpolateChannel } from './interpolate';
import { linkMovements, type MovementPart } from './link';
import { footAt } from './steps';
import type { FootSteps, Keyframe, Movement } from './types';

type Joint = 'arm' | 'waist' | 'neck';
type Root = NonNullable<Keyframe['root']>;
type Rotations = NonNullable<Keyframe<Joint>['rotations']>;

const key = (time: number, root: Root, rotations: Rotations): Keyframe<Joint> => ({
  time,
  root,
  rotations,
});

const A: Movement<Joint> = deepFreeze({
  name: 'A',
  duration: 4,
  keyframes: [
    key(0, { x: 0, y: 0 }, { arm: { x: 0 } }),
    key(2, { x: 0.1, y: -0.05 }, { arm: { x: -30 } }),
    key(4, { x: 0.1, y: -0.05 }, { arm: { x: -30 } }),
  ],
});

/** `B`, or `B` with other values in its first pose, at 0 and 1. */
function bWith({ arm = -30, y = -0.05, waist = 0 } = {}): Movement<Joint> {
  const first = (time: number) =>
    key(time, { x: 0.5, y, z: 0.2 }, { arm: { x: arm }, waist: { y: waist } });
  const last = (time: number) =>
    key(time, { x: 0.7, y: -0.05, z: 0.6 }, { arm: { x: -60 }, waist: { y: 20 } });
  return deepFreeze({
    name: 'B',
    duration: 5,
    keyframes: [first(0), first(1), last(3), last(5)],
  });
}

const B = bWith();

const C: Movement<Joint> = deepFreeze({
  name: 'C',
  duration: 1,
  keyframes: [
    key(0, { x: 0, y: -0.05 }, { arm: { x: -60 }, waist: { y: 20 } }),
    key(1, { x: 0.1, y: -0.05 }, { arm: { x: -60 }, waist: { y: 0 } }),
  ],
});

const leg = (side: 'left' | 'right') => ({
  start: `${side}Hip`,
  mid: `${side}Knee`,
  end: `${side}Ankle`,
});

/** `W`, or `W` with the right foot at another x. */
function wWith(rightX = -0.1): Movement {
  const root = (time: number, z: number): Keyframe => ({ time, root: { x: 0, y: -0.05, z } });
  return deepFreeze({
    name: 'W',
    duration: 3,
    keyframes: [root(0, 0), root(1, 0), root(3, 0.3)],
    steps: [
      {
        chain: leg('left'),
        sole: STICK_PLUS_SOLE,
        start: { x: 0.1, z: 0, heading: 0 },
        keys: [{ time: 2, contact: 'air', to: { x: 0.1, z: 0.3 } }],
      },
      {
        chain: leg('right'),
        sole: STICK_PLUS_SOLE,
        start: { x: rightX, z: 0, heading: 0 },
        keys: [
          { time: 2, contact: 'flat' },
          { time: 3, contact: 'air', to: { x: rightX, z: 0.3 } },
        ],
      },
    ],
  });
}

const part = <J extends string>(
  movement: Movement<J>,
  from: number,
  to: number,
): MovementPart<J> => ({ movement, from, to });

/** A channel, `root.x` or `arm.x`, at time `t`: its curve through the keyframes that key it. */
function channel<J extends string>(movement: Movement<J>, name: string, t: number): number {
  const [group, axis] = name.split('.') as [string, 'x' | 'y' | 'z'];
  const keys = movement.keyframes.flatMap(({ time, root, rotations }) => {
    const value = group === 'root' ? root?.[axis] : rotations?.[group as J]?.[axis];
    return value === undefined ? [] : [{ time, value }];
  });
  return interpolateChannel(keys, t);
}

function expectChannels(
  movement: Movement<Joint>,
  t: number,
  expected: Readonly<Record<string, number>>,
): void {
  for (const [name, value] of Object.entries(expected)) {
    expect(Math.abs(channel(movement, name, t) - value), `${name} at ${t}`).toBeLessThanOrEqual(
      1e-9,
    );
  }
}

/** Where a foot of a linked movement is: its ankle on the ground. */
function expectFoot(movement: Movement, i: number, t: number, x: number, z: number): void {
  const foot = (movement.steps as readonly FootSteps[])[i];
  const { ankle } = footAt(foot, movement.duration, t);
  expect(Math.abs(ankle.x - x), `foot ${i} x at ${t}: ${ankle.x}`).toBeLessThanOrEqual(1e-9);
  expect(Math.abs(ankle.z - z), `foot ${i} z at ${t}: ${ankle.z}`).toBeLessThanOrEqual(1e-9);
}

/** Expects a `RangeError` whose message matches `message`. */
function expectRefused(link: () => unknown, message: RegExp): void {
  expect(link).toThrow(RangeError);
  expect(link).toThrow(message);
}

describe('LESSON-15.1: parts of movements as one', () => {
  it('LESSON-15.1 a: runs through the join without a stop, moved to where the part before ended', () => {
    const linked = linkMovements('L', [part(A, 0, 2), part(B, 1, 3)]);

    expect(linked.duration).toBe(4);
    expect(linked.keyframes.map((k) => k.time)).toEqual([0, 2, 4]);
    expectChannels(linked, 2, {
      'root.x': 0.1,
      'root.y': -0.05,
      'root.z': 0,
      'arm.x': -30,
      'waist.y': 0,
    });
    expectChannels(linked, 4, {
      'root.x': 0.3,
      'root.y': -0.05,
      'root.z': 0.4,
      'arm.x': -60,
      'waist.y': 20,
    });
    // With a stop at the join these would be -15 and -45.
    expectChannels(linked, 1, { 'arm.x': -11.25 });
    expectChannels(linked, 3, { 'arm.x': -48.75 });
  });

  it('LESSON-15.1 b: a z that the next part does not key keeps the place reached', () => {
    const linked = linkMovements('L', [part(A, 0, 2), part(B, 1, 3), part(C, 0, 1)]);
    expectChannels(linked, 5, { 'root.x': 0.4, 'root.y': -0.05, 'root.z': 0.4 });

    const alone = linkMovements('L', [part(B, 1, 3)]);
    expect(alone.duration).toBe(2);
    expectChannels(alone, 0, { 'root.x': 0.5 });
    expectChannels(alone, 2, { 'root.x': 0.7 });
  });

  it('LESSON-15.1 c: the feet step on from where the part before left them', () => {
    const linked = linkMovements('L', [part(wWith(), 0, 3), part(wWith(), 0, 3)]);

    expectFoot(linked, 0, 3.5, 0.1, 0.346875);
    expectFoot(linked, 0, 6, 0.1, 0.6);
    expectFoot(linked, 1, 6, -0.1, 0.6);
    expect(Math.abs(channel(linked, 'root.z', 6) - 0.6)).toBeLessThanOrEqual(1e-9);
  });

  it('LESSON-15.1 g: a foot that stepped before the part starts where it then stands', () => {
    const linked = linkMovements('G', [part(WUJI_QISHI, 5, 14)]);
    const left = linked.steps?.find((foot) => foot.chain.end === 'leftAnkle');
    if (left === undefined) {
      throw new Error('no left foot');
    }

    expect(Math.abs(left.start.x - 0.2)).toBeLessThanOrEqual(1e-9);
    for (const t of sampleTimes(9, 0.05)) {
      expect(Math.abs(footAt(left, 9, t).ankle.x - 0.2), `at ${t}`).toBeLessThanOrEqual(1e-9);
    }
  });

  it('LESSON-15.1 h: poses that differ by less than the tolerance are joined', () => {
    for (const next of [bWith({ arm: -29.99995 }), bWith({ y: -0.0500005 })]) {
      expect(() => linkMovements('L', [part(A, 0, 2), part(next, 1, 3)])).not.toThrow();
    }
  });

  it.each([
    ['arm.x', { arm: -29.999 }],
    ['root.y', { y: -0.05001 }],
    ['waist.y', { waist: 5 }],
  ] as const)('LESSON-15.1 i: refuses a part whose %s differs at the join', (name, values) => {
    expectRefused(
      () => linkMovements('L', [part(A, 0, 2), part(bWith(values), 1, 3)]),
      new RegExp(`^L part 1: .*${name.replace('.', '\\.')}`),
    );
  });

  it('LESSON-15.1 j: a channel only one part keys counts as 0 in the other', () => {
    const withNeck = (y: number): Movement<Joint> =>
      deepFreeze({
        ...A,
        keyframes: A.keyframes.map((k) => ({ ...k, rotations: { ...k.rotations, neck: { y } } })),
      });

    expectRefused(
      () => linkMovements('L', [part(withNeck(10), 0, 2), part(B, 1, 3)]),
      /^L part 1: .*neck\.y/,
    );
    const linked = linkMovements('L', [part(withNeck(0), 0, 2), part(B, 1, 3)]);
    for (const t of sampleTimes(linked.duration, 0.1)) {
      expect(channel(linked, 'neck.y', t), `at ${t}`).toBe(0);
    }
  });

  it('LESSON-15.1 k: refuses a part that cannot be cut at its ends, and no parts', () => {
    const noArmAt2: Movement<Joint> = deepFreeze({
      ...A,
      keyframes: A.keyframes.map((k) => (k.time === 2 ? { time: 2, root: k.root } : k)),
    });

    expectRefused(() => linkMovements('L', [part(A, 0, 1.5)]), /^L part 0: /);
    expectRefused(() => linkMovements('L', [part(A, 2, 2)]), /^L part 0: /);
    expectRefused(() => linkMovements('L', [part(noArmAt2, 0, 2)]), /^L part 0: .*arm\.x/);
    expectRefused(() => linkMovements('L', [part(PART_MANE, 1, 4)]), /^L part 0: .*leftAnkle/);
    expectRefused(() => linkMovements('L', [part(TEST_PLANTED, 0, 12)]), /^L part 0: /);
    expect(() => linkMovements('L', [])).toThrow(RangeError);
  });

  it('LESSON-15.1 l: refuses a part whose foot or pose is not where the part before left it', () => {
    expectRefused(
      () => linkMovements('L', [part(wWith(), 0, 3), part(wWith(-0.11), 0, 3)]),
      /^L part 1: .*rightAnkle/,
    );
    expectRefused(
      () => linkMovements('L', [part(PART_MANE, 1, 25), part(WUJI_QISHI, 2, 14)]),
      /^L part 1: /,
    );
  });
});
