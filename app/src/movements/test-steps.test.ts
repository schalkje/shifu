// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { footAt } from '../animation/steps';
import type { FootSteps } from '../animation/types';
import { quatRotate } from '../math/quat';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import {
  STICK_PLUS_JOINTS,
  type StickPlusJointName,
  type Vec3,
  type WorldTransforms,
} from '../skeleton/types';
import {
  deepFreeze,
  distance,
  type MovementSample,
  peakJointSpeed,
  sampleMovement,
  sampleTimes,
} from '../testing/helpers';
import { TEST_STEPS } from './test-steps';

type J = StickPlusJointName;
type Side = 'left' | 'right';

const SKELETON = STICK_PLUS_SKELETON;
const MOVEMENT = deepFreeze(TEST_STEPS);
const SIDES: readonly Side[] = ['left', 'right'];

const poseAt = (t: number) => evaluate(MOVEMENT, SKELETON, t);
const worldAt = (t: number) => forwardKinematics(SKELETON, poseAt(t));

/** The heel, from the ankle joint's position and world rotation, not from `steps.ts`. */
function heelOf(world: WorldTransforms<J>, side: Side): Vec3 {
  const { position, rotation } = world[`${side}Ankle`];
  const offset = quatRotate(rotation, STICK_PLUS_SOLE.heel);
  return { x: position.x + offset.x, y: position.y + offset.y, z: position.z + offset.z };
}

function pointsOf(world: WorldTransforms<J>, side: Side) {
  return {
    ankle: world[`${side}Ankle`].position,
    heel: heelOf(world, side),
    toe: world[`${side}Toe`].position,
  };
}

type Point = keyof ReturnType<typeof pointsOf>;

/** The direction the toes point in, seen from above, in degrees: 0 is +z, positive towards +x. */
function headingOf(world: WorldTransforms<J>, side: Side): number {
  const forward = quatRotate(world[`${side}Ankle`].rotation, { x: 0, y: 0, z: 1 });
  return (Math.atan2(forward.x, forward.z) * 180) / Math.PI;
}

let samples: MovementSample<J>[] | undefined;

/** The movement every 10 ms, sampled on first use and shared. */
function tenMs(): MovementSample<J>[] {
  samples ??= sampleMovement(MOVEMENT, SKELETON, 0.01);
  return samples;
}

/** The 10 ms samples from `start` to `end`, both included. */
function between(start: number, end: number): MovementSample<J>[] {
  return tenMs().filter((s) => s.t >= start - 1e-9 && s.t <= end + 1e-9);
}

/** One stretch in which some points of one foot stay where they are. */
interface Stretch {
  readonly side: Side;
  readonly start: number;
  readonly end: number;
  readonly at: Partial<Record<Point, readonly [number, number, number]>>;
}

/** Checks every 10 ms sample of the stretches: each point within 1 mm of its place. */
function expectStill(stretches: readonly Stretch[]): void {
  expect(tenMs().length).toBe(2001);
  const violations: string[] = [];
  for (const { side, start, end, at } of stretches) {
    const within = between(start, end);
    expect(within.length, `samples ${start} to ${end}`).toBe(Math.round((end - start) / 0.01) + 1);
    for (const [name, [x, y, z]] of Object.entries(at) as [Point, [number, number, number]][]) {
      let worst = 0;
      let worstAt = start;
      for (const sample of within) {
        const off = distance(pointsOf(sample.world, side)[name], { x, y, z });
        if (!(off <= worst)) {
          worst = off;
          worstAt = sample.t;
        }
      }
      if (!(worst <= 0.001)) {
        violations.push(`${side} ${name} ${start}-${end}: ${worst} m off at ${worstAt}`);
      }
    }
  }
  expect(violations).toEqual([]);
}

