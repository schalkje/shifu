// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_WAVE } from '../movements/test-wave';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import { deepFreeze } from '../testing/helpers';
import { lessonFlow } from './flow';
import { LESSON_1 } from './lesson-1';
import { LESSON_2 } from './lesson-2';
import { type LessonProgress, lessonProgress } from './lesson-progress';
import { SAMPLE_LESSON } from './sample-lesson';
import { createSession } from './session';
import type { Cue, Lesson, Session } from './types';

type StickLesson = Lesson<StickPlusJointName>;
type StickSession = Session<StickPlusJointName>;

const cue = (at: number, text: string, breath: Cue['breath'] = 'none', speak = true): Cue => ({
  at,
  text,
  breath,
  speak,
});

/** `WAVE_LESSON` of the test design of #20: speed 2 and no blends. */
const WAVE_LESSON: StickLesson = deepFreeze({
  id: 'wave',
  title: 'Wave',
  movement: TEST_WAVE,
  segments: [
    { kind: 'explain', time: 0, duration: 2, cues: [] },
    { kind: 'practise', repeat: 2, cues: [cue(1, 'Wave along.')] },
    {
      kind: 'demonstrate',
      from: 1,
      to: 3,
      speed: 2,
      repeat: 3,
      cues: [cue(1, 'The arm is out.'), cue(2, 'The arm is still out.')],
    },
    { kind: 'hold', time: 3, duration: 1.5, cues: [cue(0.5, 'Hold the arm.', 'out', false)] },
  ],
});

/** `SHORT_LESSON` of the test design of #20: a blend between repetitions early in a segment. */
const SHORT_LESSON: StickLesson = deepFreeze({
  id: 'short',
  title: 'Short',
  movement: WUJI_QISHI,
  segments: [
    { kind: 'explain', time: 0, duration: 1, cues: [] },
    { kind: 'demonstrate', from: 2, to: 3, speed: 2, repeat: 3, cues: [] },
  ],
});

const SAMPLE: StickLesson = deepFreeze(SAMPLE_LESSON);

const newSession = (lesson: StickLesson = SAMPLE): StickSession =>
  createSession(lesson, STICK_PLUS_SKELETON);

/** "At t": a new session, played and advanced `t` seconds in one step. */
function at(t: number): StickSession {
  const session = newSession();
  session.play();
  session.advance(t * 1000);
  return session;
}

const progressOf = (session: StickSession): LessonProgress =>
  lessonProgress(session.spans, session.getSnapshot());

/** The planned seconds of the sample lesson's segments: the blends into them are not counted. */
const SECONDS = [3, 17, 2, 25];

/** Shares and seconds agree within 1e-6; percentages and labels are exact. */
function expectNear(actual: readonly number[], expected: readonly number[], label: string): void {
  expect(actual, label).toHaveLength(expected.length);
  expected.forEach((value, i) => {
    expect(Math.abs(actual[i] - value), `${label} ${i}: ${actual[i]}`).toBeLessThanOrEqual(1e-6);
  });
}

type Row = readonly [played: readonly number[], percent: number, label: string];

function expectProgress(session: StickSession, [played, percent, label]: Row, at: string): void {
  const progress = progressOf(session);
  expectNear(
    progress.parts.map((part) => part.seconds),
    SECONDS,
    `${at}: seconds`,
  );
  expectNear(
    progress.parts.map((part) => part.played),
    played,
    `${at}: played`,
  );
  expect({ percent: progress.percent, label: progress.label }, at).toEqual({ percent, label });
}

