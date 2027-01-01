// @vitest-environment node
/**
 * The Flows (LESSON-14, LESSON-15.1 d to f, LESSON-15.2 e and PROGRESS-1.3 a of
 * `docs/changes/94-learn-and-flow/test-design.md`).
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { footAt } from '../animation/steps';
import type { Movement } from '../animation/types';
import { PART_MANE } from '../movements/part-mane';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { handsOf } from '../skeleton/hands';
import { directionVectors, forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { Pose, StickPlusJointName } from '../skeleton/types';
import {
  distance,
  maxHandDifference,
  sampleMovement,
  sampleTimes,
  seatOf,
  weightsOf,
} from '../testing/helpers';
import { type FlowTimes, flowLesson, lessonFlow, mainFlow } from './flow';
import { LESSON_1 } from './lesson-1';
import { LESSON_2 } from './lesson-2';
import { PATH_LESSONS } from './path';
import { SAMPLE_LESSON } from './sample-lesson';
import { createSession } from './session';
import { SHIPPED_LESSONS } from './shipped';
import type { Breath, Cue, DemonstrateSegment, Lesson, PlannedSpan, Session, Turn } from './types';
import { validateLesson } from './validate';

type StickLesson = Lesson<StickPlusJointName>;
type StickSession = Session<StickPlusJointName>;

function flowOf(number: string, times: string): StickLesson {
  const flow = lessonFlow(number, times);
  if (flow === null) {
    throw new Error(`no Flow of lesson ${number}`);
  }
  return flow;
}

const F1 = flowOf('1', '1');
const F2 = flowOf('2', '1');
const main = (pairs: FlowTimes): StickLesson => flowLesson('fm', 'Flow', PATH_LESSONS, pairs);
const FM = main(1);

const demonstrations = (flow: StickLesson): DemonstrateSegment[] =>
  flow.segments.filter((segment) => segment.kind === 'demonstrate');

/** The movement of round `round`, from 1. */
const roundMovement = (flow: StickLesson, round: number): Movement<StickPlusJointName> =>
  demonstrations(flow)[round - 1].movement as Movement<StickPlusJointName>;

const taught = (flow: StickLesson) => roundMovement(flow, 1);
const mirrored = (flow: StickLesson) => roundMovement(flow, 2);

const SHIPPED_FLOWS = SHIPPED_LESSONS.filter(({ id }) => id.startsWith('flow-'));

const newSession = (flow: StickLesson): StickSession => createSession(flow, STICK_PLUS_SKELETON);

/** "At t": the session started anew and advanced `t` seconds in one step. */
function at(session: StickSession, t: number): StickSession {
  session.exit();
  session.play();
  session.advance(t * 1000);
  return session;
}

const near = (actual: number, expected: number, label: string, tolerance = 1e-6): void => {
  expect(Math.abs(actual - expected), `${label}: ${actual}`).toBeLessThanOrEqual(tolerance);
};

/** A span of "The plan": blend, hold or round, with its start and duration. */
type Span = readonly ['b' | 'h' | 'd', number, number];

const KINDS: Record<Span[0], PlannedSpan['kind']> = {
  b: 'blend',
  h: 'hold',
  d: 'demonstrate',
};

const PLANS: readonly (readonly [string, StickLesson, readonly Span[]])[] = [
  [
    'F1',
    F1,
    [
      ['h', 0, 12],
      ['d', 12, 12],
      ['b', 24, 2.2],
      ['d', 26.2, 12],
      ['b', 38.2, 2.2],
      ['h', 40.4, 20],
    ],
  ],
  [
    'F2',
    F2,
    [
      ['h', 0, 12],
      ['d', 12, 24],
      ['b', 36, 10.2],
      ['h', 46.2, 8],
      ['d', 54.2, 24],
      ['b', 78.2, 10.2],
      ['h', 88.4, 20],
    ],
  ],
  [
    'FM',
    FM,
    [
      ['h', 0, 12],
      ['d', 12, 36],
      ['b', 48, 10.2],
      ['h', 58.2, 8],
      ['d', 66.2, 36],
      ['b', 102.2, 10.2],
      ['h', 112.4, 20],
    ],
  ],
];

