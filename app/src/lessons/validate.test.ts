// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_PLANTED } from '../movements/test-planted';
import { TEST_WAVE } from '../movements/test-wave';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import { deepFreeze } from '../testing/helpers';
import { SAMPLE_LESSON } from './sample-lesson';
import { createSession } from './session';
import type { Cue, Lesson, LessonSegment, Turn } from './types';
import { validateLesson } from './validate';

type StickLesson = Lesson<StickPlusJointName>;

const cue = (at: number, text: string, breath: Cue['breath'] = 'none', speak = true): Cue => ({
  at,
  text,
  breath,
  speak,
});

/** `WAVE_LESSON` of the test design: speed 2 and no blends. */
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

/** A change to one field of one segment, or of one of its cues. */
interface Change {
  readonly segment: number;
  readonly cue?: number;
  readonly fields: Record<string, unknown>;
}

const segment = (index: number, fields: Record<string, unknown>): Change => ({
  segment: index,
  fields,
});

const cueAt = (index: number, j: number, at: number): Change => ({
  segment: index,
  cue: j,
  fields: { at },
});

/** `SAMPLE_LESSON` with the changes made, frozen. Values a type forbids are allowed. */
function sampleWith(...changes: Change[]): StickLesson {
  let segments: readonly LessonSegment[] = SAMPLE_LESSON.segments;
  for (const change of changes) {
    segments = segments.map((s, i) => {
      if (i !== change.segment) {
        return s;
      }
      if (change.cue === undefined) {
        return { ...s, ...change.fields } as LessonSegment;
      }
      const cues = s.cues.map((c, j) => (j === change.cue ? { ...c, ...change.fields } : c));
      return { ...s, cues } as LessonSegment;
    });
  }
  return deepFreeze({ ...SAMPLE_LESSON, segments });
}

/** Expects exactly one message, at `path`. */
function expectOneProblem(lesson: StickLesson, path: string, label: string): void {
  const problems = validateLesson(lesson);
  expect(problems, label).toHaveLength(1);
  expect(problems[0].startsWith(`${path}: `), `${label}: ${problems[0]}`).toBe(true);
}

/** `[label, change, path of the one message]`. */
type Invalid = readonly [string, Change, string];

function expectEachRejected(cases: readonly Invalid[]): void {
  for (const [label, change, path] of cases) {
    expectOneProblem(sampleWith(change), path, label);
  }
}

describe('a valid lesson', () => {
  it('LESSON-1.1: the sample lesson and the wave lesson have no problem', () => {
    expect(validateLesson(deepFreeze(SAMPLE_LESSON))).toEqual([]);
    expect(validateLesson(WAVE_LESSON)).toEqual([]);
  });

  it('LESSON-1.1: values at the edges of the rules have no problem', () => {
    const edges: [string, Change][] = [
      ['hold time at the movement end', segment(2, { time: 12 })],
      ['demonstrate from 0', segment(1, { from: 0 })],
      ['demonstrate to the movement end', segment(1, { to: 12 })],
      ['a cue at the start of its range', cueAt(1, 0, 2)],
      ['one repetition', segment(3, { repeat: 1 })],
      ['the lowest speed', segment(1, { speed: 0.25 })],
      ['the highest speed', segment(1, { speed: 2 })],
      ['no cues', segment(2, { cues: [] })],
    ];
    for (const [label, change] of edges) {
      expect(validateLesson(sampleWith(change)), label).toEqual([]);
    }
  });
});

