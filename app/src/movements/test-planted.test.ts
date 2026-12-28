// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { interpolateChannel } from '../animation/interpolate';
import type { ChannelKey } from '../animation/types';
import { quatRotate } from '../math/quat';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import { STICK_PLUS_JOINTS, type StickPlusJointName, type Vec3 } from '../skeleton/types';
import {
  distance,
  kneeFlexionDeg,
  peakJointSpeed,
  restPositions,
  sampleMovement,
  sampleTimes,
} from '../testing/helpers';
import { TEST_PLANTED, TEST_PLANTED_PHASES } from './test-planted';

type J = StickPlusJointName;

const SKELETON = STICK_PLUS_SKELETON;
const REST = restPositions(SKELETON);
const PHASES = TEST_PLANTED_PHASES;
const D = TEST_PLANTED.duration;
const KEYFRAME_TIMES = TEST_PLANTED.keyframes.map((k) => k.time);

const SAMPLES = sampleMovement(TEST_PLANTED, SKELETON, 0.01, KEYFRAME_TIMES);
const FINE = sampleMovement(TEST_PLANTED, SKELETON, 0.001);

const poseAt = (t: number) => evaluate(TEST_PLANTED, SKELETON, t);
const worldAt = (t: number) => forwardKinematics(SKELETON, poseAt(t));
const posAt = (t: number, joint: J): Vec3 => worldAt(t)[joint].position;
const SIDES = ['left', 'right'] as const;
const PLANTED: J[] = ['leftAnkle', 'rightAnkle', 'leftToe', 'rightToe'];

type Keyed = {
  readonly time: number;
  readonly rotations?: Record<string, Partial<Record<'x' | 'y' | 'z', number>>>;
  readonly root?: Partial<Record<'x' | 'y' | 'z', number>>;
};

/** Every channel (root x, y, z and each joint's Euler angles) with the keys that name it. */
function channelsOf(keyframes: readonly Keyed[]): { name: string; keys: ChannelKey[] }[] {
  const out: { name: string; keys: ChannelKey[] }[] = [];
  const add = (name: string, pick: (k: Keyed) => number | undefined) => {
    const keys: ChannelKey[] = [];
    for (const k of keyframes) {
      const value = pick(k);
      if (value !== undefined) {
        keys.push({ time: k.time, value });
      }
    }
    if (keys.length > 0) {
      out.push({ name, keys });
    }
  };
  for (const axis of ['x', 'y', 'z'] as const) {
    add(`root.${axis}`, (k) => k.root?.[axis]);
  }
  const joints = new Set<string>();
  for (const k of keyframes) {
    for (const j of Object.keys(k.rotations ?? {})) {
      joints.add(j);
    }
  }
  for (const joint of joints) {
    for (const axis of ['x', 'y', 'z'] as const) {
      add(`${joint}.${axis}`, (k) => k.rotations?.[joint]?.[axis]);
    }
  }
  return out;
}

/** Checks the range bound and the equal-keys rule at every 1 ms of every segment. */
function boundViolations(keyframes: readonly Keyed[]): {
  channels: number;
  segments: number;
  violations: string[];
} {
  const violations: string[] = [];
  let segments = 0;
  const all = channelsOf(keyframes);
  for (const { name, keys } of all) {
    for (let i = 0; i + 1 < keys.length; i += 1) {
      const k0 = keys[i];
      const k1 = keys[i + 1];
      segments += 1;
      const n = Math.round((k1.time - k0.time) / 0.001);
      const lo = Math.min(k0.value, k1.value) - 1e-9;
      const hi = Math.max(k0.value, k1.value) + 1e-9;
      for (let j = 0; j <= n; j += 1) {
        const t = j === n ? k1.time : k0.time + j * 0.001;
        const f = interpolateChannel(keys, t);
        const equalBroken = k0.value === k1.value && Math.abs(f - k0.value) > 1e-9;
        if (!(f >= lo && f <= hi) || equalBroken) {
          violations.push(`${name} ${k0.time}-${k1.time} at ${t}: ${f}`);
        }
      }
    }
  }
  return { channels: all.length, segments, violations };
}

