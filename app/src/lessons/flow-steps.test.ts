// @vitest-environment node
/**
 * The figure never jumps in a Flow (LESSON-15.3 a and b of
 * `docs/changes/94-learn-and-flow/test-design.md`). One pass through each Flow with
 * one pair of rounds: every 1 ms within 0.5 s of a blend, of a join between two
 * lessons and of a change of segment, every 10 ms elsewhere. The rounds of a
 * longer Flow share their movements (LESSON-14.1 e), so one pair holds every pose.
 */

import { describe, expect, it } from 'vitest';
import { quatRotate } from '../math/quat';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type { Pose, StickPlusJointName, WorldTransforms } from '../skeleton/types';
import { distance } from '../testing/helpers';
import { flowLesson, lessonFlow } from './flow';
import { PATH_LESSONS } from './path';
import { createSession } from './session';
import type { Lesson } from './types';

type StickLesson = Lesson<StickPlusJointName>;

function flowOf(number: string): StickLesson {
  const flow = lessonFlow(number, '1');
  if (flow === null) {
    throw new Error(`no Flow of lesson ${number}`);
  }
  return flow;
}

const bones = STICK_PLUS_SKELETON.joints.map((joint) => ({
  ...joint,
  rest: Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z),
  ankle: joint.name === 'leftAnkle' || joint.name === 'rightAnkle',
}));

/** `joins` are the movement times in a round at which one lesson follows another. */
function play(flow: StickLesson, joins: readonly number[]) {
  const session = createSession(flow, STICK_PLUS_SKELETON);
  /** The stretches sampled every 1 ms, in ms of session time. */
  const fine: (readonly [number, number])[] = [];
  const around = (from: number, to = from) =>
    fine.push([Math.round(from * 1000) - 500, Math.round(to * 1000) + 500]);
  for (const { kind, start, duration } of session.spans) {
    around(start);
    if (kind === 'blend') {
      around(start, start + duration);
    }
    if (kind === 'demonstrate') {
      for (const join of joins) {
        around(start + join);
      }
    }
  }
  const stepAt = (ms: number): number => {
    if (fine.some(([from, to]) => ms >= from && ms < to)) {
      return 1;
    }
    const next = Math.min(...fine.map(([from]) => (from > ms ? from : Number.POSITIVE_INFINITY)));
    return Math.min(10, next - ms);
  };

  // `move1` and `move10`: the most a joint moved in 1 ms, and in more, up to 10 ms.
  const worst = {
    move1: 0,
    move10: 0,
    bone: 0,
    lowest: Number.POSITIVE_INFINITY,
    limit: 0,
  };
  // `!(a <= b)` so that NaN replaces the worst value and then fails the bound.
  const worse = (value: number, than: number): boolean => !(value <= than);
  let samples = 0;
  let lastPose: Pose<StickPlusJointName> | null = null;
  let lastWorld: WorldTransforms<StickPlusJointName> | null = null;

  const sample = (step: number): void => {
    samples += 1;
    const blend = session.getSnapshot().blending;
    const pose = session.getPose();
    if (pose === lastPose) {
      return;
    }
    lastPose = pose;
    const world = forwardKinematics(STICK_PLUS_SKELETON, pose);
    const move = step === 1 ? 'move1' : 'move10';
    for (const { name, parent, rest, limits, ankle } of bones) {
      const { position } = world[name];
      if (lastWorld !== null) {
        const moved = distance(lastWorld[name].position, position);
        if (worse(moved, worst[move])) worst[move] = moved;
      }
      if (parent !== null) {
        const error = Math.abs(distance(world[parent].position, position) - rest);
        if (worse(error, worst.bone)) worst.bone = error;
      }
      if (!(position.y >= worst.lowest)) worst.lowest = position.y;
      const angles = pose.rotations[name];
      // On the way between two stances an ankle can pass its limit (FIGURE-19).
      if (angles !== undefined && !(blend && ankle)) {
        for (const axis of ['x', 'y', 'z'] as const) {
          const angle = angles[axis];
          const over = Math.max(limits[axis].min - angle, angle - limits[axis].max);
          if (worse(over, worst.limit)) worst.limit = over;
        }
      }
    }
    for (const name of ['leftAnkle', 'rightAnkle'] as const) {
      const { position, rotation } = world[name];
      const heel = position.y + quatRotate(rotation, STICK_PLUS_SOLE.heel).y;
      if (!(heel >= worst.lowest)) worst.lowest = heel;
    }
    lastWorld = world;
  };

  session.play();
  sample(1);
  let ms = 0;
  // A session that runs long stops here and fails on its state.
  while (session.getSnapshot().state === 'playing' && samples < 200_000) {
    const step = stepAt(ms);
    session.advance(step);
    ms += step;
    sample(step);
  }
  const { state, skipped, time } = session.getSnapshot();
  return { ...worst, samples, state, skipped, time };
}

const FLOWS = [
  ['F1', () => flowOf('1'), [], 60.4],
  ['F2', () => flowOf('2'), [], 108.4],
  // Lesson 2's form follows lesson 1's 12 s into each round.
  ['FM', () => flowLesson('fm', 'Flow', PATH_LESSONS, 1), [12], 132.4],
] as const;

describe.each(FLOWS)('LESSON-15.3: the figure never jumps in %s', (_, make, joins, seconds) => {
  let pass: ReturnType<typeof play> | undefined;
  const whole = () => {
    pass ??= play(make(), joins);
    return pass;
  };

  it('LESSON-15.3 a: plays to the end without a jump', { timeout: 120_000 }, () => {
    const { state, skipped, time, move1, move10 } = whole();
    expect(state).toBe('completed');
    expect(skipped).toEqual([]);
    expect(Math.abs(time - seconds), `ended at ${time}`).toBeLessThanOrEqual(1e-6);
    expect(move1, 'largest move in 1 ms, m').toBeLessThanOrEqual(0.002);
    expect(move10, 'largest move in 10 ms, m').toBeLessThanOrEqual(0.02);
  });

  it('LESSON-15.3 b: keeps bones, ground and joint limits', { timeout: 120_000 }, () => {
    const { bone, lowest, limit } = whole();
    expect(bone, 'largest bone length error, m').toBeLessThanOrEqual(1e-6);
    expect(lowest, 'lowest joint or heel, m').toBeGreaterThanOrEqual(-1e-6);
    expect(limit, 'furthest outside a joint limit, degrees').toBeLessThanOrEqual(1e-9);
  });
});