describe('LESSON-14.1: the course of a Flow', () => {
  it.each([
    ['lesson 1', (pairs: FlowTimes) => flowOf('1', String(pairs)), [60.4, 88.8, 117.2], [4, 6, 8]],
    [
      'lesson 2',
      (pairs: FlowTimes) => flowOf('2', String(pairs)),
      [108.4, 192.8, 277.2],
      [5, 9, 13],
    ],
    ['both', main, [132.4, 240.8, 349.2], [5, 9, 13]],
  ] as const)(
    'LESSON-14.1 a: the Flow of %s takes the time of the plan with 1, 2 and 3 pairs',
    (_, make, seconds, segments) => {
      for (const pairs of [1, 2, 3] as const) {
        const flow = make(pairs);
        expect(flow.segments, `${pairs} pairs`).toHaveLength(segments[pairs - 1]);
        near(newSession(flow).totalDuration, seconds[pairs - 1], `${pairs} pairs`);
      }
    },
  );

  it.each(PLANS)('LESSON-14.1 b: %s has the spans of the plan and is valid', (_, flow, plan) => {
    expect(validateLesson(flow)).toEqual([]);
    const { spans } = newSession(flow);
    expect(spans.map((span) => span.kind)).toEqual(plan.map(([kind]) => KINDS[kind]));
    for (const [i, [, start, duration]] of plan.entries()) {
      near(spans[i].start, start, `span ${i} start`);
      near(spans[i].duration, duration, `span ${i} duration`);
    }
  });

  it('LESSON-14.1 c: every round plays its whole movement once at speed 1', () => {
    for (const flow of [F1, F2, FM, ...SHIPPED_FLOWS]) {
      const rounds = demonstrations(flow);
      expect(rounds.length, flow.id).toBeGreaterThan(0);
      for (const { from, to, speed, repeat, movement } of rounds) {
        expect({ from, to, speed, repeat }, flow.id).toEqual({
          from: 0,
          to: movement?.duration,
          speed: 1,
          repeat: 1,
        });
      }
    }
  });

  it.each(PLANS)(
    'LESSON-14.1 d: %s starts every hold and round on the spot it started on',
    (_, flow) => {
      const session = newSession(flow);
      const places = (pose: Pose<StickPlusJointName>) => {
        const world = forwardKinematics(STICK_PLUS_SKELETON, pose);
        return [pose.root, world.leftAnkle.position, world.rightAnkle.position];
      };
      const first = places(session.getPose());

      for (const span of session.spans.filter(({ kind }) => kind !== 'blend')) {
        const now = places(at(session, span.start).getPose());
        for (const [i, place] of now.entries()) {
          near(distance(place, first[i]), 0, `${['root', 'left', 'right'][i]} at ${span.start}`);
        }
      }
    },
  );

  it('LESSON-14.1 e: the rounds as taught share one movement, the mirrored ones another', () => {
    for (const flow of [flowOf('1', '3'), flowOf('2', '3'), main(3)]) {
      expect(demonstrations(flow), flow.id).toHaveLength(6);
      expect(mirrored(flow), flow.id).not.toBe(taught(flow));
      for (const round of [3, 5]) {
        expect(roundMovement(flow, round), flow.id).toBe(taught(flow));
        expect(roundMovement(flow, round + 1), flow.id).toBe(mirrored(flow));
      }
    }
  });

  it('LESSON-14.1 f: refuses lessons that do not fit or have no part in a Flow', () => {
    expect(() => flowLesson('x', 'Flow', [...PATH_LESSONS].reverse(), 1)).toThrow(RangeError);
    const sample = () => flowLesson('x', 'Flow', [SAMPLE_LESSON], 1);
    expect(sample).toThrow(RangeError);
    expect(sample).toThrow('sample-wuji-qishi');
  });

  it.each([
    [5, 'next', { segment: 1, blending: false, skipped: [0] }],
    [60, 'back', { segment: 3, blending: true }],
    [55, 'back', { segment: 2, blending: true }],
    [50, 'back', { segment: 2, blending: false, segmentTime: 0 }],
    [47, 'back', { segment: 1, blending: false }],
  ] as const)('LESSON-14.1 g: in F2 at %d s, %s', (t, press, expected) => {
    const session = at(newSession(F2), t);
    session[press]();
    expect(session.getSnapshot()).toMatchObject(expected);
  });

  it('LESSON-14.1 h: Next and then Back in a round, and on to the end', () => {
    const session = at(newSession(F1), 18);
    session.next();
    expect(session.getSnapshot()).toMatchObject({ segment: 2, blending: true });
    session.back();
    expect(session.getSnapshot()).toMatchObject({ segment: 1, blending: true, skipped: [] });
    session.advance(200_000);
    expect(session.getSnapshot().state).toBe('completed');
  });
});

