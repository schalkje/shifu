// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { quatRotate } from '../math/quat';
import { TEST_STEPS } from '../movements/test-steps';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type { StickPlusJointName, Vec3 } from '../skeleton/types';
import { deepFreeze, distance } from '../testing/helpers';
import { evaluate } from './evaluate';
import { footAt, resolveSteps } from './steps';
import type { FootKey, FootSteps, Movement } from './types';

type J = StickPlusJointName;

const SKELETON = STICK_PLUS_SKELETON;

const LEFT_CHAIN = { start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' } as const;
const RIGHT_CHAIN = { start: 'rightHip', mid: 'rightKnee', end: 'rightAnkle' } as const;

function stepsOf(side: 'left' | 'right', keys: readonly FootKey[]): FootSteps<J> {
  return {
    chain: side === 'left' ? LEFT_CHAIN : RIGHT_CHAIN,
    sole: STICK_PLUS_SOLE,
    start: { x: side === 'left' ? 0.05 : -0.05, z: 0, heading: 0 },
    keys,
  };
}

function movementOf(duration: number, steps: readonly FootSteps<J>[]): Movement<J> {
  return deepFreeze({
    name: 'Steps fixture',
    duration,
    keyframes: [{ time: 0, root: { y: -0.05 } }],
    steps,
  });
}

/** The right foot's step sideways, which the test movement lacks. */
const SIDEWAYS = movementOf(3, [
  stepsOf('left', []),
  stepsOf('right', [
    { time: 2, contact: 'air', to: { x: -0.25, z: 0 } },
    { time: 3, contact: 'flat' },
  ]),
]);

describe('a step reaches its place', () => {
  it('FIGURE-18.2: the right foot stands at its place after a step sideways', () => {
    for (const t of [2, 3]) {
      const world = forwardKinematics(SKELETON, evaluate(SIDEWAYS, SKELETON, t));
      const { position, rotation } = world.rightAnkle;
      const heelOffset = quatRotate(rotation, STICK_PLUS_SOLE.heel);
      const heel: Vec3 = {
        x: position.x + heelOffset.x,
        y: position.y + heelOffset.y,
        z: position.z + heelOffset.z,
      };
      expect(distance(position, { x: -0.25, y: 0.07, z: 0 }), `ankle at ${t}`).toBeLessThan(1e-6);
      expect(distance(heel, { x: -0.25, y: 0, z: -0.07 }), `heel at ${t}`).toBeLessThan(1e-6);
      expect(
        distance(world.rightToe.position, { x: -0.25, y: 0, z: 0.23 }),
        `toe at ${t}`,
      ).toBeLessThan(1e-6);
    }
  });

  it('FIGURE-18.2: halfway through a step the foot is eased along its way and lifted', () => {
    const left = deepFreeze(TEST_STEPS).steps?.[0] as FootSteps<J>;
    const cases: [number, Vec3][] = [
      [2.5, { x: 0.08125, y: 0.115, z: 0 }],
      [3, { x: 0.15, y: 0.15, z: 0 }],
    ];
    for (const [t, ankle] of cases) {
      const state = footAt(left, TEST_STEPS.duration, t);
      expect(state.contact, `contact at ${t}`).toBe('air');
      expect(distance(state.ankle, ankle), `ankle at ${t}`).toBeLessThan(1e-6);
    }
  });

  it('FIGURE-18.2: the contact of the left foot at its key times and outside the movement', () => {
    const left = deepFreeze(TEST_STEPS).steps?.[0] as FootSteps<J>;
    const contactAt = (steps: FootSteps<J>, t: number) =>
      footAt(steps, TEST_STEPS.duration, t).contact;
    const times = [0, 2, 2.001, 4, 4.001, 9, 9.001, 20, 25, -1, Number.NaN];
    expect(times.map((t) => contactAt(left, t))).toEqual([
      'flat',
      'flat',
      'air',
      'air',
      'flat',
      'air',
      'heel',
      'flat',
      'flat',
      'flat',
      'flat',
    ]);

    expect(left.keys.length).toBe(9);
    const withoutLast = deepFreeze({ ...left, keys: left.keys.slice(0, 8) });
    expect(contactAt(withoutLast, 20)).toBe('flat');

    const still = footAt(deepFreeze({ ...left, keys: [] }), TEST_STEPS.duration, 1);
    expect(still.contact).toBe('flat');
    expect(distance(still.ankle, { x: 0.05, y: 0.07, z: 0 })).toBeLessThan(1e-6);
    expect(Math.abs(still.heading)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(still.pitch)).toBeLessThanOrEqual(1e-4);
  });
});

/** The valid keys each refused case changes one thing of. */
const BASE: readonly FootKey[] = deepFreeze([
  { time: 1, contact: 'air', to: { x: 0.25, z: 0 }, pitch: 20 },
  { time: 2, contact: 'heel' },
  { time: 3, contact: 'flat' },
]);

/** The base keys with fields of some of them replaced, by index. */
function changed(changes: Readonly<Record<number, object>>): readonly FootKey[] {
  return BASE.map((key, j) => ({ ...key, ...changes[j] }) as FootKey);
}

function thrownBy(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

/** `evaluate` at 0 and `resolveSteps` both refuse the steps, naming `path`. */
function expectRefused(
  steps: readonly FootSteps<J>[],
  wrong: FootSteps<J>,
  path: string,
  label: string,
): void {
  const movement = movementOf(4, steps);
  const errors = [
    thrownBy(() => evaluate(movement, SKELETON, 0)),
    thrownBy(() => resolveSteps(wrong, 4)),
  ];
  for (const error of errors) {
    expect(error, label).toBeInstanceOf(RangeError);
    const { message } = error as RangeError;
    expect(message.startsWith(path), `${label}: "${message}" starts with "${path}"`).toBe(true);
  }
}

function expectLeftRefused(changes: Readonly<Record<number, object>>, path: string): void {
  const left = stepsOf('left', changed(changes));
  expectRefused(
    [left],
    left,
    path,
    JSON.stringify(changes, (_, v) => (Number.isNaN(v) ? 'NaN' : v)),
  );
}

describe('wrong steps are refused', () => {
  it('FIGURE-18.6: the valid steps evaluate, also with the last key at the duration', () => {
    for (const keys of [BASE, changed({ 2: { time: 4 } })]) {
      const left = stepsOf('left', keys);
      const movement = movementOf(4, [left]);
      expect(() => evaluate(movement, SKELETON, 0)).not.toThrow();
      expect(() => resolveSteps(left, 4)).not.toThrow();
    }
  });

  it('FIGURE-18.6: a time not after the key before it is refused', () => {
    expectLeftRefused({ 1: { time: 1 } }, 'leftAnkle keys[1].time:');
    expectLeftRefused({ 1: { time: 0.5 } }, 'leftAnkle keys[1].time:');
  });

  it('FIGURE-18.6: a first key that is not after 0 is refused', () => {
    for (const time of [0, -1, Number.NaN]) {
      expectLeftRefused({ 0: { time } }, 'leftAnkle keys[0].time:');
    }
  });

  it('FIGURE-18.6: a key after the end of the movement is refused', () => {
    expectLeftRefused({ 2: { time: 4.001 } }, 'leftAnkle keys[2].time:');
  });

  it('FIGURE-18.6: a flat foot that still has a pitch is refused', () => {
    expectLeftRefused({ 1: { contact: 'flat' } }, 'leftAnkle keys[1].contact:');
  });

  it('FIGURE-18.6: a heel contact with the toes down is refused', () => {
    expectLeftRefused({ 0: { pitch: -20 } }, 'leftAnkle keys[1].contact:');
  });

  it('FIGURE-18.6: a ball contact with the toes up is refused', () => {
    expectLeftRefused({ 1: { contact: 'ball' } }, 'leftAnkle keys[1].contact:');
  });

  it('FIGURE-18.6: a heel contact that turns the toes down is refused', () => {
    expectLeftRefused({ 1: { pitch: -5 } }, 'leftAnkle keys[1].pitch:');
  });

  it('FIGURE-18.6: a ball contact that turns the toes up is refused', () => {
    expectLeftRefused(
      { 0: { pitch: -20 }, 1: { contact: 'ball', pitch: 5 } },
      'leftAnkle keys[1].pitch:',
    );
  });

  it('FIGURE-18.6: of two wrong keys the first is named', () => {
    expectLeftRefused({ 1: { pitch: -5 }, 2: { time: 5 } }, 'leftAnkle keys[1].pitch:');
  });

  it('FIGURE-18.6: wrong keys of the right foot beside a valid left one are named', () => {
    for (const time of [1, 0.5]) {
      const right = stepsOf('right', changed({ 1: { time } }));
      expectRefused(
        [stepsOf('left', BASE), right],
        right,
        'rightAnkle keys[1].time:',
        `right keys[1] at ${time}`,
      );
    }
  });
});
