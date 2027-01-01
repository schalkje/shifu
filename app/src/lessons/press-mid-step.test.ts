// @vitest-environment node
/**
 * Next and Back pressed in the middle of a round (FIGURE-19.5): from there the figure
 * walks to where the next round starts. The movements of the lessons that ship are the
 * ones whose steps count, so this is beside them and not beside `transition.ts`.
 */

import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { planTransition } from '../animation/transition';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import { flowLesson } from './flow';
import { LESSON_1 } from './lesson-1';
import { LESSON_2 } from './lesson-2';
import { PATH_LESSONS } from './path';
import { createSession } from './session';
import type { Lesson } from './types';

const DEEPEST_M = 0.17;
/** The longest way back, from the end of the form, is shorter than this, in seconds. */
const WATCH_S = 10;
const SAMPLE_S = 0.1;

/** How far the pelvis sinks below its rest height after `press` at `time`, in metres. */
function depthAfter(
  lesson: Lesson<StickPlusJointName>,
  time: number,
  press: 'next' | 'back',
  watch = WATCH_S,
): number {
  const session = createSession(lesson, STICK_PLUS_SKELETON);
  session.play();
  session.advance(time * 1000);
  session[press]();
  let depth = 0;
  for (let t = 0; t < watch; t += SAMPLE_S) {
    depth = Math.max(depth, -session.getPose().root.y);
    session.advance(SAMPLE_S * 1000);
  }
  return depth;
}

describe('FIGURE-19.5: pressed in the middle of a step', () => {
  it.each([LESSON_1, LESSON_2])(
    'FIGURE-19.5 a: Next and Back at every 2 % of each round of $id make no squat',
    (lesson) => {
      const { spans } = createSession(lesson, STICK_PLUS_SKELETON);
      const rounds = spans.filter((span) => span.kind === 'demonstrate');
      expect(rounds.length).toBeGreaterThan(0);
      const squats: string[] = [];
      for (const [round, { start, duration }] of rounds.entries()) {
        for (let percent = 0; percent < 100; percent += 2) {
          for (const press of ['next', 'back'] as const) {
            const depth = depthAfter(lesson, start + (duration * percent) / 100, press);
            if (depth > DEEPEST_M) {
              squats.push(`${press} at ${percent} % of round ${round + 1}: ${depth.toFixed(3)} m`);
            }
          }
        }
      }
      expect(squats).toEqual([]);
    },
    60_000,
  );

  // The back foot is on its toes, turning, and leaves the ground just after.
  it.each([
    [10.8, 1],
    [11.1, 1],
    [18.8, 1],
    [19.1, 1],
    [18.8, 9],
    [19.1, 9],
  ])(
    'FIGURE-19.5 b: from %d s to %d s the back foot steps first, without a jump or a joint in the ground',
    (from, to) => {
      const { movement } = LESSON_2;
      const pose = (time: number) => evaluate(movement, STICK_PLUS_SKELETON, time);
      const way = planTransition(movement, STICK_PLUS_SKELETON, pose(from), pose(to));
      expect(way.steps[0].foot).toBe(from < 17 ? 'rightAnkle' : 'leftAnkle');

      const jointsAt = (ms: number) =>
        Object.values(forwardKinematics(STICK_PLUS_SKELETON, way.poseAt(ms / 1000))).map(
          ({ position }) => position,
        );
      let before = jointsAt(0);
      let furthest = 0;
      let lowest = Number.POSITIVE_INFINITY;
      for (let ms = 1; ms <= Math.ceil(way.duration * 1000); ms += 1) {
        const now = jointsAt(ms);
        for (const [i, { x, y, z }] of now.entries()) {
          furthest = Math.max(
            furthest,
            Math.hypot(x - before[i].x, y - before[i].y, z - before[i].z),
          );
          lowest = Math.min(lowest, y);
        }
        before = now;
      }
      expect(furthest, 'the most a joint moves in 1 ms').toBeLessThanOrEqual(0.002);
      expect(lowest, 'the lowest joint').toBeGreaterThanOrEqual(-1e-6);
      expect(way.poseAt(way.duration)).toEqual(pose(to));
    },
  );
});

describe('LESSON-15.3: pressed in the middle of a Flow', () => {
  it('LESSON-15.3 c: Next and Back at every 5 % of both rounds of the main Flow make no squat', () => {
    const flow = flowLesson('fm', 'Flow', PATH_LESSONS, 1);
    const rounds = createSession(flow, STICK_PLUS_SKELETON).spans.filter(
      (span) => span.kind === 'demonstrate',
    );
    expect(rounds).toHaveLength(2);
    const squats: string[] = [];
    for (const [round, { start, duration }] of rounds.entries()) {
      for (let percent = 0; percent < 100; percent += 5) {
        for (const press of ['next', 'back'] as const) {
          // The way back from the end of a round takes 10.2 s, so watch longer.
          const depth = depthAfter(flow, start + (duration * percent) / 100, press, 12);
          if (!(depth <= DEEPEST_M)) {
            squats.push(`${press} at ${percent} % of round ${round + 1}: ${depth.toFixed(3)} m`);
          }
        }
      }
    }
    expect(squats).toEqual([]);
  }, 60_000);
});