describe('LESSON-14.2: the main Flow', () => {
  it.each([
    [1, 12],
    [2, 36],
  ])('LESSON-14.2 b: with %i lessons learned it has six rounds of %i s', (learned, seconds) => {
    const flow = mainFlow(learned);
    if (flow === null) {
      throw new Error('no main Flow');
    }
    expect([flow.id, flow.title]).toEqual([`flow-main-${learned}`, 'Flow']);
    const rounds = demonstrations(flow);
    expect(rounds).toHaveLength(6);
    for (const { from, to } of rounds) {
      near(to - from, seconds, 'round');
    }
  });

  it('LESSON-14.2 c: there is none with no lesson learned', () => {
    expect(mainFlow(0)).toBeNull();
  });
});

describe('LESSON-14.3: the Flow of one lesson', () => {
  it('LESSON-14.3 a: lesson 2 twice', () => {
    const flow = flowOf('2', '2');
    expect(flow.id).toBe('flow-lesson-2');
    expect(flow.title).toBe("Flow: Part the wild horse's mane");
    expect(flow.segments).toHaveLength(9);
    const rounds = demonstrations(flow);
    expect(rounds).toHaveLength(4);
    for (const { from, to } of rounds) {
      near(to - from, 24, 'round');
    }
    near(newSession(flow).totalDuration, 192.8, 'total');
  });

  it('LESSON-14.3 b: other times than 1, 2 and 3 are three', () => {
    for (const times of [null, '', '0', '4', '-1', '1.5', '02', '2 ', 'abc']) {
      expect(lessonFlow('1', times)?.segments, JSON.stringify(times)).toHaveLength(8);
    }
    expect(['1', '2', '3'].map((times) => lessonFlow('1', times)?.segments.length)).toEqual([
      4, 6, 8,
    ]);
  });

  it.each(['0', '3', '01', '1.0', 'abc', ''])(
    'LESSON-14.3 c: there is no Flow of lesson "%s"',
    (number) => {
      expect(lessonFlow(number, '1')).toBeNull();
    },
  );
});

/** "The words": seconds from the start of the segment or of the lesson's part, text, breath. */
type Line = readonly [at: number, text: string, breath: Breath];

const SETTLE: readonly Line[] = [
  [0, 'Stand quietly, and let your shoulders sink.', 'none'],
  [4, 'Breathe in.', 'in'],
  [8, 'Breathe out.', 'out'],
];
const rest = (words: string): readonly Line[] => [
  [0, `${words} Breathe in.`, 'in'],
  [4, 'Breathe out.', 'out'],
];
const CLOSE: readonly Line[] = [
  [0, 'Stand quietly again, and let the breath settle.', 'none'],
  [14, 'Well done.', 'none'],
];
const lesson1 = (side: 'left' | 'right'): readonly Line[] => [
  [0, `Step ${side}.`, 'none'],
  [4, 'Breathe in, arms float up.', 'in'],
  [8, 'Breathe out, and sink down.', 'out'],
];
const lesson2 = (side: 'left' | 'right', other: 'left' | 'right', from = 0): readonly Line[] =>
  (
    [
      [0, 'Breathe in, and hold the ball.', 'in'],
      [4.5, `Breathe out, ${side} hand opens.`, 'out'],
      [8, 'In, and hold the ball.', 'in'],
      [12.5, `Breathe out, ${other} hand opens.`, 'out'],
      [16, 'In, and hold the ball.', 'in'],
      [20.5, `Breathe out, ${side} hand opens.`, 'out'],
    ] as const
  ).map(([time, text, breath]) => [from + time, text, breath]);

const WORDS: readonly (readonly [string, StickLesson, readonly (readonly Line[])[]])[] = [
  ['F1', F1, [SETTLE, lesson1('left'), lesson1('right'), CLOSE]],
  [
    'F2',
    F2,
    [SETTLE, lesson2('left', 'right'), rest('The other side.'), lesson2('right', 'left'), CLOSE],
  ],
  [
    'FM',
    FM,
    [
      SETTLE,
      [...lesson1('left'), ...lesson2('left', 'right', 12)],
      rest('The other side.'),
      [...lesson1('right'), ...lesson2('right', 'left', 12)],
      CLOSE,
    ],
  ],
];