describe('an invalid lesson', () => {
  it('LESSON-1.2: a still time outside the movement', () => {
    expectEachRejected([
      ['time -0.1', segment(0, { time: -0.1 }), 'segments[0].time'],
      ['time 12.001', segment(2, { time: 12.001 }), 'segments[2].time'],
    ]);
  });

  it('LESSON-1.2: a demonstrate range outside the movement', () => {
    expectEachRejected([
      ['from -1', segment(1, { from: -1 }), 'segments[1].from'],
      ['to 12.5', segment(1, { to: 12.5 }), 'segments[1].to'],
    ]);
  });

  it('LESSON-1.2: a demonstrate range whose end is not after its start', () => {
    expectEachRejected([
      ['to equal to from', segment(1, { to: 2 }), 'segments[1].to'],
      ['to before from', segment(1, { to: 1 }), 'segments[1].to'],
    ]);
  });

  it('LESSON-1.2: a speed that is not a playback speed', () => {
    expectEachRejected([
      ['speed 1.5', segment(1, { speed: 1.5 }), 'segments[1].speed'],
      ['speed 0', segment(1, { speed: 0 }), 'segments[1].speed'],
    ]);
  });

  it('LESSON-1.2: a repeat count that is not a whole number of at least 1', () => {
    expectEachRejected([
      ['demonstrate repeat 0', segment(1, { repeat: 0 }), 'segments[1].repeat'],
      ['demonstrate repeat 1.5', segment(1, { repeat: 1.5 }), 'segments[1].repeat'],
      ['practise repeat 0', segment(3, { repeat: 0 }), 'segments[3].repeat'],
    ]);
  });

  it('LESSON-1.2: a duration of 0 or less', () => {
    expectEachRejected([
      ['duration 0', segment(2, { duration: 0 }), 'segments[2].duration'],
      ['duration -1', segment(2, { duration: -1 }), 'segments[2].duration'],
    ]);
  });

  it('LESSON-1.2: a demonstrate cue outside its range or at its end', () => {
    expectEachRejected([
      ['C before the range', cueAt(1, 0, 1.9), 'segments[1].cues[0].at'],
      ['D at the end', cueAt(1, 1, 6), 'segments[1].cues[1].at'],
    ]);
  });

  it('LESSON-1.2: a hold or practise cue outside its segment or at its end', () => {
    expectEachRejected([
      ['E at -0.1', cueAt(2, 0, -0.1), 'segments[2].cues[0].at'],
      ['E at the end', cueAt(2, 0, 2), 'segments[2].cues[0].at'],
      ['I at the end', cueAt(3, 3, 12), 'segments[3].cues[3].at'],
    ]);
  });

  it('LESSON-1.2: a cue that is not after the cue before it', () => {
    expectEachRejected([
      ['D equal to C', cueAt(1, 1, 2.5), 'segments[1].cues[1].at'],
      ['D before C', cueAt(1, 1, 2.2), 'segments[1].cues[1].at'],
    ]);
  });

  it('LESSON-1.2: a number that is not finite', () => {
    expectEachRejected([
      ['time NaN', segment(0, { time: Number.NaN }), 'segments[0].time'],
      ['to NaN', segment(1, { to: Number.NaN }), 'segments[1].to'],
      ['repeat NaN', segment(1, { repeat: Number.NaN }), 'segments[1].repeat'],
      ['cue at NaN', cueAt(1, 0, Number.NaN), 'segments[1].cues[0].at'],
      ['duration Infinity', segment(2, { duration: Infinity }), 'segments[2].duration'],
    ]);
  });

  it('LESSON-1.2: no segments', () => {
    expectOneProblem(deepFreeze({ ...SAMPLE_LESSON, segments: [] }), 'segments', 'no segments');
  });

  it('LESSON-1.2: every problem is reported, in the order of the segments', () => {
    const problems = validateLesson(
      sampleWith(segment(2, { duration: 0 }), segment(0, { time: 13 }), segment(1, { speed: 3 })),
    );
    expect(problems.map((p) => p.slice(0, p.indexOf(':')))).toEqual([
      'segments[0].time',
      'segments[1].speed',
      'segments[2].duration',
    ]);
  });
});

const turn = (from: number, to: number, angle: number): Turn => ({ from, to, angle });

/** `SAMPLE_LESSON` with these turns in segment `index`. */
const withTurns = (index: 1 | 3, ...turns: Turn[]): StickLesson =>
  sampleWith(segment(index, { turns }));

/** The empty turn, the lesson of LESSON-1.3 that a session is also asked to be made from. */
const EMPTY_TURN = withTurns(1, turn(3, 3, 30));
const EMPTY_TURN_PROBLEM = 'segments[1].turns[0].to: must be after from (3 s), got 3';