describe('the progress of a lesson', () => {
  it('LESSON-10.1: nothing is played before the session starts', () => {
    expectProgress(newSession(), [[0, 0, 0, 0], 0, 'Round 1 of 4'], 'ready');
  });

  it.each<readonly [number, ...Row]>([
    [1.5, [0.5, 0, 0, 0], 3, 'Round 1 of 4'],
    [3, [1, 0, 0, 0], 6, 'Round 2 of 4'],
    [10.5, [1, 6.5 / 17, 0, 0], 20, 'Round 2 of 4'],
    [12.5, [1, 0.5, 0, 0], 24, 'Round 2 of 4'],
    [21, [1, 1, 0, 0], 42, 'Round 3 of 4'],
    [22, [1, 1, 0.5, 0], 44, 'Round 3 of 4'],
    [23, [1, 1, 1, 0], 46, 'Round 4 of 4'],
    [24, [1, 1, 1, 0], 46, 'Round 4 of 4'],
    [36.5, [1, 1, 1, 0.5], 73, 'Round 4 of 4'],
    [48, [1, 1, 1, 0.96], 97, 'Round 4 of 4'],
    [49, [1, 1, 1, 1], 100, 'Completed'],
  ])('LESSON-10.1: at %s s the bar follows the lesson', (t, played, percent, label) => {
    expectProgress(at(t), [played, percent, label], `at ${t}`);
  });

  it.each<readonly [number, 'next' | 'back' | 'exit', ...Row]>([
    [1, 'next', [1, 0, 0, 0], 6, 'Round 2 of 4'],
    [8, 'next', [1, 1, 0, 0], 42, 'Round 3 of 4'],
    [8, 'back', [1, 0, 0, 0], 6, 'Round 2 of 4'],
    [10.5, 'exit', [0, 0, 0, 0], 0, 'Round 1 of 4'],
    [40, 'next', [1, 1, 1, 1], 100, 'Completed'],
  ])('LESSON-10.1: at %s s the bar follows %s', (t, call, played, percent, label) => {
    const session = at(t);
    session[call]();
    expectProgress(session, [played, percent, label], `${call} at ${t}`);
  });

  it('LESSON-10.1: a part is as long as its segment with the blends between its repetitions', () => {
    for (const [lesson, seconds] of [
      [WAVE_LESSON, [2, 8, 3, 1.5]],
      [SHORT_LESSON, [1, 3.5]],
    ] as const) {
      const parts = progressOf(newSession(lesson)).parts;
      expectNear(
        parts.map((part) => part.seconds),
        seconds,
        lesson.id,
      );
    }
  });

  it('LESSON-10.1: the shares stay within 0 to 1, never fall, and reach 100 only at the end', () => {
    const session = newSession();
    session.play();
    let percent = 0;
    let steps = 0;
    // 196 steps are the whole lesson; a few more would show a session that runs long.
    while (session.getSnapshot().state === 'playing' && steps < 200) {
      session.advance(250);
      steps += 1;
      const progress = progressOf(session);
      const label = `step ${steps}`;
      for (const { played } of progress.parts) {
        expect(played, label).toBeGreaterThanOrEqual(0);
        expect(played, label).toBeLessThanOrEqual(1);
      }
      expect(progress.percent, label).toBeGreaterThanOrEqual(percent);
      expect(progress.percent === 100, label).toBe(session.getSnapshot().state === 'completed');
      percent = progress.percent;
    }
    expect(session.getSnapshot().state).toBe('completed');
    expect(percent).toBe(100);
  });
});

describe('named parts', () => {
  const F1 = lessonFlow('1', '1') as StickLesson;
  const F2 = lessonFlow('2', '1') as StickLesson;

  const stateAt = (lesson: StickLesson, t: number) => {
    const session = newSession(lesson);
    session.play();
    session.advance(t * 1000);
    const { label, percent } = progressOf(session);
    return [label, percent];
  };

  it('LESSON-10.3 a: the Flow of lesson 1 names the part it is in', () => {
    const { label, percent } = progressOf(newSession(F1));
    expect([label, percent]).toEqual(['Settle', 0]);
    expect([18, 25, 39, 50.4, 60.4].map((t) => stateAt(F1, t))).toEqual([
      ['Round 1 of 2', 32],
      ['Round 2 of 2', 42],
      ['Close', 64],
      ['Close', 82],
      ['Completed', 100],
    ]);
  });

  it('LESSON-10.3 b: the return and the rest belong to the round they lead into', () => {
    expect([40, 50, 60].map((t) => stateAt(F2, t))).toEqual([
      ['Round 2 of 2', 40],
      ['Round 2 of 2', 45],
      ['Round 2 of 2', 56],
    ]);
  });

  it('LESSON-10.3 c: with three pairs each round after the first has a rest of the same name', () => {
    const flow = lessonFlow('2', '3') as StickLesson;
    const labels = newSession(flow)
      .spans.filter((span) => span.kind !== 'blend')
      .map((span) => stateAt(flow, span.start + 0.5)[0]);
    expect(labels).toEqual([
      'Settle',
      'Round 1 of 6',
      ...[2, 3, 4, 5, 6].flatMap((n) => [`Round ${n} of 6`, `Round ${n} of 6`]),
      'Close',
    ]);
  });

  it('LESSON-10.3 d: a lesson counts its rounds as before', () => {
    expect(stateAt(LESSON_1, 1)[0]).toBe('Round 1 of 5');
    expect(stateAt(LESSON_2, 1)[0]).toBe('Round 1 of 6');
  });
});