const cuesOf = (lines: readonly Line[]): Cue[] =>
  lines.map(([time, text, breath]) => ({ at: time, text, breath, speak: true }));

const NAMED = { in: /\bin\b/i, out: /\bout\b/i };

describe('LESSON-14.4: breathing', () => {
  it.each(WORDS)('LESSON-14.4 a: %s says the words of the design', (_, flow, segments) => {
    expect(flow.segments.map((segment) => segment.cues)).toEqual(segments.map(cuesOf));
  });

  it('LESSON-14.4 b: every round names the in-breath and then the out-breath', () => {
    expect(SHIPPED_FLOWS).toHaveLength(4);
    for (const flow of SHIPPED_FLOWS) {
      for (const { cues } of demonstrations(flow)) {
        const breaths = cues.map(({ breath }) => breath);
        expect(breaths, flow.id).toContain('in');
        expect(breaths.slice(breaths.indexOf('in')), flow.id).toContain('out');
      }
    }
  });

  it('LESSON-14.4 c: every cue with a breath names it, on both sides', () => {
    const cues: { text: string; breath: Breath }[] = [
      ...SHIPPED_FLOWS.flatMap((flow) => flow.segments.flatMap((segment) => segment.cues)),
      ...PATH_LESSONS.flatMap((lesson) => lesson.flow?.cues ?? []).flatMap(
        ({ text, mirroredText = text, breath }) => [
          { text, breath },
          { text: mirroredText, breath },
        ],
      ),
    ];
    for (const { text, breath } of cues) {
      if (breath !== 'none') {
        expect(text).toMatch(NAMED[breath]);
      }
    }
  });

  it('LESSON-14.4 d: the breath goes in and out as the main Flow plays', () => {
    const session = newSession(FM);
    expect([16, 20, 24, 28.5].map((t) => at(session, t).getSnapshot().cue?.breath)).toEqual([
      'in',
      'out',
      'in',
      'out',
    ]);
  });
});

describe('LESSON-14.5: left and right in words', () => {
  it('LESSON-14.5 a: a cue that names a side has the words for the other side', () => {
    const cues = PATH_LESSONS.flatMap((lesson) => lesson.flow?.cues ?? []);
    expect(cues.length).toBeGreaterThan(0);
    const swapped = (text: string) =>
      text.replace(/\b(left|right)\b/gi, (side) => {
        const other = side.toLowerCase() === 'left' ? 'right' : 'left';
        return side[0] === side[0].toUpperCase() ? other[0].toUpperCase() + other.slice(1) : other;
      });
    for (const { text, mirroredText } of cues) {
      expect(mirroredText, text).toBe(/\b(left|right)\b/i.test(text) ? swapped(text) : undefined);
    }
  });

  it('LESSON-14.5 b: the words name the side the figure uses', () => {
    const said = (flow: StickLesson, times: readonly number[]) => {
      const session = newSession(flow);
      return times.map((t) => at(session, t).getSnapshot().cue?.text);
    };
    const opens = (side: string) => `Breathe out, ${side} hand opens.`;
    expect(said(F1, [12, 26.2])).toEqual(['Step left.', 'Step right.']);
    expect(said(FM, [28.5, 36.5, 44.5])).toEqual(['left', 'right', 'left'].map(opens));
    expect(said(FM, [82.7, 90.7, 98.7])).toEqual(['right', 'left', 'right'].map(opens));
  });

  it('LESSON-14.5 c: each rest says what the round after it is', () => {
    const rests = flowOf('2', '3').segments.filter(
      (segment) => segment.kind === 'hold' && segment.label?.startsWith('Round'),
    );
    expect(rests.map(({ label, cues }) => [label, cues[0].text])).toEqual(
      [2, 3, 4, 5, 6].map((round) => [
        `Round ${round} of 6`,
        `${round % 2 === 0 ? 'The other side.' : 'Once more.'} Breathe in.`,
      ]),
    );
  });
});

/** A range of session time in which the camera is turned: start, end and angle. */
type Range = readonly [from: number, to: number, angle: number];