describe('Test planted: the data', () => {
  it('FIGURE-8.1: the phase times are ordered, on the 0.01 s grid, and end with the movement', () => {
    expect(PHASES.start).toBe(0);
    expect(PHASES.peak).toBeGreaterThan(PHASES.start);
    expect(PHASES.lowered).toBeGreaterThan(PHASES.peak);
    expect(PHASES.end).toBeGreaterThan(PHASES.lowered);
    expect(PHASES.end).toBe(D);
    expect(TEST_PLANTED.name).toBe('Test planted');
    for (const t of [D, PHASES.peak, PHASES.lowered, PHASES.end]) {
      expect(Math.abs(t * 100 - Math.round(t * 100))).toBeLessThanOrEqual(1e-9);
    }
    expect(D).toBeGreaterThanOrEqual(10);
    expect(D).toBeLessThanOrEqual(14);
    expect(KEYFRAME_TIMES[0]).toBe(0);
    expect(KEYFRAME_TIMES[KEYFRAME_TIMES.length - 1]).toBe(D);
    expect(D - KEYFRAME_TIMES[KEYFRAME_TIMES.length - 2]).toBeGreaterThanOrEqual(1);
  });

  it('FIGURE-7.1: both legs are planted at the rest ankle, flat, with the pole in front', () => {
    const constraints = TEST_PLANTED.constraints ?? [];
    expect(constraints.length).toBe(2);
    const ends = constraints.map((c) => c.chain.end).sort();
    expect(ends).toEqual(['leftAnkle', 'rightAnkle']);
    for (const c of constraints) {
      expect(c.type).toBe('plant');
      expect(c.target).toBe('rest');
      expect(c.pole).toEqual({ x: 0, y: 0, z: 1 });
      expect(c.orientation).toBeUndefined();
    }
  });
});

