// @vitest-environment node
/**
 * The movement Part the Wild Horse's Mane (FIGURE-21.1 to 21.4). The cases are
 * those of docs/changes/24-lesson-2/test-design.md ("Unit tests").
 */

import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { interpolateChannel } from '../animation/interpolate';
import { resolveSteps } from '../animation/steps';
import type { ChannelKey } from '../animation/types';
import { quatRotate } from '../math/quat';
import { handsOf } from '../skeleton/hands';
import { directionVectors, forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import {
  HAND_SHAPES,
  STICK_PLUS_JOINTS,
  type StickPlusJointName,
  type Vec3,
  type WorldTransforms,
} from '../skeleton/types';
import {
  deepFreeze,
  distance,
  kneeFlexionDeg,
  type MovementSample,
  maxHandDifference,
  peakJointSpeed,
  sampleMovement,
  seatOf,
  weightsOf,
} from '../testing/helpers';
import { PART_MANE, PART_MANE_PHASES } from './part-mane';
import { WUJI_QISHI } from './wuji-qishi';

type J = StickPlusJointName;
type Side = 'left' | 'right';

const SKELETON = STICK_PLUS_SKELETON;
const MOVEMENT = deepFreeze(PART_MANE);
const SIDES: readonly Side[] = ['left', 'right'];
const AXES = ['x', 'y', 'z'] as const;

const poseAt = (t: number) => evaluate(MOVEMENT, SKELETON, t);
const worldAt = (t: number) => forwardKinematics(SKELETON, poseAt(t));

let coarse: MovementSample<J>[] | undefined;
let fine: MovementSample<J>[] | undefined;

/** The movement every 10 ms, sampled on first use and shared. */
function tenMs(): MovementSample<J>[] {
  coarse ??= sampleMovement(MOVEMENT, SKELETON, 0.01);
  return coarse;
}

/** The movement every 1 ms, sampled on first use and shared. */
function oneMs(): MovementSample<J>[] {
  fine ??= sampleMovement(MOVEMENT, SKELETON, 0.001);
  return fine;
}

/** The 10 ms samples from `start` to `end`, both included. */
const between = (start: number, end: number) =>
  tenMs().filter((s) => s.t >= start - 1e-9 && s.t <= end + 1e-9);

/** The heel, from the ankle joint's position and world rotation, not from `steps.ts`. */
function heelOf(world: WorldTransforms<J>, side: Side): Vec3 {
  const { position, rotation } = world[`${side}Ankle`];
  const offset = quatRotate(rotation, STICK_PLUS_SOLE.heel);
  return { x: position.x + offset.x, y: position.y + offset.y, z: position.z + offset.z };
}

const toeOf = (world: WorldTransforms<J>, side: Side): Vec3 => world[`${side}Toe`].position;

const lifted = (world: WorldTransforms<J>, side: Side): boolean =>
  Math.min(heelOf(world, side).y, toeOf(world, side).y) > 1e-6;

/** The direction the toes point in, seen from above, in degrees: 0 is +z, positive towards +x. */
function headingOf(world: WorldTransforms<J>, side: Side): number {
  const forward = quatRotate(world[`${side}Ankle`].rotation, { x: 0, y: 0, z: 1 });
  return (Math.atan2(forward.x, forward.z) * 180) / Math.PI;
}

/** A hand's point `P`: the middle of the wrist and the hand tip. */
function handOf(world: WorldTransforms<J>, side: Side): Vec3 {
  const a = world[`${side}Wrist`].position;
  const b = world[`${side}HandTip`].position;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

const palmOf = (world: WorldTransforms<J>, side: Side): Vec3 =>
  directionVectors(SKELETON, world)[`${side}Palm`];

/** A palm turned towards the body's middle. */
const inwards = (palm: Vec3, side: Side): boolean =>
  side === 'left' ? palm.x <= -0.7 : palm.x >= 0.7;

/** The horizontal, normalised direction of a local axis of a joint. */
function levelAxis(world: WorldTransforms<J>, joint: J, axis: Vec3): Vec3 {
  const { x, z } = quatRotate(world[joint].rotation, axis);
  const length = Math.hypot(x, z);
  return { x: x / length, y: 0, z: z / length };
}

/** How far `p` is from `from` along the horizontal direction `along`. */
const alongOf = (p: Vec3, from: Vec3, along: Vec3): number =>
  (p.x - from.x) * along.x + (p.z - from.z) * along.z;

const levelDistance = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

/** The distance from `p` to the segment from `a` to `b`, seen from above. */
function lineDistance(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - (a.x + u * dx), p.z - (a.z + u * dz));
}

/** Adds a line to `violations` when `value` is not within `[min, max]`; `NaN` fails. */
function within(violations: string[], label: string, value: number, min: number, max = Infinity) {
  if (!(value >= min && value <= max)) {
    violations.push(`${label}: ${value} not in [${min}, ${max}]`);
  }
}

/** The step length: the left ankle's z at the end of the first bow step. */
const stepLength = () => worldAt(9).leftAnkle.position.z;

/** The bow steps: their start, the foot that steps and the foot that stands. */
const BOWS: readonly { start: number; front: Side; back: Side }[] = [
  { start: 1, front: 'left', back: 'right' },
  { start: 9, front: 'right', back: 'left' },
  { start: 17, front: 'left', back: 'right' },
];

describe('the walk', () => {
  it('FIGURE-21.1 a: it has its name and phases and starts in the last pose of Wuji to Qi Shi', () => {
    expect(MOVEMENT.name).toBe("Part the Wild Horse's Mane");
    expect(MOVEMENT.duration).toBe(26);
    expect(PART_MANE_PHASES).toEqual({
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
    });
    const own = worldAt(0);
    const before = forwardKinematics(SKELETON, evaluate(WUJI_QISHI, SKELETON, 16));
    expect(STICK_PLUS_JOINTS.length).toBe(22);
    const violations: string[] = [];
    for (const joint of STICK_PLUS_JOINTS) {
      within(violations, joint, distance(own[joint].position, before[joint].position), 0, 1e-6);
    }
    for (const side of SIDES) {
      const off = distance(palmOf(own, side), palmOf(before, side));
      within(violations, `${side} palm`, off, 0, 1e-6);
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.1 b: it stands still in the first and the last second', () => {
    const violations: string[] = [];
    for (const [start, end, reference] of [
      [0, 1, 0],
      [25, 26, 25],
    ]) {
      const still = worldAt(reference);
      const samples = between(start, end);
      expect(samples.length).toBe(101);
      for (const { t, world } of samples) {
        for (const joint of STICK_PLUS_JOINTS) {
          const off = distance(world[joint].position, still[joint].position);
          within(violations, `${joint} at ${t}`, off, 0, 1e-9);
        }
      }
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-21.1 c: the feet are at their places and headings', () => {
    const s = stepLength();
    expect(s).toBeGreaterThanOrEqual(0.6);
    expect(s).toBeLessThanOrEqual(0.7);

    // How far a heel that turned 45 degrees puts its ankle out and on.
    const out = 0.049497;
    const back = 0.020503;
    type Place = readonly [x: number, z: number, heading: number];
    const leftStart: Place = [0.2, 0, 0];
    const rightStart: Place = [-0.2, 0, 0];
    const rightTurned: Place = [-0.2 - out, -back, -45];
    const leftBow1: Place = [0.05, s, 0];
    const leftTurned: Place = [0.05 + out, s - back, 45];
    const rightBow2: Place = [-0.2, 2 * s, 0];
    const rightTurnedAgain: Place = [-0.2 - out, 2 * s - back, -45];
    const leftBow3: Place = [0.05, 3 * s, 0];
    const table: readonly [t: number, left: Place, right: Place][] = [
      [0, leftStart, rightStart],
      [1, leftStart, rightStart],
      [2.5, leftStart, rightTurned],
      [9, leftBow1, rightTurned],
      [10.5, leftTurned, rightTurned],
      [17, leftTurned, rightBow2],
      [18.5, leftTurned, rightTurnedAgain],
      [25, leftBow3, rightTurnedAgain],
      [26, leftBow3, rightTurnedAgain],
    ];

    const violations: string[] = [];
    for (const [t, left, right] of table) {
      const world = worldAt(t);
      for (const [side, [x, z, heading]] of [
        ['left', left],
        ['right', right],
      ] as const) {
        const off = distance(world[`${side}Ankle`].position, { x, y: 0.07, z });
        within(violations, `${side} ankle at ${t}, off`, off, 0, 1e-4);
        const turned = Math.abs(headingOf(world, side) - heading);
        within(violations, `${side} heading at ${t}, off`, turned, 0, 0.01);
      }
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.1 d: one foot at a time steps: left, right, left', () => {
    const violations: string[] = [];
    for (const { start, front, back } of BOWS) {
      const samples = between(start, start + 8);
      expect(samples.length).toBe(801);
      for (const { t, world } of samples) {
        if (lifted(world, back)) {
          violations.push(`${back} lifted at ${t}`);
        }
      }
      const middle = worldAt(start + 3.75);
      expect(heelOf(middle, front).y, `${front} heel at ${start + 3.75}`).toBeGreaterThan(0.02);
      expect(toeOf(middle, front).y, `${front} toe at ${start + 3.75}`).toBeGreaterThan(0.02);
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-21.1 e: each step lands on its heel with the toe up', () => {
    const s = stepLength();
    BOWS.forEach(({ start, front }, i) => {
      const world = worldAt(start + 4.5);
      const heel = heelOf(world, front);
      const x = front === 'left' ? 0.05 : -0.2;
      const z = (i + 1) * s - 0.07;
      expect(Math.abs(heel.y), `${front} heel height at ${start + 4.5}`).toBeLessThanOrEqual(1e-6);
      expect(levelDistance(heel, { x, y: 0, z }), `${front} heel place`).toBeLessThanOrEqual(1e-4);
      expect(toeOf(world, front).y, `${front} toe`).toBeGreaterThanOrEqual(0.05);
    });
  });

  it('FIGURE-21.1 f: the body walks 1.5 to 2.5 m forward', () => {
    const walked = worldAt(26).pelvis.position.z - worldAt(0).pelvis.position.z;
    expect(walked).toBeGreaterThanOrEqual(1.5);
    expect(walked).toBeLessThanOrEqual(2.5);
  });
});

describe('holding the ball', () => {
  /** The three balls: `t + 3` of each bow step. */
  const BALLS = BOWS.map(({ start, front, back }) => ({
    t: start + 3,
    free: front,
    standing: back,
  }));

  it('FIGURE-21.2 a: the free foot rests on its ball beside the standing foot', () => {
    expect(BALLS.map((b) => b.t)).toEqual([4, 12, 20]);
    const violations: string[] = [];
    for (const { t, free, standing } of BALLS) {
      const world = worldAt(t);
      within(violations, `toe at ${t}`, Math.abs(toeOf(world, free).y), 0, 1e-6);
      within(violations, `heel at ${t}`, heelOf(world, free).y, 0.02);
      const a = world[`${free}Ankle`].position;
      const b = world[`${standing}Ankle`].position;
      within(violations, `ankle distance at ${t}`, levelDistance(a, b), 0, 0.3);
      within(violations, `ankle z difference at ${t}`, Math.abs(a.z - b.z), 0, 0.15);
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.2 b: the hand on the standing side is at chest height, palm down', () => {
    const violations: string[] = [];
    for (const { t, standing } of BALLS) {
      const world = worldAt(t);
      const height = handOf(world, standing).y - world.chest.position.y;
      within(violations, `${standing} hand over chest at ${t}`, height, -0.12, 0.1);
      within(violations, `${standing} palm y at ${t}`, palmOf(world, standing).y, -Infinity, -0.7);
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.2 c: the other hand is by the abdomen, palm up', () => {
    const violations: string[] = [];
    for (const { t, free } of BALLS) {
      const world = worldAt(t);
      const height = handOf(world, free).y - world.pelvis.position.y;
      within(violations, `${free} hand over pelvis at ${t}`, height, -0.05, 0.22);
      within(violations, `${free} palm y at ${t}`, palmOf(world, free).y, 0.7);
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.2 d: the hands are one above the other in front of the chest', () => {
    const violations: string[] = [];
    for (const { t, free, standing } of BALLS) {
      const world = worldAt(t);
      const upper = handOf(world, standing);
      const lower = handOf(world, free);
      within(violations, `height between the hands at ${t}`, upper.y - lower.y, 0.2);
      within(
        violations,
        `level distance of the hands at ${t}`,
        levelDistance(upper, lower),
        0,
        0.2,
      );
      const forward = levelAxis(world, 'chest', { x: 0, y: 0, z: 1 });
      const chest = world.chest.position;
      within(violations, `upper hand forward at ${t}`, alongOf(upper, chest, forward), 0.15);
      within(violations, `lower hand forward at ${t}`, alongOf(lower, chest, forward), 0.15);
    }
    expect(violations).toEqual([]);
  });
});

describe('the bow stance', () => {
  /** The three bow stances, at the end of each bow step. */
  const STANCES = BOWS.map(({ start, front, back }) => ({ t: start + 8, front, back }));

  it('FIGURE-21.3 a: the front knee is bent over its foot', () => {
    expect(STANCES.map((s) => s.t)).toEqual([9, 17, 25]);
    const violations: string[] = [];
    for (const { t, front } of STANCES) {
      const world = worldAt(t);
      const knee = world[`${front}Knee`].position;
      within(violations, `knee flexion at ${t}`, kneeFlexionDeg(world, front), 30);
      const off = lineDistance(knee, heelOf(world, front), toeOf(world, front));
      within(violations, `knee off the foot at ${t}`, off, 0, 0.08);
      const ahead = knee.z - world[`${front}Ankle`].position.z;
      within(violations, `knee ahead of the ankle at ${t}`, ahead, -0.05, 0.2);
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.3 b: the front foot points ahead, the back foot out, a shoulder apart', () => {
    const violations: string[] = [];
    for (const { t, front, back } of STANCES) {
      const world = worldAt(t);
      within(violations, `front heading at ${t}`, Math.abs(headingOf(world, front)), 0, 0.01);
      const turnedOut = headingOf(world, back) * (back === 'left' ? 1 : -1);
      within(violations, `back foot turned out at ${t}`, turnedOut, 44.99, 45.01);
      const sideways = Math.abs(world.leftAnkle.position.x - world.rightAnkle.position.x);
      within(violations, `ankle x distance at ${t}`, sideways, 0.15, 0.35);
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.3 c: both feet are flat on the ground by t + 7 and at the end', () => {
    const violations: string[] = [];
    for (const t of [8, 9, 16, 17, 24, 25]) {
      const world = worldAt(t);
      for (const side of SIDES) {
        within(violations, `${side} heel at ${t}`, Math.abs(heelOf(world, side).y), 0, 1e-6);
        within(violations, `${side} toe at ${t}`, Math.abs(toeOf(world, side).y), 0, 1e-6);
      }
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.3 d: the front hand is out in front of its shoulder, palm up or inwards', () => {
    const violations: string[] = [];
    for (const { t, front } of STANCES) {
      const world = worldAt(t);
      const hand = handOf(world, front);
      const shoulder = world[`${front}Shoulder`].position;
      const chest = world.chest.position;
      within(violations, `front hand height at ${t}`, hand.y, chest.y - 0.03, shoulder.y + 0.03);
      within(violations, `front hand ahead of shoulder at ${t}`, hand.z - shoulder.z, 0.25);
      const palm = palmOf(world, front);
      if (!(palm.y >= 0.7 || inwards(palm, front))) {
        violations.push(`front palm at ${t}: ${JSON.stringify(palm)}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.3 e: the other hand is beside its hip, palm down', () => {
    const violations: string[] = [];
    for (const { t, back } of STANCES) {
      const world = worldAt(t);
      const hand = handOf(world, back);
      const hip = world[`${back}Hip`].position;
      const pelvis = world.pelvis.position;
      const outward = levelAxis(world, 'pelvis', { x: back === 'left' ? 1 : -1, y: 0, z: 0 });
      const forward = levelAxis(world, 'pelvis', { x: 0, y: 0, z: 1 });
      within(violations, `hand from hip at ${t}`, levelDistance(hand, hip), 0, 0.3);
      within(violations, `hand outward of pelvis at ${t}`, alongOf(hand, pelvis, outward), 0.15);
      within(violations, `hand over hip at ${t}`, hand.y - hip.y, -0.15, 0.15);
      within(violations, `hand forward of hip at ${t}`, alongOf(hand, hip, forward), -0.1, 0.25);
      within(violations, `back palm y at ${t}`, palmOf(world, back).y, -Infinity, -0.7);
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.3 f: the weight is mostly forward and the face looks ahead', () => {
    const violations: string[] = [];
    for (const { t, front, back } of STANCES) {
      const world = worldAt(t);
      const from = world[`${back}Ankle`].position.z;
      const to = world[`${front}Ankle`].position.z;
      const weight = (world.pelvis.position.z - from) / (to - from);
      within(violations, `weight at ${t}`, weight, 0.5, 0.75);
      const { face } = directionVectors(SKELETON, world);
      const turned = Math.abs((Math.atan2(face.x, face.z) * 180) / Math.PI);
      within(violations, `face turned at ${t}`, turned, 0, 30);
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.3 g: the arms of the right step mirror those of the left ones', () => {
    const [first, second, third] = [9, 17, 25].map((t) => poseAt(t).rotations);
    const violations: string[] = [];
    let compared = 0;
    for (const part of ['Shoulder', 'Elbow', 'Wrist'] as const) {
      for (const side of SIDES) {
        const joint: J = `${side}${part}`;
        const mirrored: J = `${side === 'left' ? 'right' : 'left'}${part}`;
        for (const axis of AXES) {
          const sign = axis === 'x' ? 1 : -1;
          const at9 = first[joint]?.[axis] ?? 0;
          const at25 = third[joint]?.[axis] ?? 0;
          const at17 = second[joint]?.[axis] ?? 0;
          const other = first[mirrored]?.[axis] ?? 0;
          within(violations, `${joint}.${axis} at 25`, Math.abs(at25 - at9), 0, 1e-6);
          within(violations, `${joint}.${axis} at 17`, Math.abs(at17 - sign * other), 0, 1e-6);
          compared += 1;
        }
      }
    }
    expect(compared).toBe(18);
    expect(violations).toEqual([]);
  });
});

interface Keyed {
  readonly time: number;
  readonly rotations?: Partial<Record<string, Partial<Record<'x' | 'y' | 'z', number>>>>;
  readonly root?: Partial<Record<'x' | 'y' | 'z', number>>;
}

/** Every channel (root x, y, z and each joint's Euler angles) with the keys that name it. */
function channelsOf(keyframes: readonly Keyed[]) {
  const channels = new Map<string, { joint: string; axis: 'x' | 'y' | 'z'; keys: ChannelKey[] }>();
  const add = (joint: string, axis: 'x' | 'y' | 'z', time: number, value: number | undefined) => {
    if (value === undefined) {
      return;
    }
    const name = `${joint}.${axis}`;
    const channel = channels.get(name) ?? { joint, axis, keys: [] };
    channel.keys.push({ time, value });
    channels.set(name, channel);
  };
  for (const { time, root, rotations } of keyframes) {
    for (const axis of AXES) {
      add('root', axis, time, root?.[axis]);
      for (const [joint, angles] of Object.entries(rotations ?? {})) {
        add(joint, axis, time, angles?.[axis]);
      }
    }
  }
  return channels;
}

describe("the figure's guarantees", () => {
  it('FIGURE-21.4 a: a foot on the ground does not slide', () => {
    expect(tenMs().length).toBe(2601);
    const violations: string[] = [];
    let spans = 0;
    for (const foot of MOVEMENT.steps ?? []) {
      const side: Side = foot.chain.end === 'leftAnkle' ? 'left' : 'right';
      for (const span of resolveSteps(foot, MOVEMENT.duration)) {
        if (span.contact === 'air') {
          continue;
        }
        spans += 1;
        const start = worldAt(span.start);
        const points = [
          { name: 'heel', on: span.contact !== 'ball', of: heelOf },
          { name: 'toe', on: span.contact !== 'heel', of: toeOf },
        ].filter((p) => p.on);
        for (const { name, of } of points) {
          const place = of(start, side);
          let worst = 0;
          for (const { world } of between(span.start, span.end)) {
            worst = Math.max(worst, distance(of(world, side), place));
          }
          within(violations, `${side} ${name} ${span.start}-${span.end}`, worst, 0, 0.001);
        }
      }
    }
    expect(spans).toBeGreaterThan(10);
    expect(violations).toEqual([]);
  });

  it('FIGURE-21.4 b: bones keep their length, angles their limits and nothing goes underground', () => {
    expect(tenMs().length).toBe(2601);
    // The worst value of each bound, per joint, so that a failure names it once.
    const violations = new Map<string, string>();
    let bones = 0;
    for (const { t, pose, world } of tenMs()) {
      for (const joint of SKELETON.joints) {
        if (joint.parent !== null) {
          const length = distance(world[joint.parent].position, world[joint.name].position);
          const rest = Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z);
          if (!(Math.abs(length - rest) <= 1e-6)) {
            violations.set(`bone ${joint.name}`, `${length} m instead of ${rest} at ${t}`);
          }
          bones += 1;
        }
        if (!(world[joint.name].position.y >= -1e-6)) {
          violations.set(`ground ${joint.name}`, `y ${world[joint.name].position.y} at ${t}`);
        }
        for (const axis of AXES) {
          const angle = pose.rotations[joint.name]?.[axis] ?? 0;
          const { min, max } = joint.limits[axis];
          if (!(angle >= min - 1e-9 && angle <= max + 1e-9)) {
            violations.set(`limit ${joint.name}.${axis}`, `${angle} at ${t}`);
          }
        }
      }
      for (const side of SIDES) {
        const { y } = heelOf(world, side);
        if (!(y >= -1e-6)) {
          violations.set(`ground ${side}Heel`, `y ${y} at ${t}`);
        }
      }
    }
    expect(bones).toBe(21 * 2601);
    expect([...violations]).toEqual([]);
  });

  it('FIGURE-21.4 c: the keyed channels stay within the limits and their keys without clamping', () => {
    const channels = channelsOf(MOVEMENT.keyframes);
    expect(channels.size).toBeGreaterThanOrEqual(20);
    const violations: string[] = [];
    for (const [name, { joint, axis, keys }] of channels) {
      const limit = SKELETON.joints.find((j) => j.name === joint)?.limits[axis];
      if (joint !== 'root' && limit === undefined) {
        violations.push(`${name}: no such joint`);
      }
      for (let i = 0; i + 1 < keys.length; i += 1) {
        const k0 = keys[i];
        const k1 = keys[i + 1];
        const n = Math.round((k1.time - k0.time) / 0.001);
        const lo = Math.max(Math.min(k0.value, k1.value), limit?.min ?? -Infinity) - 1e-9;
        const hi = Math.min(Math.max(k0.value, k1.value), limit?.max ?? Infinity) + 1e-9;
        for (let j = 0; j <= n; j += 1) {
          const t = j === n ? k1.time : k0.time + j * 0.001;
          const value = interpolateChannel(keys, t);
          if (!(value >= lo && value <= hi)) {
            violations.push(`${name} at ${t}: ${value} not in [${lo}, ${hi}]`);
            break;
          }
        }
      }
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-21.4 d: while a foot is lifted the weight is on the other one', () => {
    const violations: string[] = [];
    const checked = { left: 0, right: 0 };
    for (const { t, world } of tenMs()) {
      for (const side of SIDES) {
        if (!lifted(world, side)) {
          continue;
        }
        checked[side] += 1;
        const standing = side === 'left' ? 'right' : 'left';
        const heel = heelOf(world, standing);
        const toe = toeOf(world, standing);
        within(violations, `${standing} heel at ${t}`, Math.abs(heel.y), 0, 1e-6);
        within(violations, `${standing} toe at ${t}`, Math.abs(toe.y), 0, 1e-6);
        const off = lineDistance(world.pelvis.position, heel, toe);
        within(violations, `pelvis off the ${standing} foot at ${t}`, off, 0, 0.1);
      }
    }
    expect(checked.left).toBeGreaterThan(100);
    expect(checked.right).toBeGreaterThan(50);
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-21.4 e: the knees never straighten', () => {
    expect(tenMs().length).toBe(2601);
    const violations: string[] = [];
    for (const { t, world } of tenMs()) {
      for (const side of SIDES) {
        within(violations, `${side} knee at ${t}`, kneeFlexionDeg(world, side), 5);
      }
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-21.4 f: position and velocity are continuous at every key of the body and the feet', () => {
    const moments = [
      ...new Set([
        ...MOVEMENT.keyframes.map((k) => k.time),
        ...(MOVEMENT.steps ?? []).flatMap((s) => s.keys.map((k) => k.time)),
      ]),
    ].filter((t) => t > 0 && t < MOVEMENT.duration);
    expect(moments.length).toBeGreaterThan(20);

    const peak = peakJointSpeed(tenMs());
    expect(peak).toBeGreaterThan(0.1);
    expect(peak).toBeLessThanOrEqual(2);

    const delta = 1e-6;
    const points = (t: number): [string, Vec3][] => {
      const world = worldAt(t);
      return [
        ...STICK_PLUS_JOINTS.map((j): [string, Vec3] => [j, world[j].position]),
        ...SIDES.map((s): [string, Vec3] => [`${s}Heel`, heelOf(world, s)]),
      ];
    };
    const velocity = (later: Vec3, earlier: Vec3): Vec3 => ({
      x: (later.x - earlier.x) / delta,
      y: (later.y - earlier.y) / delta,
      z: (later.z - earlier.z) / delta,
    });
    const violations: string[] = [];
    for (const k of moments) {
      const [before2, before, after, after2] = [-2, -1, 1, 2].map((n) => points(k + n * delta));
      for (const [i, [name]] of before.entries()) {
        const moved = distance(after[i][1], before[i][1]);
        const change = distance(
          velocity(after2[i][1], after[i][1]),
          velocity(before[i][1], before2[i][1]),
        );
        if (!(moved < 1e-5)) {
          violations.push(`${name} at ${k}: moves ${moved} m`);
        }
        if (!(change < 0.01 * peak)) {
          violations.push(`${name} at ${k}: velocity changes by ${change} m/s, peak ${peak}`);
        }
      }
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-21.4 g: no joint moves more than 2 mm in 1 ms', () => {
    const samples = oneMs();
    expect(samples.length).toBe(26001);
    let largest = 0;
    let largestAt = '';
    for (let i = 1; i < samples.length; i += 1) {
      for (const joint of STICK_PLUS_JOINTS) {
        const moved = distance(
          samples[i].world[joint].position,
          samples[i - 1].world[joint].position,
        );
        if (!(moved <= largest)) {
          largest = moved;
          largestAt = `${joint} at ${samples[i].t}`;
        }
      }
    }
    expect(largest, largestAt).toBeLessThanOrEqual(0.002);
  }, 60_000);

  it('FIGURE-21.4 h: the trunk stays upright', () => {
    expect(tenMs().length).toBe(2601);
    const violations: string[] = [];
    for (const { t, world } of tenMs()) {
      const { pelvis, neck } = world;
      const level = levelDistance(neck.position, pelvis.position);
      const lean = (Math.atan2(level, neck.position.y - pelvis.position.y) * 180) / Math.PI;
      within(violations, `lean at ${t}`, lean, 0, 10);
    }
    expect(violations.slice(0, 5)).toEqual([]);
  });
});

describe('the palms', () => {
  const seat = (world: WorldTransforms<J>, side: Side): number =>
    seatOf(palmOf(world, side), world[`${side}Elbow`].position, world[`${side}Wrist`].position);

  const both = (part: Parameters<typeof weightsOf>[0]) => ({
    hands: { left: weightsOf(part), right: weightsOf(part) },
  });

  it('FIGURE-21.5 a: both palms are relaxed while the hands hold the ball', () => {
    for (const t of [4, 12, 20]) {
      expect(maxHandDifference(poseAt(t), both({ relaxed: 1 })), `at ${t}`).toBeLessThanOrEqual(
        1e-9,
      );
    }
  });

  it('FIGURE-21.5 b: in each bow stance the palm beside the hip is settled and seated', () => {
    // The hand beside the hip is that of the back foot.
    expect(BOWS.map(({ back }) => back)).toEqual(['right', 'left', 'right']);
    for (const { start, front, back } of BOWS) {
      const t = start + 8;
      const hands = handsOf(poseAt(t));
      expect(Math.abs(hands[back].settled - 1), `${back} at ${t}`).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(hands[front].relaxed - 1), `${front} at ${t}`).toBeLessThanOrEqual(1e-9);
      expect(seat(worldAt(t), back), `${back} at ${t}`).toBeGreaterThanOrEqual(0.7);
    }
  });

  it('FIGURE-21.5 c: both palms start settled, as Commencing form leaves them', () => {
    const last = evaluate(WUJI_QISHI, SKELETON, 16);
    for (const t of [0, 1]) {
      expect(maxHandDifference(poseAt(t), both({ settled: 1 })), `at ${t}`).toBeLessThanOrEqual(
        1e-9,
      );
      expect(maxHandDifference(poseAt(t), last), `against Commencing form at ${t}`).toBe(0);
    }
  });

  it('FIGURE-21.5 d: the palm beside the hip settles in the last 2 s of a bow step', () => {
    for (const { start, back } of BOWS) {
      for (const [after, settled] of [
        [6, 0],
        [7, 0.5],
        [8, 1],
      ]) {
        const t = start + after;
        const weight = handsOf(poseAt(t))[back].settled;
        expect(Math.abs(weight - settled), `${back} at ${t}: ${weight}`).toBeLessThanOrEqual(1e-9);
      }
    }
  });

  it('FIGURE-21.5 e: in every ms the weights are a mixture, and no palm or wrist jumps', () => {
    const samples = oneMs();
    expect(samples.length).toBe(26001);
    let outside = 0;
    let sumOff = 0;
    let weight = 0;
    let angle = 0;
    let before = samples[0].pose;
    for (const { pose } of samples) {
      weight = Math.max(weight, maxHandDifference(before, pose));
      for (const side of SIDES) {
        let sum = 0;
        for (const shape of HAND_SHAPES) {
          const value = handsOf(pose)[side][shape];
          sum += value;
          outside = Math.max(outside, -value, value - 1);
        }
        sumOff = Math.max(sumOff, Math.abs(sum - 1));
        for (const axis of AXES) {
          const turned =
            (pose.rotations[`${side}Wrist`]?.[axis] ?? Number.NaN) -
            (before.rotations[`${side}Wrist`]?.[axis] ?? Number.NaN);
          angle = Math.max(angle, Math.abs(turned));
        }
      }
      before = pose;
    }
    expect(outside).toBeLessThanOrEqual(1e-12);
    expect(sumOff).toBeLessThanOrEqual(1e-12);
    expect(weight).toBeLessThanOrEqual(0.001);
    expect(angle).toBeLessThanOrEqual(0.045);
  }, 60_000);

  it('FIGURE-21.5 f: no hand changes shape in less than 1 s', () => {
    for (const side of SIDES) {
      const keys = MOVEMENT.keyframes.flatMap(({ time, hands }) => {
        const shape = hands?.[side];
        return shape === undefined ? [] : [{ time, shape }];
      });
      const changes = keys
        .slice(1)
        .flatMap((key, i) => (key.shape === keys[i].shape ? [] : [key.time - keys[i].time]));
      expect(changes.length, side).toBeGreaterThan(0);
      expect(Math.min(...changes), side).toBeGreaterThanOrEqual(1 - 1e-9);
    }
  });
});