/** The angle at both sides of every end of the ranges, and every quarter second between. */
function expectRanges(flow: StickLesson, ranges: readonly Range[]): void {
  const session = newSession(flow);
  const angleAt = (t: number) =>
    ranges.find(([from, to]) => t >= from - 1e-6 && t < to - 1e-6)?.[2] ?? 0;
  const times = [
    ...ranges.flatMap(([from, to]) => [from - 0.01, from, to - 0.01, to]),
    ...sampleTimes(session.totalDuration - 0.25, 0.25).map((t) => t + 0.125),
  ];
  for (const t of times) {
    expect(at(session, t).getTurn(), `at ${t}`).toBe(angleAt(t));
  }
}

describe('LESSON-14.6: the camera turns in a Flow', () => {
  it('LESSON-14.6 a: lesson 1 turns once in each round, the other way when mirrored', () => {
    const session = newSession(F1);
    const times = [14.99, 15, 21.99, 22, 29.19, 29.2, 36.19, 36.2];
    expect(times.map((t) => at(session, t).getTurn())).toEqual([0, 45, 45, 0, 0, -45, -45, 0]);
    expectRanges(F1, [
      [15, 22, 45],
      [29.2, 36.2, -45],
    ]);
  });

  it('LESSON-14.6 b: lesson 2 turns for each bow step', () => {
    expectRanges(F2, [
      [13, 19, 35],
      [21, 27, -35],
      [29, 35, 35],
      [55.2, 61.2, -35],
      [63.2, 69.2, 35],
      [71.2, 77.2, -35],
    ]);
  });

  it('LESSON-14.6 c: the main Flow has the turns of both lessons', () => {
    expectRanges(FM, [
      [15, 22, 45],
      [25, 31, 35],
      [33, 39, -35],
      [41, 47, 35],
      [69.2, 76.2, -45],
      [79.2, 85.2, -35],
      [87.2, 93.2, 35],
      [95.2, 101.2, -35],
    ]);
  });

  it('LESSON-14.6 d: the references pages have a row for every Flow cue and turn', () => {
    for (const [i, { flow }] of PATH_LESSONS.entries()) {
      const name = `lesson-${i + 1}.md`;
      const rows = readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.startsWith('|'))
        .map((line) =>
          line
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim()),
        );
      expect(flow?.turns.length, name).toBeGreaterThan(0);

      expect(rows, name).toContainEqual(['Kind', 'At', 'Text', 'Mirrored', 'Breath', 'Follows']);
      const cueRows = rows.filter(([kind]) => kind === 'Flow');
      expect(
        cueRows.map((row) => row.slice(1, 5)),
        name,
      ).toEqual(
        flow?.cues.map(({ at: time, text, mirroredText = '-', breath }) => [
          String(time),
          text,
          mirroredText,
          breath === 'none' ? '-' : breath,
        ]),
      );

      expect(rows, name).toContainEqual(['Kind', 'From', 'To', 'Angle', 'Shows']);
      const turnRows = rows.filter(([kind]) => kind === 'Turn');
      expect(
        turnRows.map((row) => row.slice(1, 4)),
        name,
      ).toEqual(flow?.turns.map(({ from, to, angle }) => [from, to, angle].map(String)));
      // Each names what it follows, or why it turns.
      expect(
        [...cueRows, ...turnRows].filter((row) => !row.at(-1)),
        name,
      ).toEqual([]);
    }
  });
});

