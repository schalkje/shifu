// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { TEST_STEPS } from '../movements/test-steps';
import { TEST_WAVE } from '../movements/test-wave';
import { TEST_PLANTED } from '../movements/test-planted';
import { quatRotate } from '../math/quat';
import { handOfShape, handsOf, RELAXED_HANDS } from '../skeleton/hands';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import {
  type Pose,
  STICK_PLUS_JOINTS,
  type StickPlusJointName,
  type WorldTransforms,
} from '../skeleton/types';
import {
  deepFreeze,
  distance,
  HANDS_H,
  maxHandDifference,
  maxPoseDifference,
  sampleTimes,
  weightsOf,
} from '../testing/helpers';
import { blendPoses } from './blend';
import { evaluate } from './evaluate';
import { planTransition } from './transition';
import type { FootPlace, Movement, Transition } from './types';

type J = StickPlusJointName;
type Side = 'left' | 'right';
type StickPose = Pose<J>;
type Plan = Transition<J>;
/** `[x, z, heading]`. */
type Place = readonly [number, number, number];

const SKELETON = STICK_PLUS_SKELETON;
const MOVEMENT = deepFreeze(TEST_STEPS);
const SIDES: readonly Side[] = ['left', 'right'];
const TIMEOUT_MS = 60_000;

const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

/** `P(t)` of the test design. */
const P = (t: number): StickPose => deepFreeze(evaluate(MOVEMENT, SKELETON, t));

/** `S(root, L, R)` of the test design: a standing pose, the pelvis turned by `turn` degrees. */
function S(
  root: readonly [number, number, number],
  left: Place,
  right: Place,
  turn = 0,
): StickPose {
  const [x, y, z] = root;
  const movement: Movement<J> = {
    name: 'Standing',
    duration: 1,
    keyframes: [{ time: 0, root: { x, y, z }, rotations: { pelvis: { y: turn } } }],
    steps: (MOVEMENT.steps ?? []).map((foot, i) => {
      const [px, pz, heading] = i === 0 ? left : right;
      return { ...foot, start: { x: px, z: pz, heading }, keys: [] };
    }),
  };
  return deepFreeze(evaluate(deepFreeze(movement), SKELETON, 0));
}

const HOME_L: Place = [0.05, 0, 0];
const HOME_R: Place = [-0.05, 0, 0];
const HOME = S([0, -0.03, 0.03], HOME_L, HOME_R);

const NEAR = S([0.1, -0.05, 0.03], [0.25, 0, 0], HOME_R);
const MID = S([0.1, -0.08, 0.65], [0.25, 0.45, 30], [-0.05, 0.8, 0]);
const FAR = S([0.1, -0.08, 2.3], [0.2, 2.5, 0], [-0.1, 2.1, -20]);
const SIDE = S([1.2, -0.05, 0.03], [1.3, 0, 0], [1.1, 0, 0]);

/** The pose with the arms out of 19.1 f. */
function armsOut(pose: StickPose): StickPose {
  const turned = (joint: J, z: number) => {
    const angles = pose.rotations[joint] ?? { x: 0, y: 0, z: 0 };
    return { ...angles, z: angles.z + z };
  };
  return deepFreeze({
    root: pose.root,
    rotations: {
      ...pose.rotations,
      leftShoulder: turned('leftShoulder', 90),
      rightShoulder: turned('rightShoulder', -90),
    },
  });
}

const plan = (from: StickPose, to: StickPose): Plan => planTransition(MOVEMENT, SKELETON, from, to);

// ---------------------------------------------------------------------------
// What a pose shows, by forward kinematics
// ---------------------------------------------------------------------------

/** The toe is the toe joint; the heel comes from the ankle joint, not from `steps.ts`. */
function pointsOf(world: WorldTransforms<J>, side: Side) {
  const { position, rotation } = world[`${side}Ankle`];
  const offset = quatRotate(rotation, STICK_PLUS_SOLE.heel);
  return {
    ankle: position,
    heel: { x: position.x + offset.x, y: position.y + offset.y, z: position.z + offset.z },
    toe: world[`${side}Toe`].position,
  };
}

type Point = keyof ReturnType<typeof pointsOf>;

/** Heading and pitch of a foot, in degrees, from the ankle joint's world rotation. */
function turnOf(world: WorldTransforms<J>, side: Side) {
  const f = quatRotate(world[`${side}Ankle`].rotation, { x: 0, y: 0, z: 1 });
  return {
    heading: (Math.atan2(f.x, f.z) * 180) / Math.PI,
    pitch: (Math.atan2(f.y, Math.hypot(f.x, f.z)) * 180) / Math.PI,
  };
}

/** The turn from one heading to another the short way, in degrees. */
function shortTurn(from: number, to: number): number {
  return ((((to - from + 180) % 360) + 360) % 360) - 180;
}

// ---------------------------------------------------------------------------
// Sampling every 1 ms
// ---------------------------------------------------------------------------

interface Frame {
  readonly t: number;
  readonly pose: StickPose;
  readonly world: WorldTransforms<J>;
}