describe('turns', () => {
  it('LESSON-1.3: turns within their segment, in order, have no problem', () => {
    const lessons: [string, StickLesson][] = [
      ['the sample lesson', deepFreeze(SAMPLE_LESSON)],
      ['segment 1 without turns', sampleWith(segment(1, { turns: undefined }))],
      ['segment 1 with no turn', withTurns(1)],
      ['the whole range', withTurns(1, turn(2, 6, 90))],
      ['two turns that touch', withTurns(1, turn(2, 4, -180), turn(4, 6, 180))],
      ['the whole movement', withTurns(3, turn(0, 12, 0.5))],
    ];
    for (const [label, lesson] of lessons) {
      expect(validateLesson(lesson), label).toEqual([]);
    }
  });

  it.each([
    [
      'a turn that starts before the range',
      withTurns(1, turn(1.9, 3, 30)),
      'segments[1].turns[0].from: must be at least 2 and before 6 s, got 1.9',
    ],
    [
      'a turn that starts before the movement',
      withTurns(3, turn(-1, 2, 30)),
      'segments[3].turns[0].from: must be at least 0 and before 12 s, got -1',
    ],
    [
      'a turn that ends after the range',
      withTurns(1, turn(3, 6.5, 30)),
      'segments[1].turns[0].to: must be at most 6 s, got 6.5',
    ],
    [
      'a turn that ends after the movement',
      withTurns(3, turn(10, 12.5, 30)),
      'segments[3].turns[0].to: must be at most 12 s, got 12.5',
    ],
    ['an empty turn', EMPTY_TURN, EMPTY_TURN_PROBLEM],
    [
      'a turn that ends before it starts',
      withTurns(1, turn(4, 3, 30)),
      'segments[1].turns[0].to: must be after from (4 s), got 3',
    ],
    [
      'turns that overlap',
      withTurns(1, turn(2, 4, 30), turn(3.9, 5, 30)),
      'segments[1].turns[1].from: must not be before the turn before it ends (4 s), got 3.9',
    ],
    [
      'turns out of order',
      withTurns(1, turn(4, 5, 30), turn(2, 3, 30)),
      'segments[1].turns[1].from: must not be before the turn before it ends (5 s), got 2',
    ],
    ...[0, 180.5, -181, Number.NaN, Number.POSITIVE_INFINITY].map(
      (angle) =>
        [
          `an angle of ${angle}`,
          withTurns(1, turn(3, 4, angle)),
          `segments[1].turns[0].angle: must be finite, not 0 and within -180 to 180 degrees, got ${angle}`,
        ] as const,
    ),
    [
      'a start that is not a number',
      withTurns(1, turn(Number.NaN, 4, 30)),
      'segments[1].turns[0].from: must be finite, got NaN',
    ],
    [
      'an end that is not finite',
      withTurns(1, turn(3, Number.POSITIVE_INFINITY, 30)),
      'segments[1].turns[0].to: must be finite, got Infinity',
    ],
  ] as const)('LESSON-1.3: %s gives one message', (_label, lesson, message) => {
    expect(validateLesson(lesson)).toEqual([message]);
  });

  it('LESSON-1.3: the messages of the turns come after those of the cues', () => {
    const lesson = sampleWith(cueAt(1, 0, 1.9), segment(1, { turns: [turn(1, 3, 0)] }));
    expect(validateLesson(lesson).map((p) => p.slice(0, p.indexOf(':')))).toEqual([
      'segments[1].cues[0].at',
      'segments[1].turns[0].from',
      'segments[1].turns[0].angle',
    ]);
  });

  it('LESSON-1.3: no session can be created from a lesson with a wrong turn', () => {
    let thrown: unknown;
    try {
      createSession(EMPTY_TURN, STICK_PLUS_SKELETON);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(RangeError);
    expect((thrown as RangeError).message).toContain(EMPTY_TURN_PROBLEM);
  });
});

describe('a segment with its own movement', () => {
  /** `TEST_WAVE` lasts 4 s, the sample's movement 12 s. */
  const onWave = (index: number) => sampleWith(segment(index, { movement: TEST_WAVE }));
  const outside = (path: string) => `${path}: must be a time within 0 to 4 s, got 6`;

  it('LESSON-1.4 a: a time its movement has, beyond the lesson movement, is valid', () => {
    const segments = WAVE_LESSON.segments.map((s, i) =>
      i === 3 ? ({ ...s, movement: TEST_PLANTED, time: 10 } as LessonSegment) : s,
    );
    expect(validateLesson(deepFreeze({ ...WAVE_LESSON, segments }))).toEqual([]);
  });

  it('LESSON-1.4 b: a time beyond its movement is refused', () => {
    expect(validateLesson(onWave(2))).toEqual([outside('segments[2].time')]);
    expect(validateLesson(onWave(1))).toEqual([outside('segments[1].to')]);
  });

  it('LESSON-1.4 c: cues and turns are checked against its movement', () => {
    const cueOutside = (j: number, got: number) =>
      `segments[3].cues[${j}].at: must be at least 0 and before 4 s, got ${got}`;
    expect(validateLesson(onWave(3))).toEqual([
      cueOutside(2, 6),
      cueOutside(3, 10),
      'segments[3].turns[0].to: must be at most 4 s, got 8',
    ]);
  });
});