describe('LESSON-15.1: without a stop', () => {
  /** The movement time of lesson 1 or 2 that the main Flow's movement time `t` shows. */
  const own = (t: number) =>
    t <= 12 ? { movement: WUJI_QISHI, time: t + 2 } : { movement: PART_MANE, time: t - 11 };

  it('LESSON-15.1 d: each foot does what it does in the lesson, also before the join', () => {
    const linked = taught(FM);
    expect(linked.steps).toHaveLength(2);
    const footOf = (movement: Movement<StickPlusJointName>, ankle: string, time: number) => {
      const foot = movement.steps?.find(({ chain }) => chain.end === ankle);
      if (foot === undefined) {
        throw new Error(`no foot ${ankle}`);
      }
      return footAt(foot, movement.duration, time);
    };

    for (const ankle of ['leftAnkle', 'rightAnkle']) {
      for (const t of sampleTimes(36, 0.05)) {
        const { movement, time } = own(t);
        const expected = footOf(movement, ankle, time);
        const actual = footOf(linked, ankle, t);
        const label = `${ankle} at ${t}`;
        near(distance(actual.ankle, expected.ankle), 0, label, 1e-9);
        near(actual.heading, expected.heading, `${label} heading`, 1e-9);
        near(actual.pitch, expected.pitch, `${label} pitch`, 1e-9);
      }
    }
    for (const t of [0, 6, 11.9, 12]) {
      const { heading, pitch } = footOf(linked, 'rightAnkle', t);
      expect([heading, pitch], `at ${t}`).toEqual([0, 0]);
    }
    const rolled = footOf(linked, 'rightAnkle', 12.8);
    near(rolled.heading, -20, 'heading at 12.8', 1e-9);
    near(rolled.pitch, 14, 'pitch at 12.8', 1e-9);
  });

  it('LESSON-15.1 e: the figure does not stand still at the join', () => {
    const names = STICK_PLUS_SKELETON.joints.map(({ name }) => name);
    for (const [label, movement] of [
      ['taught', taught(FM)],
      ['mirrored', mirrored(FM)],
    ] as const) {
      const samples = Array.from({ length: 1001 }, (_, i) => {
        const pose = evaluate(movement, STICK_PLUS_SKELETON, 7 + i / 100);
        const world = forwardKinematics(STICK_PLUS_SKELETON, pose);
        return names.map((name) => world[name].position);
      });
      const steps = samples
        .slice(1)
        .map((sample, i) => sample.map((position, j) => distance(samples[i][j], position)));
      // A window is 0.2 s; it is still when no joint's path in it is 0.3 mm.
      let run = 0;
      let longest = 0;
      for (let start = 0; start + 20 <= steps.length; start += 1) {
        const stretch = steps.slice(start, start + 20);
        const move = Math.max(
          ...names.map((_name, j) => stretch.reduce((path, step) => path + step[j], 0)),
        );
        run = move >= 0.0003 ? 0 : run + 1;
        if (run > 0) {
          longest = Math.max(longest, 0.2 + (run - 1) / 100);
        }
      }
      expect(longest, `${label}: the longest stillness, s`).toBeLessThanOrEqual(1);
    }

    const elbow = (t: number) =>
      evaluate(taught(FM), STICK_PLUS_SKELETON, t).rotations.rightElbow?.x ?? Number.NaN;
    near((elbow(12.0005) - elbow(11.9995)) / 0.001, -14.25, 'right elbow at 12', 0.05);
  });

  it('LESSON-15.1 f: the angles differ from the lessons only near the join', () => {
    const worst = { before: 0, after: 0, elsewhere: 0 };
    for (const t of sampleTimes(36, 0.02)) {
      const { movement, time } = own(t);
      const expected = evaluate(movement, STICK_PLUS_SKELETON, time);
      const actual = evaluate(taught(FM), STICK_PLUS_SKELETON, t);
      const band = t >= 8 && t <= 12 ? 'before' : t > 12 && t <= 15 ? 'after' : 'elsewhere';
      for (const { name } of STICK_PLUS_SKELETON.joints) {
        for (const axis of ['x', 'y', 'z'] as const) {
          const off = Math.abs(
            (actual.rotations[name]?.[axis] ?? 0) - (expected.rotations[name]?.[axis] ?? 0),
          );
          if (!(off <= worst[band])) {
            worst[band] = off;
          }
        }
      }
    }
    expect(worst.before, 'from 8 to 12 s, degrees').toBeLessThanOrEqual(8.5);
    expect(worst.after, 'from 12 to 15 s, degrees').toBeLessThanOrEqual(6.4);
    expect(worst.elsewhere, 'elsewhere, degrees').toBeLessThanOrEqual(1e-6);
  });
});

describe('LESSON-15.2: the mirrored round is the exact mirror image', () => {
  const otherSide = (name: string): StickPlusJointName =>
    name.replace(/^(left|right)/, (side) =>
      side === 'left' ? 'right' : 'left',
    ) as StickPlusJointName;

  it.each([
    ['F1', F1, -0.15],
    ['F2', F2, 0],
    ['FM', FM, -0.15],
  ] as const)('LESSON-15.2 e: the rounds of %s mirror each other', (_, flow, p) => {
    const original = sampleMovement(taught(flow), STICK_PLUS_SKELETON, 0.05);
    const image = sampleMovement(mirrored(flow), STICK_PLUS_SKELETON, 0.05);
    expect(image).toHaveLength(original.length);

    let furthest = 0;
    for (const [i, { world }] of original.entries()) {
      for (const { name } of STICK_PLUS_SKELETON.joints) {
        const { position } = world[name];
        const off = distance(
          { ...position, x: 2 * p - position.x },
          image[i].world[otherSide(name)].position,
        );
        if (!(off <= furthest)) {
          furthest = off;
        }
      }
    }
    expect(furthest).toBeLessThanOrEqual(1e-6);
    // The mirrored round starts on the same spot.
    for (const ankle of ['leftAnkle', 'rightAnkle'] as const) {
      near(distance(image[0].world[ankle].position, original[0].world[ankle].position), 0, ankle);
    }
  });
});