/** What the checks need of a way sampled every 1 ms. */
interface Sampled {
  readonly count: number;
  /** The largest move of a joint between two samples, and where. */
  readonly largest: number;
  readonly largestAt: string;
  /** The worst value of each broken bound of bones and ground, and of the angles. */
  readonly body: readonly [string, string][];
  readonly angles: readonly [string, string][];
  /** Every tenth sample, and the last. */
  readonly frames: readonly Frame[];
}

const BONES = SKELETON.joints.flatMap((joint) =>
  joint.parent === null
    ? []
    : [
        {
          name: joint.name,
          parent: joint.parent,
          rest: Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z),
        },
      ],
);

function sample(transition: Plan): Sampled {
  const times = sampleTimes(transition.duration, 0.001);
  const body = new Map<string, { worst: number; text: string }>();
  const angles = new Map<string, { worst: number; text: string }>();
  const keep = (
    map: Map<string, { worst: number; text: string }>,
    bound: string,
    excess: number,
    t: number,
  ) => {
    if (!(excess <= (map.get(bound)?.worst ?? 0))) {
      map.set(bound, { worst: excess, text: `by ${excess} at ${t}` });
    }
  };
  const frames: Frame[] = [];
  let previous: WorldTransforms<J> | undefined;
  let largest = 0;
  let largestAt = '';
  for (const [i, t] of times.entries()) {
    const pose = transition.poseAt(t);
    const world = forwardKinematics(SKELETON, pose);
    for (const joint of STICK_PLUS_JOINTS) {
      const { position } = world[joint];
      if (previous !== undefined) {
        const moved = distance(position, previous[joint].position);
        if (!(moved <= largest)) {
          largest = moved;
          largestAt = `${joint} at ${t}`;
        }
      }
      if (!(position.y >= -1e-6)) {
        keep(body, `ground ${joint}`, -position.y, t);
      }
    }
    for (const side of SIDES) {
      const { y } = pointsOf(world, side).heel;
      if (!(y >= -1e-6)) {
        keep(body, `ground ${side}Heel`, -y, t);
      }
    }
    for (const { name, parent, rest } of BONES) {
      const off = Math.abs(distance(world[parent].position, world[name].position) - rest);
      if (!(off <= 1e-6)) {
        keep(body, `bone ${name}`, off, t);
      }
    }
    for (const { name, limits } of SKELETON.joints) {
      const rotation = pose.rotations[name];
      for (const axis of ['x', 'y', 'z'] as const) {
        const angle = rotation?.[axis] ?? 0;
        const excess = Math.max(limits[axis].min - angle, angle - limits[axis].max);
        if (!(excess <= 1e-9)) {
          keep(angles, `${name}.${axis}`, excess, t);
        }
      }
    }
    previous = world;
    if (i % 10 === 0 || i === times.length - 1) {
      frames.push({ t, pose, world });
    }
  }
  const texts = (map: Map<string, { worst: number; text: string }>): [string, string][] =>
    [...map].map(([bound, { text }]) => [bound, text]);
  return {
    count: times.length,
    largest,
    largestAt,
    body: texts(body),
    angles: texts(angles),
    frames,
  };
}

/** The 10 ms frame at `t`. */
function frameAt({ frames }: Sampled, t: number): Frame {
  const frame = frames[Math.round(t * 100)];
  expect(Math.abs((frame?.t ?? Number.NaN) - t), `a sample at ${t}`).toBeLessThan(1e-9);
  return frame;
}

// ---------------------------------------------------------------------------
// Ways and their expected steps
// ---------------------------------------------------------------------------

/** One expected step; `place` is undefined where the test design asserts none. */
type Stride = readonly [Side, Place | undefined];

interface Expected {
  readonly name: string;
  readonly from: StickPose;
  readonly to: StickPose;
  /** Where the feet stand in `from`; a foot left out is not asserted. */
  readonly start: Readonly<Partial<Record<Side, Place>>>;
  readonly strides: readonly Stride[];
  readonly duration: number;
  /** The first step's foot is in the air in `from`; the last one's in `to`. */
  readonly airStart?: boolean;
  readonly airEnd?: boolean;
}

interface ExpectedStep {
  readonly side: Side;
  readonly start: number;
  readonly end: number;
  /** The middle and the end of the swing. */
  readonly middle: number;
  readonly lands: number;
  readonly from: Place | undefined;
  readonly to: Place | undefined;
}

function stepsOf(expected: Expected): ExpectedStep[] {
  const places: Partial<Record<Side, Place>> = { ...expected.start };
  return expected.strides.map(([side, to], k) => {
    const last = k === expected.strides.length - 1;
    const step = {
      side,
      start: k === 0 && expected.airStart === true ? 0 : 1.6 * k + 0.6,
      end: last && expected.airEnd === true ? expected.duration : 1.6 * (k + 1),
      middle: 1.6 * k + 1.1,
      lands: 1.6 * (k + 1),
      from: places[side],
      to,
    };
    places[side] = to;
    return step;
  });
}