describe('the point on the ground stays still', () => {
  it('FIGURE-18.1: the left foot standing flat keeps its ankle, heel and toe in place', () => {
    const together = {
      ankle: [0.05, 0.07, 0],
      heel: [0.05, 0, -0.07],
      toe: [0.05, 0, 0.23],
    } as const;
    const apart = { ankle: [0.25, 0.07, 0], heel: [0.25, 0, -0.07], toe: [0.25, 0, 0.23] } as const;
    const forward = {
      ankle: [0.25, 0.07, 0.45],
      heel: [0.25, 0, 0.38],
      toe: [0.25, 0, 0.68],
    } as const;
    const turned = {
      ankle: [0.285, 0.07, 0.440622],
      heel: [0.25, 0, 0.38],
      toe: [0.4, 0, 0.639808],
    } as const;
    expectStill([
      { side: 'left', start: 0, end: 2, at: together },
      { side: 'left', start: 4, end: 7, at: apart },
      { side: 'left', start: 10, end: 12, at: forward },
      { side: 'left', start: 13.6, end: 20, at: turned },
    ]);
  });

  it('FIGURE-18.1: the right foot standing flat keeps its ankle, heel and toe in place', () => {
    expectStill([
      {
        side: 'right',
        start: 0,
        end: 5,
        at: { ankle: [-0.05, 0.07, 0], heel: [-0.05, 0, -0.07], toe: [-0.05, 0, 0.23] },
      },
      {
        side: 'right',
        start: 6,
        end: 14,
        at: {
          ankle: [0.009528, 0.07, 0.007837],
          heel: [0.027645, 0, -0.059778],
          toe: [-0.05, 0, 0.23],
        },
      },
      {
        side: 'right',
        start: 18,
        end: 20,
        at: { ankle: [-0.05, 0.07, 0.8], heel: [-0.05, 0, 0.73], toe: [-0.05, 0, 1.03] },
      },
    ]);
  });

  it('FIGURE-18.1: a foot on its heel keeps the heel in place', () => {
    const heel = [0.25, 0, 0.38] as const;
    expectStill([
      { side: 'left', start: 9, end: 10, at: { heel } },
      { side: 'left', start: 12, end: 13.6, at: { heel } },
      { side: 'right', start: 17, end: 18, at: { heel: [-0.05, 0, 0.73] } },
    ]);
  });

  it('FIGURE-18.1: a foot on its ball keeps the toe in place', () => {
    const toe = [-0.05, 0, 0.23] as const;
    expectStill([
      { side: 'right', start: 5, end: 6, at: { toe } },
      { side: 'right', start: 14, end: 15, at: { toe } },
    ]);
  });

  it('FIGURE-18.1: on its heel or its ball the foot really rolls', () => {
    // 0.3 sin(pitch): the sole is 0.3 m long. Pitches 20, 15, 15 and, on the ball, -35.
    const cases: [number, Side, 'heel' | 'toe', number][] = [
      [9, 'left', 'toe', 0.102606],
      [13, 'left', 'toe', 0.077646],
      [17, 'right', 'toe', 0.077646],
      [15, 'right', 'heel', 0.172073],
    ];
    for (const [t, side, point, y] of cases) {
      const actual = pointsOf(worldAt(t), side)[point].y;
      expect(Math.abs(actual - y), `${side} ${point} at ${t}: ${actual}`).toBeLessThanOrEqual(1e-6);
    }
  });
});

describe('a step reaches its place', () => {
  const expectAt = (actual: Vec3, expected: readonly [number, number, number], label: string) => {
    const [x, y, z] = expected;
    expect(distance(actual, { x, y, z }), `${label}: ${JSON.stringify(actual)}`).toBeLessThan(1e-6);
  };

  it('FIGURE-18.2: the left foot steps sideways to its place', () => {
    const world = worldAt(4);
    const { ankle, heel, toe } = pointsOf(world, 'left');
    expectAt(ankle, [0.25, 0.07, 0], 'ankle');
    expect(Math.abs(headingOf(world, 'left'))).toBeLessThanOrEqual(1e-4);
    expect(toe.z).toBeGreaterThan(ankle.z);
    expect(Math.abs(heel.y)).toBeLessThanOrEqual(1e-6);
    expect(Math.abs(toe.y)).toBeLessThanOrEqual(1e-6);
  });

  it('FIGURE-18.2: the left foot steps forward, lands on its heel and rolls flat', () => {
    const landed = pointsOf(worldAt(9), 'left');
    expectAt(landed.ankle, [0.25, 0.08972, 0.421837], 'ankle at 9');
    expectAt(landed.heel, [0.25, 0, 0.38], 'heel at 9');
    const flat = worldAt(10);
    expectAt(flat.leftAnkle.position, [0.25, 0.07, 0.45], 'ankle at 10');
    expect(Math.abs(headingOf(flat, 'left'))).toBeLessThanOrEqual(1e-4);
  });

  it('FIGURE-18.2: the right foot steps forward, lands on its heel and rolls flat', () => {
    expectAt(worldAt(17).rightAnkle.position, [-0.05, 0.085732, 0.779497], 'ankle at 17');
    const flat = worldAt(18);
    expectAt(flat.rightAnkle.position, [-0.05, 0.07, 0.8], 'ankle at 18');
    expect(Math.abs(headingOf(flat, 'right'))).toBeLessThanOrEqual(1e-4);
  });
});