describe('PROGRESS-1.3: a Flow counts', () => {
  it('PROGRESS-1.3 a: every Flow is at least a minute long', () => {
    const seconds = PATH_LESSONS.map(
      (_, i) => newSession(flowOf(String(i + 1), '1')).totalDuration,
    );
    for (const value of seconds) {
      expect(value).toBeGreaterThanOrEqual(60);
    }
    near(Math.min(...seconds), 60.4, 'the shortest');
  });
});

describe('times that do not add up exactly', () => {
  it('LESSON-14.6: a turn up to the end of a later lesson stays within the round', () => {
    const lesson = (id: string, from: number, to: number, turns: readonly Turn[]): StickLesson => ({
      id,
      title: id,
      movement: { name: id, duration: to, keyframes: [{ time: from }, { time: to }] },
      segments: [],
      flow: { from, to, rest: 0, cues: [], turns },
    });
    // 5.4 + (12 - 0.2) is more than 12 + (5.4 - 0.2) in floating point.
    const turns = [{ from: 1, to: 5.4, angle: 30 }];
    const flow = flowLesson('x', 'X', [lesson('a', 0, 12, []), lesson('b', 0.2, 5.4, turns)], 1);
    expect(validateLesson(flow)).toEqual([]);
  });
});

describe('FIGURE-22.6: the hands in a Flow', () => {
  const ROUNDS = [
    ['lesson 1', F1, LESSON_1],
    ['lesson 2', F2, LESSON_2],
  ] as const;

  const poseOf = (movement: Movement<StickPlusJointName>, t: number) =>
    evaluate(movement, STICK_PLUS_SKELETON, t);

  /** Compares the hands of a round, each .1 s, with those of the lesson at the same moment. */
  function againstLesson(
    movement: Movement<StickPlusJointName>,
    lesson: StickLesson,
    swapped: boolean,
  ) {
    const from = lesson.flow?.from ?? Number.NaN;
    let worst = 0;
    let settled = 0;
    for (const t of sampleTimes(movement.duration, 0.1)) {
      const own = handsOf(poseOf(lesson.movement, from + t));
      const hands = swapped ? { left: own.right, right: own.left } : own;
      worst = Math.max(worst, maxHandDifference(poseOf(movement, t), { hands }));
      settled = Math.max(settled, own.left.settled);
    }
    return { worst, settled };
  }

  it.each(ROUNDS)(
    'FIGURE-22.6 j: a normal round of %s keeps the shapes of each hand',
    (_, flow, lesson) => {
      const { worst, settled } = againstLesson(taught(flow), lesson, false);
      expect(worst).toBeLessThanOrEqual(1e-9);
      // The lesson's hands do take another shape than relaxed.
      expect(settled).toBe(1);
    },
  );

  it.each(ROUNDS)('FIGURE-22.6 k: a mirrored round of %s swaps the hands', (_, flow, lesson) => {
    expect(againstLesson(mirrored(flow), lesson, true).worst).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-22.6 k: at the first bow step the mirrored left palm is settled beside the hip', () => {
    // The first bow step ends at 9 s of the lesson.
    const pose = poseOf(mirrored(F2), 9 - (LESSON_2.flow?.from ?? Number.NaN));
    const world = forwardKinematics(STICK_PLUS_SKELETON, pose);
    const { leftPalm } = directionVectors(STICK_PLUS_SKELETON, world);
    const expected = {
      hands: { left: weightsOf({ settled: 1 }), right: weightsOf({ relaxed: 1 }) },
    };
    expect(maxHandDifference(pose, expected)).toBeLessThanOrEqual(1e-9);
    expect(
      seatOf(leftPalm, world.leftElbow.position, world.leftWrist.position),
    ).toBeGreaterThanOrEqual(0.7);
  });
});