/** The duration, and the feet, times and places of the steps. */
function expectPlan(transition: Plan, expected: Expected): void {
  const steps = stepsOf(expected);
  expect(Math.abs(transition.duration - expected.duration), 'duration').toBeLessThanOrEqual(1e-9);
  expect(transition.steps.map((s) => s.foot)).toEqual(steps.map((s) => `${s.side}Ankle`));
  const violations: string[] = [];
  for (const [k, step] of steps.entries()) {
    const actual = transition.steps[k];
    if (!(Math.abs(actual.start - step.start) <= 1e-9)) {
      violations.push(`step ${k + 1} starts at ${actual.start}, not ${step.start}`);
    }
    if (!(Math.abs(actual.end - step.end) <= 1e-9)) {
      violations.push(`step ${k + 1} ends at ${actual.end}, not ${step.end}`);
    }
    const compare = (label: string, place: FootPlace, wanted: Place | undefined) => {
      if (wanted === undefined) {
        return;
      }
      const [x, z, heading] = wanted;
      if (
        !(
          Math.abs(place.x - x) <= 1e-4 &&
          Math.abs(place.z - z) <= 1e-4 &&
          Math.abs(shortTurn(heading, place.heading)) <= 1e-3
        )
      ) {
        violations.push(
          `step ${k + 1} ${label}: ${JSON.stringify(place)}, not ${JSON.stringify(wanted)}`,
        );
      }
    };
    compare('from', actual.from, step.from);
    compare('to', actual.to, step.to);
  }
  expect(violations).toEqual([]);
}

/** Within 1 mm of the place at `start`, every 10 ms to `end`; on the ground if asked. */
function stillness(
  sampled: Sampled,
  side: Side,
  points: readonly Point[],
  start: number,
  end: number,
  onGround: Point | undefined,
): string[] {
  const violations: string[] = [];
  const first = pointsOf(frameAt(sampled, start).world, side);
  for (let i = Math.round(start * 100); i <= Math.round(end * 100); i += 1) {
    const { t, world } = sampled.frames[i];
    const now = pointsOf(world, side);
    for (const point of points) {
      const off = distance(now[point], first[point]);
      if (!(off <= 0.001)) {
        violations.push(`${side} ${point} moves ${off} m in ${start}-${end}, at ${t}`);
      }
    }
    if (onGround !== undefined && !(now[onGround].y <= 1e-6)) {
      violations.push(`${side} ${onGround} at y ${now[onGround].y} at ${t}`);
    }
    if (violations.length > 0) {
      break;
    }
  }
  return violations;
}

/**
 * The checks of 19.1 b. A foot in the air in `from` hangs still until 0.6; a
 * foot on its heel in `from` (`onHeel`) stands on that, not its toe, until 0.6.
 */
function expectOneFootAtATime(sampled: Sampled, expected: Expected, onHeel?: Side): void {
  const steps = stepsOf(expected);
  const violations: string[] = [];
  for (const [k, step] of steps.entries()) {
    if (k > 0 && !(step.start >= steps[k - 1].end - 1e-9)) {
      violations.push(`steps ${k} and ${k + 1} overlap`);
    }
    violations.push(
      ...stillness(
        sampled,
        other(step.side),
        ['ankle', 'heel', 'toe'],
        step.start,
        step.end,
        undefined,
      ),
    );
    const { heel, toe } = pointsOf(frameAt(sampled, step.middle).world, step.side);
    if (!(Math.min(heel.y, toe.y) > 0.04)) {
      violations.push(`${step.side} foot only ${Math.min(heel.y, toe.y)} m up at ${step.middle}`);
    }
  }
  if (expected.airStart === true) {
    violations.push(
      ...stillness(sampled, steps[0].side, ['ankle', 'heel', 'toe'], 0, 0.6, undefined),
    );
  }
  // Between its steps, a foot stands on its toe.
  for (const side of SIDES) {
    let free = 0;
    const gaps: [number, number][] = [];
    for (const step of steps.filter((s) => s.side === side)) {
      // A step from the start leaves no gap before it: the foot is in the air.
      if (step.start > 0) {
        gaps.push([free, step.start]);
      }
      free = step.end;
    }
    if (free < expected.duration - 1e-9) {
      gaps.push([free, expected.duration]);
    }
    for (const [start, end] of gaps) {
      const point = side === onHeel && start === 0 ? 'heel' : 'toe';
      violations.push(...stillness(sampled, side, [point], start, end, point));
    }
  }
  expect(violations).toEqual([]);
}