describe('Test planted: lengths and limits', () => {
  it('FIGURE-4.1: every bone keeps its rest length in all 1201 samples', () => {
    expect(SAMPLES.length).toBe(sampleTimes(D, 0.01, KEYFRAME_TIMES).length);
    expect(SAMPLES.length).toBe(1201);
    let bones = 0;
    for (const sample of SAMPLES) {
      for (const joint of SKELETON.joints) {
        if (joint.parent === null) {
          continue;
        }
        const length = distance(
          sample.world[joint.parent].position,
          sample.world[joint.name].position,
        );
        const rest = Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z);
        expect(Math.abs(length - rest), `${joint.name} at ${sample.t}`).toBeLessThanOrEqual(1e-6);
        bones += 1;
      }
    }
    expect(bones).toBe(21 * 1201);
  });

  it('FIGURE-5.3: the solved hip, knee and ankle angles of both legs are within the limits', () => {
    expect(SAMPLES.length).toBe(1201);
    let checked = 0;
    for (const sample of SAMPLES) {
      for (const side of SIDES) {
        for (const part of ['Hip', 'Knee', 'Ankle'] as const) {
          const name = `${side}${part}` as J;
          const limits = SKELETON.joints.find((j) => j.name === name)?.limits;
          for (const axis of ['x', 'y', 'z'] as const) {
            const angle = sample.pose.rotations[name]?.[axis] ?? NaN;
            expect(angle, `${name}.${axis} at ${sample.t}`).toBeGreaterThanOrEqual(
              (limits?.[axis].min ?? NaN) - 1e-9,
            );
            expect(angle, `${name}.${axis} at ${sample.t}`).toBeLessThanOrEqual(
              (limits?.[axis].max ?? NaN) + 1e-9,
            );
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBe(6 * 3 * 1201);
  });

  it('FIGURE-5.3: both knees bend at least 5 degrees in every sample and never beyond the limit', () => {
    const knee = SKELETON.joints.find((j) => j.name === 'leftKnee');
    const flexionLimit = knee?.limits[knee.hinge?.axis ?? 'x'].max as number;
    expect(SAMPLES.length).toBe(1201);
    for (const sample of SAMPLES) {
      for (const side of SIDES) {
        const flexion = kneeFlexionDeg(sample.world, side);
        expect(flexion, `${side} at ${sample.t}`).toBeGreaterThanOrEqual(5);
        expect(flexion, `${side} at ${sample.t}`).toBeLessThanOrEqual(flexionLimit);
      }
    }
  });

  it('FIGURE-5.3: the keyed arm and trunk channels stay within the limits without clamping', () => {
    let channels = 0;
    for (const joint of SKELETON.joints) {
      if (
        joint.name.endsWith('Hip') ||
        joint.name.endsWith('Knee') ||
        joint.name.endsWith('Ankle')
      ) {
        continue;
      }
      for (const axis of ['x', 'y', 'z'] as const) {
        const keys: ChannelKey[] = [];
        for (const k of TEST_PLANTED.keyframes) {
          const value = k.rotations?.[joint.name]?.[axis];
          if (value !== undefined) {
            keys.push({ time: k.time, value });
          }
        }
        if (keys.length === 0) {
          continue;
        }
        channels += 1;
        const range = joint.limits[axis];
        for (const t of sampleTimes(D, 0.01)) {
          const v = interpolateChannel(keys, t);
          expect(v, `${joint.name}.${axis} at ${t}`).toBeGreaterThanOrEqual(range.min);
          expect(v, `${joint.name}.${axis} at ${t}`).toBeLessThanOrEqual(range.max);
        }
      }
    }
    expect(channels).toBeGreaterThanOrEqual(10);
  });
});

describe('Test planted: smoothness', () => {
  it('FIGURE-6.1: position and velocity are continuous at every inner keyframe', () => {
    const delta = 1e-6;
    const peak = peakJointSpeed(SAMPLES);
    expect(peak).toBeGreaterThan(0.05);
    const inner = KEYFRAME_TIMES.filter((t) => t > 0 && t < D);
    expect(inner.length).toBeGreaterThanOrEqual(3);
    const v = (a: Vec3, b: Vec3): Vec3 => ({
      x: (a.x - b.x) / delta,
      y: (a.y - b.y) / delta,
      z: (a.z - b.z) / delta,
    });
    for (const tk of inner) {
      for (const joint of STICK_PLUS_JOINTS) {
        const jump = distance(posAt(tk + delta, joint), posAt(tk - delta, joint));
        expect(jump, `${joint} at ${tk}`).toBeLessThan(1e-5);
        const vBefore = v(posAt(tk - delta, joint), posAt(tk - 2 * delta, joint));
        const vAfter = v(posAt(tk + 2 * delta, joint), posAt(tk + delta, joint));
        expect(distance(vAfter, vBefore), `${joint} velocity at ${tk}`).toBeLessThan(0.01 * peak);
      }
    }
  });

  function largestStep(joints: readonly J[]): { max: number; joint: J; t: number } {
    let worst = { max: 0, joint: joints[0], t: 0 };
    for (let i = 0; i + 1 < FINE.length; i += 1) {
      for (const joint of joints) {
        const d = distance(FINE[i].world[joint].position, FINE[i + 1].world[joint].position);
        if (d > worst.max) {
          worst = { max: d, joint, t: FINE[i].t };
        }
      }
    }
    return worst;
  }

  it('FIGURE-6.2: no joint moves more than 2 mm between 1 ms samples', () => {
    expect(FINE.length).toBe(sampleTimes(D, 0.001).length);
    expect(FINE.length).toBe(12001);
    const worst = largestStep([...STICK_PLUS_JOINTS]);
    expect(
      worst.max,
      `largest step ${worst.max} m by ${worst.joint} at ${worst.t} s`,
    ).toBeLessThanOrEqual(0.002);
  });

  it('FIGURE-6.2: the knees and ankles do not jump, and the knee never straightens', () => {
    const worst = largestStep(['leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle']);
    expect(
      worst.max,
      `largest step ${worst.max} m by ${worst.joint} at ${worst.t} s`,
    ).toBeLessThanOrEqual(0.002);
    for (const sample of FINE) {
      for (const side of SIDES) {
        expect(kneeFlexionDeg(sample.world, side), `${side} at ${sample.t}`).toBeGreaterThanOrEqual(
          5,
        );
      }
    }
  });
});

describe('Test planted: the feet and the ground', () => {
  it('FIGURE-7.1: the ankles and toes stay within 1 mm of their position at time 0', () => {
    expect(SAMPLES.length).toBe(1201);
    const start = SAMPLES[0];
    expect(start.t).toBe(0);
    for (const sample of SAMPLES) {
      for (const joint of PLANTED) {
        expect(
          distance(sample.world[joint].position, start.world[joint].position),
          `${joint} at ${sample.t}`,
        ).toBeLessThanOrEqual(0.001);
      }
    }
  });

  it('FIGURE-7.1: at time 0 the feet are at their rest positions, toes on the ground', () => {
    const world = worldAt(0);
    for (const joint of PLANTED) {
      expect(distance(world[joint].position, REST[joint]), joint).toBeLessThanOrEqual(1e-6);
    }
    expect(Math.abs(world.leftToe.position.y)).toBeLessThanOrEqual(1e-6);
    expect(Math.abs(world.rightToe.position.y)).toBeLessThanOrEqual(1e-6);
  });

  it('FIGURE-7.1: the planted feet stay flat, toes to +z, in every sample', () => {
    expect(SAMPLES.length).toBe(1201);
    for (const sample of SAMPLES) {
      for (const joint of ['leftAnkle', 'rightAnkle'] as const) {
        const q = sample.world[joint].rotation;
        for (const axis of [
          { x: 1, y: 0, z: 0 },
          { x: 0, y: 1, z: 0 },
          { x: 0, y: 0, z: 1 },
        ]) {
          expect(
            distance(quatRotate(q, axis), axis),
            `${joint} at ${sample.t}`,
          ).toBeLessThanOrEqual(1e-9);
        }
      }
    }
  });

  it('FIGURE-7.2: no joint goes below the ground', () => {
    expect(SAMPLES.length).toBe(1201);
    let lowest = { y: Number.POSITIVE_INFINITY, joint: '', t: 0 };
    for (const sample of SAMPLES) {
      for (const joint of STICK_PLUS_JOINTS) {
        const y = sample.world[joint].position.y;
        if (y < lowest.y) {
          lowest = { y, joint, t: sample.t };
        }
      }
    }
    expect(lowest.y, `lowest ${lowest.joint} at ${lowest.t} s`).toBeGreaterThanOrEqual(-1e-6);
  });

  it('FIGURE-7.2: the planted toes stay on the ground, not floating', () => {
    for (const sample of SAMPLES) {
      for (const joint of ['leftToe', 'rightToe'] as const) {
        expect(
          Math.abs(sample.world[joint].position.y),
          `${joint} at ${sample.t}`,
        ).toBeLessThanOrEqual(1e-6);
      }
    }
  });
});

describe('Test planted: the phases', () => {
  const pelvisY = (t: number) => posAt(t, 'pelvis').y;
  const flexion = (t: number, side: 'left' | 'right') => kneeFlexionDeg(worldAt(t), side);

  it('FIGURE-7.3: the pelvis is lower and the knees are more bent at the end of the knee bend', () => {
    const drop = pelvisY(0) - pelvisY(PHASES.lowered);
    expect(drop).toBeGreaterThanOrEqual(0.03);
    expect(drop).toBeLessThanOrEqual(0.3);
    for (const side of SIDES) {
      expect(flexion(PHASES.lowered, side) - flexion(0, side)).toBeGreaterThan(1);
    }
  });

  it('FIGURE-7.3: the body sinks in phase 3, not in phase 2', () => {
    expect(pelvisY(PHASES.peak) - pelvisY(PHASES.lowered)).toBeGreaterThanOrEqual(0.01);
  });

  it('FIGURE-7.3: the feet stay planted while the pelvis lowers', () => {
    const start = worldAt(0);
    const lowered = worldAt(PHASES.lowered);
    for (const joint of ['leftAnkle', 'rightAnkle'] as const) {
      expect(distance(lowered[joint].position, start[joint].position)).toBeLessThanOrEqual(0.001);
    }
  });

  it('FIGURE-8.1: at the start the SIDES hang beside the body, below the hips', () => {
    const world = worldAt(0);
    for (const side of SIDES) {
      const hand = world[`${side}HandTip`].position;
      const hip = world[`${side}Hip`].position;
      const sign = side === 'left' ? 1 : -1;
      expect(hand.y).toBeLessThanOrEqual(hip.y - 0.05);
      expect(Math.abs(hand.x)).toBeGreaterThanOrEqual(0.1);
      expect(Math.abs(hand.x)).toBeLessThanOrEqual(0.4);
      expect(Math.sign(hand.x)).toBe(sign);
      expect(Math.abs(hand.z - world.pelvis.position.z)).toBeLessThanOrEqual(0.12);
    }
  });

  it('FIGURE-8.1: at the peak the SIDES are in front of the chest at shoulder height', () => {
    const world = worldAt(PHASES.peak);
    for (const side of SIDES) {
      const hand = world[`${side}HandTip`].position;
      const shoulder = world[`${side}Shoulder`].position;
      expect(hand.z - world.chest.position.z).toBeGreaterThanOrEqual(0.2);
      expect(Math.abs(hand.y - shoulder.y)).toBeLessThanOrEqual(0.1);
      expect(Math.abs(hand.x - shoulder.x)).toBeLessThanOrEqual(0.15);
    }
  });

  it('FIGURE-8.1: at the end of the knee bend the SIDES are below the chest and the knees bent 10 degrees more', () => {
    const world = worldAt(PHASES.lowered);
    for (const side of SIDES) {
      expect(world[`${side}HandTip`].position.y).toBeLessThanOrEqual(world.chest.position.y - 0.1);
      expect(flexion(PHASES.lowered, side)).toBeGreaterThanOrEqual(flexion(0, side) + 10);
    }
  });

  it('FIGURE-8.1: every joint is at rest at the end (speed at most 1 mm/s)', () => {
    const end = worldAt(PHASES.end);
    const before = worldAt(PHASES.end - 1e-4);
    let joints = 0;
    for (const joint of STICK_PLUS_JOINTS) {
      const speed = distance(end[joint].position, before[joint].position) / 1e-4;
      expect(speed, joint).toBeLessThanOrEqual(0.001);
      joints += 1;
    }
    expect(joints).toBe(22);
  });

  it('FIGURE-8.1: the SIDES rise 0.30 m by the peak and fall 0.30 m by the end of the knee bend', () => {
    for (const side of SIDES) {
      const joint = `${side}HandTip` as J;
      const y0 = posAt(0, joint).y;
      const yPeak = posAt(PHASES.peak, joint).y;
      const yLowered = posAt(PHASES.lowered, joint).y;
      expect(yPeak - y0).toBeGreaterThanOrEqual(0.3);
      expect(yPeak - yLowered).toBeGreaterThanOrEqual(0.3);
      expect(flexion(PHASES.peak, side)).toBeLessThanOrEqual(flexion(0, side) + 5);
    }
  });

  it('FIGURE-8.1: the movement holds its first pose before the start and its last after the end', () => {
    expect(evaluate(TEST_PLANTED, SKELETON, D + 1)).toEqual(evaluate(TEST_PLANTED, SKELETON, D));
    expect(evaluate(TEST_PLANTED, SKELETON, -1)).toEqual(evaluate(TEST_PLANTED, SKELETON, 0));
  });
});

describe('Test planted: no overshoot', () => {
  const shoulderX = (i: number) => FINE[i].pose.rotations.leftShoulder?.x ?? Number.NaN;
  const indexOf = (t: number) => Math.round(t * 1000);

  it('FIGURE-6.3: no channel of Test planted leaves the range of its two keys at any 1 ms sample', () => {
    const result = boundViolations(TEST_PLANTED.keyframes as readonly Keyed[]);
    expect(result.channels).toBe(15);
    expect(result.segments).toBe(60);
    expect(result.violations.slice(0, 5)).toEqual([]);
  });

  it('FIGURE-6.3: Test planted: the left shoulder stays at or below 0 from 0 to 2 s', () => {
    expect(FINE.length).toBe(12001);
    let count = 0;
    for (let i = 0; i <= 2000; i += 1) {
      expect(shoulderX(i), `at ${FINE[i].t}`).toBeLessThanOrEqual(0);
      count += 1;
    }
    expect(count).toBe(2001);
  });

  it('FIGURE-6.3: Test planted: the left shoulder is most negative at 6 s', () => {
    expect(Math.abs(shoulderX(indexOf(6)) - -80)).toBeLessThanOrEqual(1e-9);
    for (let i = 0; i < FINE.length; i += 1) {
      expect(shoulderX(i), `at ${FINE[i].t}`).toBeGreaterThanOrEqual(-80 - 1e-9);
    }
    expect(shoulderX(indexOf(6) - 1)).toBeGreaterThan(-80 + 1e-6);
    expect(shoulderX(indexOf(6) + 1)).toBeGreaterThan(-80 + 1e-6);
  });

  it('FIGURE-6.3: Test planted: the left shoulder holds still from 10 to 12 s', () => {
    const x10 = shoulderX(indexOf(10));
    expect(Math.abs(x10 - -40)).toBeLessThanOrEqual(1e-9);
    let count = 0;
    for (let i = indexOf(10); i <= indexOf(12); i += 1) {
      expect(Math.abs(shoulderX(i) - x10), `at ${FINE[i].t}`).toBeLessThanOrEqual(1e-9);
      count += 1;
    }
    expect(count).toBe(2001);
    for (let i = indexOf(10); i <= indexOf(12); i += 1) {
      expect(Math.abs(FINE[i].pose.root.y - -0.07), `at ${FINE[i].t}`).toBeLessThanOrEqual(1e-9);
    }
  });

  it('FIGURE-6.3: Test planted: the pelvis does not rise above -0.02 m from 2 to 6 s', () => {
    let count = 0;
    for (let i = indexOf(2); i <= indexOf(6); i += 1) {
      expect(Math.abs(FINE[i].pose.root.y - -0.02), `at ${FINE[i].t}`).toBeLessThanOrEqual(1e-9);
      count += 1;
    }
    expect(count).toBe(4001);
    for (let i = 0; i <= indexOf(2); i += 1) {
      expect(Math.abs(FINE[i].pose.root.y - -0.02), `at ${FINE[i].t}`).toBeLessThanOrEqual(1e-9);
    }
  });
});