describe('no jump where the contact changes', () => {
  it('FIGURE-18.3: position and velocity are continuous where a contact changes', () => {
    const moments = [...new Set((MOVEMENT.steps ?? []).flatMap((s) => s.keys.map((k) => k.time)))]
      .filter((t) => t > 0 && t < MOVEMENT.duration)
      .sort((a, b) => a - b);
    expect(moments).toEqual([2, 4, 5, 6, 7, 9, 10, 12, 13, 13.6, 14, 15, 17, 18]);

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
          violations.push(`${name} at ${k}: velocity changes by ${change} m/s`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('FIGURE-18.3: no joint moves more than 2 mm in 1 ms', () => {
    const times = sampleTimes(MOVEMENT.duration, 0.001);
    expect(times.length).toBe(20001);
    let previous = worldAt(times[0]);
    let largest = 0;
    let largestAt = '';
    for (const t of times.slice(1)) {
      const world = worldAt(t);
      for (const joint of STICK_PLUS_JOINTS) {
        const moved = distance(world[joint].position, previous[joint].position);
        if (!(moved <= largest)) {
          largest = moved;
          largestAt = `${joint} at ${t}`;
        }
      }
      previous = world;
    }
    expect(largest, largestAt).toBeLessThanOrEqual(0.002);
  }, 60_000);
});

describe("a step keeps the figure's guarantees", () => {
  it('FIGURE-18.4: bones keep their length, angles their limits and nothing goes underground', () => {
    expect(tenMs().length).toBe(2001);
    // The worst value of each bound, per joint, so that a failure names it once.
    const violations = new Map<string, string>();
    for (const { t, pose, world } of tenMs()) {
      for (const joint of SKELETON.joints) {
        if (joint.parent !== null) {
          const length = distance(world[joint.parent].position, world[joint.name].position);
          const rest = Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z);
          if (!(Math.abs(length - rest) <= 1e-6)) {
            violations.set(`bone ${joint.name}`, `${length} m instead of ${rest} at ${t}`);
          }
        }
        if (!(world[joint.name].position.y >= -1e-6)) {
          violations.set(`ground ${joint.name}`, `y ${world[joint.name].position.y} at ${t}`);
        }
        for (const axis of ['x', 'y', 'z'] as const) {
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
    expect([...violations]).toEqual([]);
  });

  it('FIGURE-18.4: in the middle of each step the foot is off the ground', () => {
    const cases: [number, Side][] = [
      [3, 'left'],
      [8, 'left'],
      [16, 'right'],
    ];
    for (const [t, side] of cases) {
      const { heel, toe } = pointsOf(worldAt(t), side);
      expect(Math.min(heel.y, toe.y), `${side} at ${t}`).toBeGreaterThan(0.03);
    }
  });
});

/** The distance from `p` to the segment from `a` to `b`, seen from above. */
function groundDistance(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - (a.x + u * dx), p.z - (a.z + u * dz));
}

describe('the weight is on the standing foot', () => {
  it('FIGURE-18.5: during each step the pelvis is over the foot that stands', () => {
    const steps: [number, number, Side][] = [
      [2, 4, 'right'],
      [7, 9, 'right'],
      [15, 17, 'left'],
    ];
    const violations: string[] = [];
    for (const [start, end, side] of steps) {
      const standing = MOVEMENT.steps?.find((s) => s.chain.end === `${side}Ankle`) as FootSteps<J>;
      const within = between(start, end);
      expect(within.length, `samples ${start} to ${end}`).toBe(201);
      for (const { t, world } of within) {
        const heel = heelOf(world, side);
        const toe = world[`${side}Toe`].position;
        const off = groundDistance(world.pelvis.position, heel, toe);
        if (!(off <= 0.1)) {
          violations.push(`pelvis ${off} m from the ${side} foot at ${t}`);
        }
        if (!(Math.abs(heel.y) <= 1e-6 && Math.abs(toe.y) <= 1e-6)) {
          violations.push(`${side} foot off the ground at ${t}: heel ${heel.y}, toe ${toe.y}`);
        }
        if (footAt(standing, MOVEMENT.duration, t).contact === 'air') {
          violations.push(`${side} foot in the air at ${t}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