/** 19.1 c: at the end of each swing the foot stands flat at the step's place. */
function expectLandings(sampled: Sampled, expected: Expected): void {
  const violations: string[] = [];
  for (const [k, step] of stepsOf(expected).entries()) {
    const lands = !(expected.airEnd === true && k === expected.strides.length - 1);
    if (!lands || step.to === undefined) {
      continue;
    }
    const { world } = frameAt(sampled, step.lands);
    const { ankle, heel, toe } = pointsOf(world, step.side);
    const { heading } = turnOf(world, step.side);
    const [x, z, wanted] = step.to;
    if (
      !(
        Math.hypot(ankle.x - x, ankle.z - z) <= 1e-4 &&
        Math.abs(ankle.y - 0.07) <= 1e-6 &&
        Math.abs(heel.y) <= 1e-6 &&
        Math.abs(toe.y) <= 1e-6 &&
        Math.abs(shortTurn(wanted, heading)) <= 1e-3
      )
    ) {
      violations.push(
        `${step.side} at ${step.lands}: ankle ${JSON.stringify(ankle)}, heading ${heading}, ` +
          `heel ${heel.y}, toe ${toe.y}`,
      );
    }
  }
  expect(violations).toEqual([]);
}

// The eight ways of FIGURE-19: to `HOME` and back out again.

const toHome = (
  name: string,
  from: StickPose,
  start: Readonly<Record<Side, Place>>,
  duration: number,
  strides: readonly Stride[],
): Expected => ({ name: `${name} to HOME`, from, to: HOME, start, duration, strides });

const fromHome = (
  name: string,
  to: StickPose,
  duration: number,
  strides: readonly Stride[],
): Expected => ({
  name: `HOME to ${name}`,
  from: HOME,
  to,
  start: { left: HOME_L, right: HOME_R },
  duration,
  strides,
});

const L = (place: Place): Stride => ['left', place];
const R = (place: Place): Stride => ['right', place];
/** A place of `SIDE`: z and heading 0. */
const X = (x: number): Place => [x, 0, 0];

const FAR_WAY: readonly Stride[] = [
  L([0.1417, 1.9863, 0]),
  R([-0.0635, 1.6304, -14.286]),
  L([0.1281, 1.3242, 0]),
  R([-0.0783, 0.9782, -8.571]),
  L([0.102, 0.6615, 0]),
  R([-0.0618, 0.3269, -2.857]),
];

const EIGHT: readonly Expected[] = [
  toHome('NEAR', NEAR, { left: [0.25, 0, 0], right: HOME_R }, 2.2, [L(HOME_L)]),
  fromHome('NEAR', NEAR, 2.2, [L([0.25, 0, 0])]),
  toHome('MID', MID, { left: [0.25, 0.45, 30], right: [-0.05, 0.8, 0] }, 5.4, [
    R([-0.0491, 0.3256, 0]),
    L(HOME_L),
    R(HOME_R),
  ]),
  fromHome('MID', MID, 5.4, [R([-0.0491, 0.3256, 0]), L([0.25, 0.45, 30]), R([-0.05, 0.8, 0])]),
  toHome('FAR', FAR, { left: [0.2, 2.5, 0], right: [-0.1, 2.1, -20] }, 13.4, [
    ...FAR_WAY,
    L(HOME_L),
    R(HOME_R),
  ]),
  fromHome('FAR', FAR, 13.4, [...[...FAR_WAY].reverse(), R([-0.1, 2.1, -20]), L([0.2, 2.5, 0])]),
  toHome('SIDE', SIDE, { left: X(1.3), right: X(1.1) }, 16.6, [
    R(X(0.87)),
    L(X(1.05)),
    R(X(0.64)),
    L(X(0.8)),
    R(X(0.41)),
    L(X(0.55)),
    R(X(0.18)),
    L(X(0.3)),
    R(X(-0.05)),
    L(X(0.05)),
  ]),
  fromHome('SIDE', SIDE, 16.6, [
    L(X(0.3)),
    R(X(0.18)),
    L(X(0.55)),
    R(X(0.41)),
    L(X(0.8)),
    R(X(0.64)),
    L(X(1.05)),
    R(X(0.87)),
    L(X(1.3)),
    R(X(1.1)),
  ]),
];

const shared = new Map<string, { transition: Plan; sampled: Sampled }>();

/** A way planned and sampled on first use, and shared between the tests. */
function walked(name: string): { transition: Plan; sampled: Sampled } {
  let way = shared.get(name);
  if (way === undefined) {
    const expected = EIGHT.find((e) => e.name === name) as Expected;
    const transition = plan(expected.from, expected.to);
    way = { transition, sampled: sample(transition) };
    shared.set(name, way);
  }
  return way;
}

// ---------------------------------------------------------------------------
// FIGURE-19.1
// ---------------------------------------------------------------------------

describe('one foot at a time', () => {
  it('FIGURE-19.1: the eight ways take the steps and the time given, from pose to pose', () => {
    for (const expected of EIGHT) {
      const transition = plan(expected.from, expected.to);
      expectPlan(transition, expected);
      const { duration } = transition;
      expect(transition.poseAt(0), expected.name).toBe(expected.from);
      expect(transition.poseAt(duration), expected.name).toBe(expected.to);
      expect(maxPoseDifference(transition.poseAt(1e-6), expected.from)).toBeLessThanOrEqual(1e-3);
      expect(
        maxPoseDifference(transition.poseAt(duration - 1e-6), expected.to),
      ).toBeLessThanOrEqual(1e-3);
    }
  });

  it(
    'FIGURE-19.1: while one foot steps the other stands still, and between steps both do',
    () => {
      for (const expected of EIGHT) {
        expectOneFootAtATime(walked(expected.name).sampled, expected);
      }
    },
    TIMEOUT_MS,
  );

  it(
    "FIGURE-19.1: after each step the foot stands flat at the step's place",
    () => {
      for (const expected of EIGHT) {
        expectLandings(walked(expected.name).sampled, expected);
      }
    },
    TIMEOUT_MS,
  );

  it(
    'FIGURE-19.1: the left foot stays to the left of the right one',
    () => {
      const violations: string[] = [];
      for (const { name } of EIGHT) {
        for (const { t, world } of walked(name).sampled.frames) {
          const left = world.leftAnkle.position;
          const right = world.rightAnkle.position;
          const heading = turnOf(world, 'left').heading;
          const h =
            ((heading + shortTurn(heading, turnOf(world, 'right').heading) / 2) * Math.PI) / 180;
          const sideways = (left.x - right.x) * Math.cos(h) - (left.z - right.z) * Math.sin(h);
          if (!(sideways > 0)) {
            violations.push(`${name} at ${t}: ${sideways} m`);
            break;
          }
        }
      }
      expect(violations).toEqual([]);
    },
    TIMEOUT_MS,
  );

  it(
    'FIGURE-19.1: in the first swing the pelvis stands still over the standing ankle',
    () => {
      // sqrt(0.82^2 - d^2) - 0.84, `d` the distance seen from above to the furthest ankle.
      const height = (d2: number) => Math.sqrt(0.82 ** 2 - d2) - 0.84;
      const cases: [string, number, number, number][] = [
        ['NEAR to HOME', -0.05, height(0.15 ** 2), 0],
        ['MID to HOME', 0.25, height(0.15 ** 2 + 0.35 ** 2), 0.45],
        ['FAR to HOME', -0.1, height(0.15 ** 2 + 0.4 ** 2), 2.1],
        ['SIDE to HOME', 1.3, height(0.28 ** 2), 0],
      ];
      const violations: string[] = [];
      for (const [name, x, y, z] of cases) {
        const { sampled } = walked(name);
        for (let i = 60; i <= 160; i += 1) {
          const { t, pose } = sampled.frames[i];
          if (!(distance(pose.root, { x, y, z }) <= 1e-6)) {
            violations.push(`${name} at ${t}: ${JSON.stringify(pose.root)}, not ${[x, y, z]}`);
            break;
          }
        }
      }
      expect(violations).toEqual([]);
    },
    TIMEOUT_MS,
  );

  it('FIGURE-19.1: the arms ease to their end pose over the whole way', () => {
    const transition = plan(armsOut(NEAR), HOME);
    const pose = transition.poseAt(1.1);
    expect(Math.abs((pose.rotations.leftShoulder?.z ?? 0) - 45)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs((pose.rotations.rightShoulder?.z ?? 0) + 45)).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-19.1: without a foot to move it takes 1 s and no step', () => {
    const from = P(4);
    const to = P(5);
    const transition = plan(from, to);
    expect(transition.duration).toBe(1);
    expect(transition.steps).toEqual([]);
    for (const t of sampleTimes(1, 0.01)) {
      const world = forwardKinematics(SKELETON, transition.poseAt(t));
      expect(distance(world.leftAnkle.position, { x: 0.25, y: 0.07, z: 0 })).toBeLessThan(1e-6);
      expect(distance(world.rightAnkle.position, { x: -0.05, y: 0.07, z: 0 })).toBeLessThan(1e-6);
    }
    const halfway = {
      x: (from.root.x + to.root.x) / 2,
      y: (from.root.y + to.root.y) / 2,
      z: (from.root.z + to.root.z) / 2,
    };
    expect(distance(transition.poseAt(0.5).root, halfway)).toBeLessThan(1e-6);
  });

  it('FIGURE-19.1: a foot that only tilts at its place rolls on its heel without a step', () => {
    const transition = plan(P(9), P(10));
    expect(transition.duration).toBe(1);
    expect(transition.steps).toEqual([]);
    for (const t of sampleTimes(1, 0.01)) {
      const world = forwardKinematics(SKELETON, transition.poseAt(t));
      const { heel } = pointsOf(world, 'left');
      expect(distance(heel, { x: 0.25, y: 0, z: 0.38 }), `heel at ${t}`).toBeLessThan(1e-6);
    }
    const middle = forwardKinematics(SKELETON, transition.poseAt(0.5));
    expect(Math.abs(turnOf(middle, 'left').pitch - 10)).toBeLessThanOrEqual(1e-4);
  });

  it('FIGURE-19.1: a movement without steps blends for 1 s', () => {
    const cases: [Movement<J>, number, number][] = [
      [TEST_PLANTED, 6, 0],
      [TEST_WAVE, 0, 1],
    ];
    for (const [movement, a, b] of cases) {
      const from = deepFreeze(evaluate(movement, SKELETON, a));
      const to = deepFreeze(evaluate(movement, SKELETON, b));
      const transition = planTransition(movement, SKELETON, from, to);
      expect(transition.duration).toBe(1);
      expect(transition.steps).toEqual([]);
      expect(transition.poseAt(0.25)).toEqual(blendPoses(movement, SKELETON, from, to, 0.25));
    }
  });

  it('FIGURE-19.1: from a pose to itself takes no time', () => {
    const pose = P(4);
    const transition = plan(pose, P(4));
    expect(transition.duration).toBe(0);
    expect(transition.steps).toEqual([]);
    expect(maxPoseDifference(transition.poseAt(0), pose)).toBeLessThanOrEqual(1e-6);
  });

  it('FIGURE-19.1: a single foot takes one step, however far', () => {
    const from = S([0.1, -0.12, 0.2], [0.25, 0.45, 0], HOME_R);
    expectPlan(plan(from, HOME), {
      name: 'one far foot',
      from,
      to: HOME,
      start: { left: [0.25, 0.45, 0], right: HOME_R },
      duration: 2.2,
      strides: [L(HOME_L)],
    });
  });

  it('FIGURE-19.1: too far to search, it still walks there, the left foot first', () => {
    const to = S([0, -0.03, 30.03], [0.05, 30, 0], [-0.05, 30, 0]);
    const transition = plan(HOME, to);
    expect(transition.steps.map((s) => s.foot)).toEqual(
      Array.from({ length: 76 }, (_, i) => (i % 2 === 0 ? 'leftAnkle' : 'rightAnkle')),
    );
    expect(Math.abs(transition.duration - 122.2)).toBeLessThanOrEqual(1e-9);
    expect(transition.poseAt(transition.duration)).toBe(to);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-19.2
// ---------------------------------------------------------------------------

describe("the way keeps the figure's guarantees", () => {
  it(
    'FIGURE-19.2: the eight ways move smoothly, within the limits and above the ground',
    () => {
      const counts: Record<string, number> = { NEAR: 2201, MID: 5401, FAR: 13401, SIDE: 16601 };
      const violations: string[] = [];
      for (const { name } of EIGHT) {
        const { sampled } = walked(name);
        expect(sampled.count, name).toBe(counts[name.replace(/ to HOME|HOME to /, '')]);
        if (!(sampled.largest <= 0.002)) {
          violations.push(`${name}: moves ${sampled.largest} m, ${sampled.largestAt}`);
        }
        for (const [bound, text] of [...sampled.body, ...sampled.angles]) {
          violations.push(`${name}: ${bound} ${text}`);
        }
      }
      expect(violations).toEqual([]);
    },
    TIMEOUT_MS,
  );

  it(
    'FIGURE-19.2: with the arms stretched out it stays smooth and within the limits',
    () => {
      const sampled = sample(plan(armsOut(NEAR), HOME));
      expect(sampled.count).toBe(2201);
      expect(sampled.largest, sampled.largestAt).toBeLessThanOrEqual(0.002);
      expect([...sampled.body, ...sampled.angles]).toEqual([]);
    },
    TIMEOUT_MS,
  );
});

// ---------------------------------------------------------------------------
// FIGURE-19.4
// ---------------------------------------------------------------------------

/** Bow stances with the feet 0.61 m apart, the back one and the pelvis turned out, as in #24. */
const BOW_LEFT = S([-0.095, -0.13, 0.385], [0.05, 0.61, 0], [-0.249497, -0.020503, -45], -10);
const BOW_RIGHT = S([-0.055, -0.13, 0.995], [0.099497, 0.589497, 45], [-0.2, 1.22, 0], 10);
const PARALLEL = S([0, -0.07, 0], [0.2, 0, 0], [-0.2, 0, 0]);

describe('from a long stance', () => {
  /** How far the pelvis is from its place above the standing ankle, over the ground. */
  const lean = (world: WorldTransforms<J>, side: Side): number => {
    const { ankle } = pointsOf(world, side);
    const { x, z } = world.pelvis.position;
    return Math.hypot(x - ankle.x, z - ankle.z);
  };
  const standingSide = ({ foot }: Plan['steps'][number]): Side =>
    foot === 'leftAnkle' ? 'right' : 'left';

  const WAYS: readonly (readonly [string, StickPose, StickPose])[] = [
    ['left bow to parallel', BOW_LEFT, PARALLEL],
    ['right bow to left bow', BOW_RIGHT, BOW_LEFT],
    ['right bow to parallel', BOW_RIGHT, PARALLEL],
  ];

  it.each(WAYS)(
    'FIGURE-19.4: %s: it steps back without a squat, over the standing foot',
    (_name, from, to) => {
      const transition = plan(from, to);
      const sampled = sample(transition);
      const violations: string[] = [];

      let lowest = 0;
      let furthest = 0;
      for (const { t, world } of sampled.frames) {
        lowest = Math.max(lowest, 0.96 - world.pelvis.position.y);
        const step = transition.steps.find(({ start, end }) => t >= start && t <= end);
        if (step !== undefined) furthest = Math.max(furthest, lean(world, standingSide(step)));
      }
      if (!(lowest <= 0.16)) violations.push(`the pelvis sinks ${lowest} m`);
      if (!(furthest <= 0.2 + 1e-6)) violations.push(`the pelvis leans ${furthest} m`);

      for (const step of transition.steps) {
        violations.push(
          ...stillness(
            sampled,
            standingSide(step),
            ['ankle', 'heel', 'toe'],
            Math.round(step.start * 100) / 100,
            Math.round(step.end * 100) / 100,
            'toe',
          ),
        );
      }
      if (!(sampled.largest <= 0.002)) {
        violations.push(`moves ${sampled.largest} m, ${sampled.largestAt}`);
      }
      violations.push(...sampled.body.map(([bound, text]) => `${bound} ${text}`));
      // FIGURE-19 allows an ankle of a turned stance to pass its limit.
      violations.push(
        ...sampled.angles
          .filter(([bound, text]) => !/Ankle/.test(`${bound} ${text}`))
          .map(([bound, text]) => `${bound} ${text}`),
      );
      expect(violations).toEqual([]);
    },
    TIMEOUT_MS,
  );

  it('FIGURE-19.4: on a short way the pelvis stays straight above the standing foot', () => {
    const transition = plan(NEAR, HOME);
    for (const step of transition.steps) {
      for (const t of [step.start, (step.start + step.end) / 2, step.end]) {
        const world = forwardKinematics(SKELETON, transition.poseAt(t));
        expect(lean(world, standingSide(step)), `at ${t}`).toBeLessThan(1e-6);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// FIGURE-19.3
// ---------------------------------------------------------------------------

/** A case of 19.3. It is made on first use: h starts from a pose of another transition. */
interface Middle {
  readonly title: string;
  readonly expected: () => Expected;
  readonly onHeel?: Side;
  /** What the case checks besides. */
  readonly also?: (sampled: Sampled) => void;
}

const LEFT_HOME = L(HOME_L);
const RIGHT_HOME = R(HOME_R);
/** Where the right foot stands at `P(8)` and `P(9.5)`, turned on its ball. */
const TURNED_R: Place = [0.009528, 0.007837, -15];
/** Where the left foot stands once it has turned out on its heel. */
const TURNED_L: Place = [0.285, 0.440622, 30];

const toStart = (
  from: StickPose,
  start: Expected['start'],
  duration: number,
  strides: readonly Stride[],
  airStart = false,
): Expected => ({ name: 'to P(0)', from, to: P(0), start, duration, strides, airStart });

const MIDDLE: readonly Middle[] = [
  {
    title: 'the left foot in the air is set down',
    expected: () => toStart(P(3), { left: [0.15, 0, 0], right: HOME_R }, 2.2, [LEFT_HOME], true),
  },
  {
    title: 'the right foot in the air is down before the left one leaves',
    expected: () =>
      toStart(
        P(16),
        // Where the right foot is depends on the pitch the movement gives its
        // heel lift, so the test design asserts no place of it.
        { left: TURNED_L },
        7,
        [['right', undefined], ['left', undefined], RIGHT_HOME, LEFT_HOME],
        true,
      ),
  },
  {
    title: 'the left foot in the air is set down on the way, then the right one steps',
    expected: () =>
      toStart(
        P(8),
        { left: [0.25, 0.224138, 0], right: TURNED_R },
        5.4,
        [L([0.1563, 0.064, 0]), RIGHT_HOME, LEFT_HOME],
        true,
      ),
  },
  {
    title: 'a foot tilted on its ball rolls flat before the other one steps',
    expected: () =>
      toStart(
        P(14.5),
        // R: turned on its ball, its heel up.
        { left: TURNED_L, right: TURNED_R },
        5.4,
        [L([0.1526, 0.1069, 15]), RIGHT_HOME, LEFT_HOME],
      ),
    also: (sampled) => {
      const { heel, toe } = pointsOf(frameAt(sampled, 0.6).world, 'right');
      expect(Math.abs(heel.y), `heel at 0.6: ${heel.y}`).toBeLessThanOrEqual(1e-6);
      expect(distance(toe, { x: -0.05, y: 0, z: 0.23 })).toBeLessThan(1e-6);
    },
  },
  {
    title: 'a foot on its heel stays on it until it leaves',
    expected: () =>
      toStart(P(9.5), { left: [0.25, 0.45, 0], right: TURNED_R }, 5.4, [
        L([0.1637, 0.1209, 0]),
        RIGHT_HOME,
        LEFT_HOME,
      ]),
    onHeel: 'left',
    also: (sampled) => {
      for (let i = 0; i <= 60; i += 1) {
        const { t, world } = sampled.frames[i];
        const { heel } = pointsOf(world, 'left');
        expect(distance(heel, { x: 0.25, y: 0, z: 0.38 }), `heel at ${t}`).toBeLessThan(1e-6);
        expect(Math.abs(turnOf(world, 'left').pitch - 10), `pitch at ${t}`).toBeLessThanOrEqual(
          1e-4,
        );
      }
    },
  },
  {
    title: 'a step that ends in the air waits there',
    expected: () => ({
      name: 'P(2) to P(3)',
      from: P(2),
      to: P(3),
      start: { left: HOME_L, right: HOME_R },
      duration: 2.2,
      strides: [L([0.15, 0, 0])],
      airEnd: true,
    }),
    also: (sampled) => {
      for (let i = 160; i <= 220; i += 1) {
        const { t, world } = sampled.frames[i];
        const off = distance(world.leftAnkle.position, { x: 0.15, y: 0.15, z: 0 });
        expect(off, `ankle at ${t}`).toBeLessThan(1e-6);
      }
    },
  },
  {
    title: 'the foot that ends in the air takes the last step',
    expected: () => ({
      name: 'P(0) to P(8)',
      from: P(0),
      to: P(8),
      start: { left: HOME_L, right: HOME_R },
      duration: 5.4,
      strides: [L([0.1563, 0.064, 0]), R(TURNED_R), L([0.25, 0.224138, 0])],
      airEnd: true,
    }),
  },
  {
    title: 'from the middle of another transition the foot in the air goes first',
    expected: () => {
      const pose = deepFreeze(plan(MID, HOME).poseAt(1.1));
      return {
        name: 'MID to HOME at 1.1, to HOME',
        from: pose,
        to: HOME,
        start: { left: [0.25, 0.45, 30], right: [-0.0496, 0.566, 0] },
        duration: 5.4,
        strides: [R([-0.049, 0.2671, 0]), LEFT_HOME, RIGHT_HOME],
        airStart: true,
      };
    },
  },
];

describe('from the middle of a step', () => {
  for (const { title, expected: make, onHeel, also } of MIDDLE) {
    it(
      `FIGURE-19.3: ${title}`,
      () => {
        const expected = make();
        const transition = plan(expected.from, expected.to);
        expectPlan(transition, expected);
        expect(transition.poseAt(0)).toBe(expected.from);
        expect(transition.poseAt(transition.duration)).toBe(expected.to);
        const sampled = sample(transition);
        expect(sampled.largest, sampled.largestAt).toBeLessThanOrEqual(0.002);
        expect(sampled.body).toEqual([]);
        expectOneFootAtATime(sampled, expected, onHeel);
        expectLandings(sampled, expected);
        also?.(sampled);
      },
      TIMEOUT_MS,
    );
  }
});

describe('the hands in a transition', () => {
  const halfFist = weightsOf({ fist: 0.5, relaxed: 0.5 });

  it('FIGURE-22.5 f: where only the hands differ it is a blend of 1 s', () => {
    const still = { root: { x: 0, y: 0, z: 0 }, rotations: {} };
    const fistLeft = { left: handOfShape('fist'), right: handOfShape('relaxed') };
    const from: StickPose = deepFreeze({ ...still, hands: fistLeft });
    const to: StickPose = deepFreeze({ ...still, hands: RELAXED_HANDS });
    const way = planTransition(HANDS_H, SKELETON, from, to);

    expect(way.duration).toBe(1);
    const half = { hands: { left: halfFist, right: weightsOf({ relaxed: 1 }) } };
    expect(maxHandDifference(way.poseAt(0.5), half)).toBeLessThanOrEqual(1e-9);
    expect(planTransition(HANDS_H, SKELETON, from, structuredClone(from)).duration).toBe(0);
  });

  it('FIGURE-22.5 g: the hands change over the whole of a transition with a step', () => {
    const from: StickPose = deepFreeze({
      ...HOME,
      hands: { left: handOfShape('fist'), right: handOfShape('fist') },
    });
    const way = plan(from, NEAR);
    expect(way.steps.length).toBe(1);
    expect(Math.abs(way.duration - 2.2)).toBeLessThanOrEqual(1e-9);

    const half = { hands: { left: halfFist, right: halfFist } };
    expect(maxHandDifference(way.poseAt(1.1), half)).toBeLessThanOrEqual(1e-9);

    const times = sampleTimes(way.duration, 0.001);
    expect(times.length).toBe(2201);
    let rise = 0;
    let sumOff = 0;
    let largest = 0;
    let previous = handsOf(way.poseAt(0));
    for (const t of times) {
      const hands = handsOf(way.poseAt(t));
      for (const hand of ['left', 'right'] as const) {
        const { relaxed, settled, fist, hook } = hands[hand];
        rise = Math.max(rise, fist - previous[hand].fist);
        sumOff = Math.max(sumOff, Math.abs(relaxed + settled + fist + hook - 1));
      }
      largest = Math.max(largest, maxHandDifference({ hands: previous }, { hands }));
      previous = hands;
    }
    expect(rise).toBeLessThanOrEqual(0);
    expect(sumOff).toBeLessThanOrEqual(1e-12);
    expect(largest).toBeLessThanOrEqual(0.0007);
    for (const hand of ['left', 'right'] as const) {
      expect(handsOf(way.poseAt(0))[hand].fist, hand).toBe(1);
      expect(handsOf(way.poseAt(way.duration))[hand].fist, hand).toBe(0);
    }
  });
});
