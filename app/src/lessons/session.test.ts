// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import type { Movement } from '../animation/types';
import { TEST_PLANTED } from '../movements/test-planted';
import { TEST_WAVE } from '../movements/test-wave';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { HandWeights, Pose, StickPlusJointName, WorldTransforms } from '../skeleton/types';
import {
  deepFreeze,
  distance,
  HANDS_H,
  maxHandDifference,
  maxPoseDifference,
  restPositions,
  weightsOf,
} from '../testing/helpers';
import { lessonFlow } from './flow';
import { SAMPLE_LESSON } from './sample-lesson';
import { createSession } from './session';
import type {
  Cue,
  Lesson,
  LessonSegment,
  PlannedSpan,
  Session,
  SessionEvent,
  SessionSnapshot,
} from './types';
import { validateLesson } from './validate';

type StickLesson = Lesson<StickPlusJointName>;
type StickSession = Session<StickPlusJointName>;
type StickPose = Pose<StickPlusJointName>;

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

/** `SHORT_LESSON` of the test design: a blend between repetitions early in a segment. */
const SHORT_LESSON: StickLesson = deepFreeze({
  id: 'short',
  title: 'Short',
  movement: TEST_PLANTED,
  segments: [
    { kind: 'explain', time: 0, duration: 1, cues: [] },
    { kind: 'demonstrate', from: 2, to: 3, speed: 2, repeat: 3, cues: [] },
  ],
});

const SAMPLE: StickLesson = deepFreeze(SAMPLE_LESSON);

/** The texts of the sample lesson's cues, by the letter the test design gives them. */
const TEXT = {
  A: 'Raise and lower the arms.',
  B: 'Watch the figure first.',
  C: 'Breathe in as the arms rise.',
  D: 'Keep the shoulders relaxed.',
  E: 'Breathe softly.',
  F: 'Follow the figure.',
  G: 'Breathe in, arms up.',
  H: 'Breathe out, arms down.',
  I: 'Stand still.',
} as const;

/** The sample lesson's cue table: the cue of activation 1, 2, ... and when it starts. */
const CUE_STARTS: readonly (readonly [keyof typeof TEXT, number])[] = [
  ['A', 0],
  ['B', 1.5],
  ['C', 5],
  ['D', 10],
  ['C', 14],
  ['D', 19],
  ['E', 21.5],
  ['F', 24],
  ['G', 26],
  ['H', 30],
  ['I', 34],
  ['F', 37],
  ['G', 39],
  ['H', 43],
  ['I', 47],
];

/** The movement's pose at movement time `t`. */
const P = (t: number, movement: Movement<StickPlusJointName> = TEST_PLANTED): StickPose =>
  evaluate(movement, STICK_PLUS_SKELETON, t);

const newSession = (lesson: StickLesson = SAMPLE): StickSession =>
  createSession(lesson, STICK_PLUS_SKELETON);

/** Advances by `seconds` of real time in one step. */
const advance = (session: StickSession, seconds: number): void => session.advance(seconds * 1000);

/** "At t": a new session, played and advanced `t` seconds in one step. */
function at(t: number, lesson: StickLesson = SAMPLE): StickSession {
  const session = newSession(lesson);
  session.play();
  advance(session, t);
  return session;
}

const snap = (session: StickSession): SessionSnapshot => session.getSnapshot();

/** Times agree within 1e-6 s. */
function expectTime(actual: number, expected: number, label = 'time'): void {
  expect(Math.abs(actual - expected), `${label}: ${actual}, not ${expected}`).toBeLessThanOrEqual(
    1e-6,
  );
}

function expectPose(actual: StickPose, expected: StickPose, label = 'pose'): void {
  expect(maxPoseDifference(actual, expected), label).toBeLessThanOrEqual(1e-6);
}

/** What a session tells its listeners from now on. */
function watch(session: StickSession): { changes: number; events: SessionEvent[] } {
  const seen = { changes: 0, events: [] as SessionEvent[] };
  session.subscribe(() => {
    seen.changes += 1;
  });
  session.onEvent((event) => seen.events.push(event));
  return seen;
}

/** Expects `call` to change nothing and to call no listener. */
function expectNothing(session: StickSession, call: () => void, label = 'call'): void {
  const snapshot = snap(session);
  const pose = session.getPose();
  const seen = watch(session);
  call();
  expect(snap(session), label).toBe(snapshot);
  expect(session.getPose(), label).toBe(pose);
  expect(seen, label).toEqual({ changes: 0, events: [] });
}

/** A cue start seen while stepping through a lesson. */
interface CueStart {
  readonly time: number;
  readonly text: string;
  readonly activation: number;
}

/** Plays a lesson to its end in 1 ms steps and records each new activation. */
function recordCues(lesson: StickLesson): CueStart[] {
  const session = newSession(lesson);
  const starts: CueStart[] = [];
  const record = (): void => {
    const { cue: active, time } = snap(session);
    if (active !== null && active.activation !== starts.at(-1)?.activation) {
      starts.push({ time, text: active.text, activation: active.activation });
    }
  };
  session.play();
  record();
  while (snap(session).state === 'playing') {
    session.advance(1);
    record();
  }
  return starts;
}

/** Expects the recorded starts with these activations to be the rows of the cue table. */
function expectSampleCues(starts: readonly CueStart[], activations: readonly number[]): void {
  for (const activation of activations) {
    const [letter, time] = CUE_STARTS[activation - 1];
    const start = starts.find((s) => s.activation === activation);
    expect(start?.text, `activation ${activation}`).toBe(TEXT[letter]);
    expectTime(start?.time ?? Number.NaN, time, `activation ${activation}`);
  }
}

type SpanRow = readonly [PlannedSpan['kind'], number, number, number, number];

/** Expects the spans to be `[kind, segment, repetition, start, duration]`, row by row. */
function expectSpans(spans: readonly PlannedSpan[], rows: readonly SpanRow[]): void {
  expect(spans.map((s) => [s.kind, s.segment, s.repetition])).toEqual(
    rows.map((row) => row.slice(0, 3)),
  );
  spans.forEach((span, i) => {
    expect(Math.abs(span.start - rows[i][3]), `span ${i} start`).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(span.duration - rows[i][4]), `span ${i} duration`).toBeLessThanOrEqual(1e-9);
  });
}

/** The start of every blend of a lesson's plan, each expected to last 1 s. */
function blendStarts(lesson: StickLesson): number[] {
  const blends = newSession(lesson).spans.filter((s) => s.kind === 'blend');
  for (const blend of blends) {
    expect(Math.abs(blend.duration - 1)).toBeLessThanOrEqual(1e-9);
  }
  return blends.map((s) => s.start);
}

// The three bounds of LESSON-4.2.

const REST = restPositions(STICK_PLUS_SKELETON);

/** The worst of each bound over a run of consecutive samples, metres. */
function boundsOfSamples() {
  const worst = { samples: 0, jump: 0, bone: 0, ankle: 0 };
  let previous: WorldTransforms<StickPlusJointName> | null = null;
  return {
    worst,
    add(pose: StickPose): void {
      const world = forwardKinematics(STICK_PLUS_SKELETON, pose);
      for (const { name, parent, offset } of STICK_PLUS_SKELETON.joints) {
        const { position } = world[name];
        if (previous !== null) {
          worst.jump = Math.max(worst.jump, distance(previous[name].position, position));
        }
        if (parent !== null) {
          const length = distance(world[parent].position, position);
          const rest = Math.hypot(offset.x, offset.y, offset.z);
          worst.bone = Math.max(worst.bone, Math.abs(length - rest));
        }
      }
      for (const ankle of ['leftAnkle', 'rightAnkle'] as const) {
        worst.ankle = Math.max(worst.ankle, distance(world[ankle].position, REST[ankle]));
      }
      worst.samples += 1;
      previous = world;
    },
  };
}

function expectWithinBounds(worst: ReturnType<typeof boundsOfSamples>['worst'], label: string) {
  expect(worst.jump, `${label}: largest move in 1 ms, m`).toBeLessThanOrEqual(0.002);
  expect(worst.bone, `${label}: largest bone length error, m`).toBeLessThanOrEqual(1e-6);
  expect(worst.ankle, `${label}: largest ankle error, m`).toBeLessThanOrEqual(1e-6);
}

describe('an invalid lesson', () => {
  it('LESSON-1.2: no session can be created from it', () => {
    /** The sample lesson with some fields of some segments replaced. */
    const sampleWith = (changes: Record<number, Record<string, unknown>>): StickLesson =>
      deepFreeze({
        ...SAMPLE,
        segments: SAMPLE.segments.map((s, i) => ({ ...s, ...changes[i] }) as LessonSegment),
      });
    const lessons: [string, StickLesson][] = [
      ['to equal to from', sampleWith({ 1: { to: 2 } })],
      ['to before from', sampleWith({ 1: { to: 1 } })],
      ['no segments', deepFreeze({ ...SAMPLE, segments: [] })],
      ['three problems', sampleWith({ 0: { time: 13 }, 1: { speed: 3 }, 2: { duration: 0 } })],
    ];
    for (const [label, lesson] of lessons) {
      const problems = validateLesson(lesson);
      expect(problems, label).not.toHaveLength(0);
      let thrown: unknown;
      try {
        newSession(lesson);
      } catch (error) {
        thrown = error;
      }
      expect(thrown, label).toBeInstanceOf(RangeError);
      for (const problem of problems) {
        expect((thrown as RangeError).message, label).toContain(problem);
      }
    }
  });
});

describe('a session with no input', () => {
  it('LESSON-2.1: plays every segment and repetition in order, then completes', () => {
    const session = newSession();
    const seen = watch(session);
    const visited: string[] = [];
    const record = (): void => {
      const { segment, repetition, blending } = snap(session);
      const key = `(${segment},${repetition},${blending ? 'yes' : 'no'})`;
      if (key !== visited.at(-1)) {
        visited.push(key);
      }
    };
    session.play();
    record();
    // 196 steps are the whole lesson; a few more would show a session that runs long.
    for (let i = 0; i < 200 && snap(session).state === 'playing'; i += 1) {
      session.advance(250);
      if (snap(session).state === 'playing') {
        record();
      }
    }

    expect(visited.join(' ')).toBe(
      '(0,0,no) (1,0,yes) (1,0,no) (1,1,yes) (1,1,no) (2,0,no) (3,0,yes) (3,0,no) (3,1,yes) (3,1,no)',
    );
    expect(seen.events).toEqual([{ type: 'completed', skipped: [] }]);
    expect(snap(session)).toMatchObject({ state: 'completed', cue: null });
    expectPose(session.getPose(), P(12));
  });

  it('LESSON-2.1: the same steps give the same snapshots', () => {
    const a = newSession();
    const b = newSession();
    a.play();
    b.play();
    for (let i = 0; i < 1600 && snap(a).state === 'playing'; i += 1) {
      const step = i % 3 === 0 ? 16.7 : 41;
      a.advance(step);
      b.advance(step);
      expect(snap(b), `step ${i}`).toEqual(snap(a));
    }
    expect(snap(a).state).toBe('completed');
  });

  it('LESSON-2.1: nothing happens before play', () => {
    const session = newSession();
    expectNothing(session, () => session.advance(1000));
    expect(snap(session).state).toBe('ready');
  });

  it('LESSON-2.1: play after the end starts again from the beginning', () => {
    const session = at(49);
    expect(snap(session).state).toBe('completed');
    expectNothing(session, () => session.advance(1000));

    session.play();
    expect(snap(session)).toMatchObject({
      state: 'playing',
      segment: 0,
      blending: false,
      skipped: [],
      cue: { text: TEXT.A, activation: 16 },
    });
    expectTime(snap(session).time, 0);
    expectPose(session.getPose(), P(0));

    advance(session, 48.9);
    expect(snap(session).state).toBe('playing');
    advance(session, 0.1);
    expect(snap(session).state).toBe('completed');
    expectTime(snap(session).time, 49);
  });

  it('LESSON-2.1: completed is emitted after the snapshot changed and was announced', () => {
    const session = at(48);
    const order: string[] = [];
    session.onEvent((event) => order.push(`${event.type} in ${snap(session).state}`));
    session.subscribe(() => order.push('changed'));
    advance(session, 1);
    expect(order).toEqual(['changed', 'completed in completed']);
  });

  it('LESSON-2.1: a step of 0, less or not a number changes nothing', () => {
    const session = at(5);
    for (const step of [0, -5, Number.NaN]) {
      expectNothing(session, () => session.advance(step), `advance(${step})`);
    }
  });
});

describe('the total time', () => {
  it('LESSON-2.2: the plan is reported before the session plays', () => {
    const sample = newSession();
    expectSpans(sample.spans, [
      ['explain', 0, 0, 0, 3],
      ['blend', 1, 0, 3, 1],
      ['demonstrate', 1, 0, 4, 8],
      ['blend', 1, 1, 12, 1],
      ['demonstrate', 1, 1, 13, 8],
      ['hold', 2, 0, 21, 2],
      ['blend', 3, 0, 23, 1],
      ['practise', 3, 0, 24, 12],
      ['blend', 3, 1, 36, 1],
      ['practise', 3, 1, 37, 12],
    ]);
    expectTime(sample.totalDuration, 49);

    const wave = newSession(WAVE_LESSON);
    expectSpans(wave.spans, [
      ['explain', 0, 0, 0, 2],
      ['practise', 1, 0, 2, 4],
      ['practise', 1, 1, 6, 4],
      ['blend', 2, 0, 10, 1],
      ['demonstrate', 2, 0, 11, 1],
      ['demonstrate', 2, 1, 12, 1],
      ['demonstrate', 2, 2, 13, 1],
      ['hold', 3, 0, 14, 1.5],
    ]);
    expectTime(wave.totalDuration, 15.5);
  });

  it.each([
    [1, 49_000],
    [1000 / 60, 2940],
    [250, 196],
    [49_000, 1],
  ])('LESSON-2.2: it takes 49 s in steps of %s ms', (stepMs, steps) => {
    const session = newSession();
    const seen = watch(session);
    session.play();
    for (let i = 1; i < steps; i += 1) {
      session.advance(stepMs);
    }
    expect(snap(session).state).toBe('playing');
    session.advance(stepMs);
    expect(snap(session).state).toBe('completed');
    expectTime(snap(session).time, 49);
    expect(seen.events).toHaveLength(1);
  });

  it('LESSON-2.2: a step longer than the lesson ends it once', () => {
    const session = newSession();
    session.play();
    const calls = [0, 0];
    session.subscribe(() => {
      calls[0] += 1;
    });
    session.subscribe(() => {
      calls[1] += 1;
    });
    const seen = watch(session);
    session.advance(60_000);
    expect(snap(session).state).toBe('completed');
    expectTime(snap(session).time, 49);
    expect(seen.events).toHaveLength(1);
    expect(calls).toEqual([1, 1]);
  });

  it.each([
    [1, 1000],
    [1000 / 60, 60],
    [250, 4],
  ])('LESSON-2.2: steps of %s ms give the state of one long step', (stepMs, perSecond) => {
    const session = newSession();
    session.play();
    for (let t = 1; t <= 48; t += 1) {
      for (let i = 0; i < perSecond; i += 1) {
        session.advance(stepMs);
      }
      const whole = at(t);
      const stepped = snap(session);
      const { state, segment, repetition, blending, cue: active, skipped } = snap(whole);
      expect(stepped, `at ${t}`).toMatchObject({
        state,
        segment,
        repetition,
        blending,
        cue: active,
        skipped,
      });
      expectTime(stepped.time, snap(whole).time, `time at ${t}`);
      expectTime(stepped.segmentTime, snap(whole).segmentTime, `segmentTime at ${t}`);
      expectPose(session.getPose(), whole.getPose(), `pose at ${t}`);
    }
  });
});

describe('cues with the movement', () => {
  it('LESSON-3.1: cues start at their movement time, on every repetition and speed', () => {
    expectSampleCues(recordCues(SAMPLE), [3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15]);
  });

  it('LESSON-3.1: the active cue has its text, breath, speak flag and activation', () => {
    expect(snap(at(5)).cue).toEqual({ text: TEXT.C, breath: 'in', speak: true, activation: 3 });
  });

  it('LESSON-3.1: cues follow a demonstrate at speed 2, and a lone cue starts again', () => {
    const starts = recordCues(WAVE_LESSON);
    expect(starts.map((s) => s.activation)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    [3, 7, 11, 11.5, 12, 12.5, 13, 13.5, 14.5].forEach((time, i) => {
      expectTime(starts[i].time, time, `activation ${i + 1}`);
    });
    for (const [t, activation] of [
      [3, 1],
      [6.999, 1],
      [7, 2],
    ]) {
      expect(snap(at(t, WAVE_LESSON)).cue, `at ${t}`).toMatchObject({
        text: 'Wave along.',
        activation,
      });
    }
  });

  it('LESSON-3.1: cues passed by a large step count', () => {
    expect(snap(at(48)).cue).toMatchObject({ text: TEXT.I, activation: 15 });
  });
});

describe('cues with a still figure', () => {
  it('LESSON-3.2: cues start after their seconds in an explain or hold', () => {
    expectSampleCues(recordCues(SAMPLE), [1, 2, 7]);
  });

  it('LESSON-3.2: the second cue starts at 1.5 s, not before', () => {
    expect(snap(at(1.499)).cue).toMatchObject({ text: TEXT.A });
    expect(snap(at(1.5)).cue).toMatchObject({ text: TEXT.B, speak: false });
  });

  it('LESSON-3.2: a cue at 0 starts on play', () => {
    const session = newSession();
    expect(snap(session).cue).toBeNull();
    session.play();
    expect(snap(session).cue).toMatchObject({ text: TEXT.A, activation: 1 });
  });
});

describe('how long a cue lasts', () => {
  it.each([
    [10, 13.999, TEXT.D, 4],
    [34, 36.999, TEXT.I, 11],
  ])(
    'LESSON-3.3: from %s s to %s s one cue stays through the blend',
    (from, to, text, activation) => {
      const session = at(from);
      const check = (): void => {
        expect(snap(session).cue, `at ${snap(session).time}`).toMatchObject({ text, activation });
      };
      check();
      while (snap(session).time + 0.25 <= to) {
        advance(session, 0.25);
        check();
      }
      advance(session, to - snap(session).time);
      expectTime(snap(session).time, to);
      check();
    },
  );

  it('LESSON-3.3: no cue in the blend into the next segment', () => {
    expect(snap(at(2.999)).cue).toMatchObject({ text: TEXT.B });
    for (const t of [3, 3.5, 4, 4.999]) {
      expect(snap(at(t)).cue, `at ${t}`).toBeNull();
    }
  });

  it('LESSON-3.3: a cue ends with its segment, also without a blend', () => {
    expect(snap(at(20.999)).cue).toMatchObject({ text: TEXT.D, activation: 6 });
    expect(snap(at(21)).cue).toBeNull();
    expect(snap(at(21.499)).cue).toBeNull();
  });

  it('LESSON-3.3: the next segment starts its first cue after its blend', () => {
    expect(snap(at(23)).cue).toBeNull();
    expect(snap(at(23.999)).cue).toBeNull();
    expect(snap(at(24)).cue).toMatchObject({ text: TEXT.F });
  });
});

describe('blends', () => {
  it('LESSON-4.1: blends only where the sample lesson changes pose', () => {
    const starts = blendStarts(SAMPLE);
    expect(starts).toHaveLength(4);
    [3, 12, 23, 36].forEach((start, i) => {
      expectTime(starts[i], start, `blend ${i}`);
    });
  });

  it('LESSON-4.1: no blend between equal poses of the wave lesson', () => {
    const starts = blendStarts(WAVE_LESSON);
    expect(starts).toHaveLength(1);
    expectTime(starts[0], 10);
  });

  it('LESSON-4.2: the figure never jumps across the sample lesson boundaries', () => {
    let samples = 0;
    for (const [from, to] of [
      [2.95, 4.05],
      [11.95, 13.05],
      [20.95, 21.05],
      [22.95, 24.05],
      [35.95, 37.05],
    ]) {
      const session = at(from);
      const bounds = boundsOfSamples();
      bounds.add(session.getPose());
      for (let i = Math.round((to - from) * 1000); i > 0; i -= 1) {
        session.advance(1);
        bounds.add(session.getPose());
      }
      expectWithinBounds(bounds.worst, `${from} to ${to}`);
      samples += bounds.worst.samples;
    }
    expect(samples).toBe(4505);
  });

  it.each([
    ['next', 8],
    ['next', 3.5],
    ['back', 19.5],
    ['back', 30],
  ] as const)('LESSON-4.2: the figure never jumps after %s at %s s', (call, t) => {
    const session = at(t);
    const before = session.getPose();
    session[call]();
    const after = session.getPose();
    expectPose(after, before, 'the pose across the call');
    const bounds = boundsOfSamples();
    bounds.add(before);
    bounds.add(after);
    for (let i = 0; i < 1050; i += 1) {
      session.advance(1);
      bounds.add(session.getPose());
    }
    expect(bounds.worst.samples).toBe(1052);
    expectWithinBounds(bounds.worst, `${call} at ${t}`);
  });
});

describe('pause and resume', () => {
  /** At 10.5, paused. */
  function paused(): StickSession {
    const session = at(10.5);
    session.pause();
    return session;
  }

  it('LESSON-5.1: pause freezes the time, the pose and the cue', () => {
    const session = paused();
    expectNothing(session, () => session.advance(5000));
    expect(snap(session)).toMatchObject({
      state: 'paused',
      cue: { text: TEXT.D, activation: 4 },
    });
    expectTime(snap(session).time, 10.5);
    expectPose(session.getPose(), P(5.25));
  });

  it('LESSON-5.1: resume continues from the same point', () => {
    const session = paused();
    advance(session, 5);
    session.play();
    advance(session, 0.5);
    expect(snap(session)).toMatchObject({
      state: 'playing',
      cue: { text: TEXT.D, activation: 4 },
    });
    expectTime(snap(session).time, 11);
    expectTime(snap(session).segmentTime, 7, 'segmentTime');

    advance(session, 37.9);
    expect(snap(session).state).toBe('playing');
    advance(session, 0.1);
    expect(snap(session).state).toBe('completed');
    expectTime(snap(session).time, 49);
  });

  it('LESSON-5.1: a paused blend resumes where it was', () => {
    const session = at(3.5);
    session.pause();
    advance(session, 5);
    session.play();
    advance(session, 0.5);
    expect(snap(session)).toMatchObject({ segment: 1, blending: false });
    expectTime(snap(session).time, 4);
    expectPose(session.getPose(), P(2));
  });

  it('LESSON-5.1: pause outside playing and play while playing change nothing', () => {
    const ready = newSession();
    expectNothing(ready, () => ready.pause(), 'pause in ready');
    const held = paused();
    expectNothing(held, () => held.pause(), 'pause in paused');
    const done = at(49);
    expectNothing(done, () => done.pause(), 'pause in completed');
    const playing = at(5);
    expectNothing(playing, () => playing.play(), 'play while playing');
  });
});

describe('next', () => {
  it('LESSON-6.1: goes to the next segment through a blend and records the skip', () => {
    const session = at(1);
    session.next();
    expect(snap(session)).toMatchObject({
      segment: 1,
      blending: true,
      cue: null,
      skipped: [0],
    });
    expectTime(snap(session).segmentTime, 0, 'segmentTime');
    expectTime(snap(session).time, 1);
    advance(session, 1);
    expect(snap(session).blending).toBe(false);
    expectPose(session.getPose(), P(2));
  });

  it('LESSON-6.1: blends from the pose on screen where the plan has no blend', () => {
    const session = at(8);
    session.next();
    expect(snap(session)).toMatchObject({ segment: 2, blending: true, skipped: [1] });
    expectPose(session.getPose(), P(4), 'pose right after next');
    advance(session, 1);
    expectPose(session.getPose(), P(6), 'pose after the blend');

    advance(session, 27.9);
    expect(snap(session).state).toBe('playing');
    advance(session, 0.1);
    expect(snap(session)).toMatchObject({ state: 'completed', skipped: [1] });
    expectTime(snap(session).time, 37);
  });

  it('LESSON-6.1: goes there at once when the poses are equal', () => {
    const session = at(1, WAVE_LESSON);
    session.next();
    expect(snap(session)).toMatchObject({ segment: 1, blending: false, skipped: [0] });
    expectTime(snap(session).segmentTime, 0, 'segmentTime');
    advance(session, 0.999);
    expect(snap(session).cue).toBeNull();
    advance(session, 0.001);
    expect(snap(session).cue).toMatchObject({ text: 'Wave along.' });
    expectTime(snap(session).time, 2);
  });

  it('LESSON-6.1: in a blend it skips the segment that blend leads into', () => {
    const session = at(3.5);
    const pose = session.getPose();
    session.next();
    expect(snap(session)).toMatchObject({ segment: 2, blending: true, skipped: [1] });
    expectPose(session.getPose(), pose);
    advance(session, 28.9);
    expect(snap(session).state).toBe('playing');
    advance(session, 0.1);
    expect(snap(session).state).toBe('completed');
    expectTime(snap(session).time, 32.5);
  });

  it('LESSON-6.1: twice skips two segments', () => {
    const session = at(1);
    session.next();
    session.next();
    expect(snap(session)).toMatchObject({ segment: 2, blending: true, skipped: [0, 1] });
    expectPose(session.getPose(), P(0));
  });

  it('LESSON-6.1: while paused it moves and stays paused', () => {
    const session = at(8);
    session.pause();
    session.next();
    const moved = { state: 'paused', segment: 2, blending: true, skipped: [1] };
    expect(snap(session)).toMatchObject(moved);
    expectNothing(session, () => session.advance(1000));
    session.play();
    advance(session, 1);
    expect(snap(session)).toMatchObject({ state: 'playing', blending: false });
    expectTime(snap(session).time, 9);
    expectPose(session.getPose(), P(6));
  });

  it('LESSON-6.1: next before the session starts changes nothing', () => {
    const session = newSession();
    expectNothing(session, () => session.next());
  });
});

describe('next on the last segment', () => {
  it('LESSON-6.2: completes, listing the segment as skipped', () => {
    const session = at(40);
    const seen = watch(session);
    session.next();
    expect(seen.events).toEqual([{ type: 'completed', skipped: [3] }]);
    expect(snap(session)).toMatchObject({
      state: 'completed',
      segment: 3,
      blending: false,
      cue: null,
    });
    expectTime(snap(session).time, 40);
    expectPose(session.getPose(), P(3));
  });

  it.each([
    ['in the blend into it', 23.5, false],
    ['while paused', 40, true],
  ])('LESSON-6.2: completes %s', (_label, t, pause) => {
    const session = at(t);
    if (pause) {
      session.pause();
    }
    const pose = session.getPose();
    const seen = watch(session);
    session.next();
    expect(seen.events).toEqual([{ type: 'completed', skipped: [3] }]);
    expect(snap(session).state).toBe('completed');
    expectPose(session.getPose(), pose);
  });

  it('LESSON-6.2: next four times from the start skips every segment', () => {
    const session = at(0);
    const seen = watch(session);
    for (let i = 0; i < 4; i += 1) {
      session.next();
    }
    expect(seen.events).toEqual([{ type: 'completed', skipped: [0, 1, 2, 3] }]);
    expectTime(snap(session).time, 0);
  });

  it('LESSON-6.2: next and back after the end change nothing', () => {
    const session = at(49);
    expectNothing(session, () => session.next(), 'next');
    expectNothing(session, () => session.back(), 'back');
  });
});

/** Goes back and expects a blend into `segment` from the pose on screen. */
function expectBackThroughBlend(session: StickSession, segment: number, label = 'back'): void {
  const pose = session.getPose();
  session.back();
  expect(snap(session), label).toMatchObject({ segment, repetition: 0, blending: true });
  expectPose(session.getPose(), pose, `${label}: the pose right after`);
}

describe('back early in a segment', () => {
  it('LESSON-7.1: under 2 s in, goes to the start of the previous segment', () => {
    const session = at(5.999);
    expectBackThroughBlend(session, 0);
    expect(snap(session).cue).toBeNull();
    advance(session, 1);
    expect(snap(session).blending).toBe(false);
    expectTime(snap(session).segmentTime, 0, 'segmentTime');
    expectPose(session.getPose(), P(0));
    expect(snap(session).cue).toMatchObject({ text: TEXT.A, activation: 4 });
  });

  it('LESSON-7.1: in the blend into a segment, goes to the segment before', () => {
    expectBackThroughBlend(at(3.5), 0);
  });

  it('LESSON-7.1: at the start of a segment, goes back to repetition 0 of the one before', () => {
    const session = at(21);
    expectPose(session.getPose(), P(6), 'pose before back');
    expectBackThroughBlend(session, 1);
    advance(session, 1);
    expectPose(session.getPose(), P(2));
  });

  it('LESSON-7.1: goes there at once when the poses are equal', () => {
    const session = at(2, WAVE_LESSON);
    session.back();
    expect(snap(session)).toMatchObject({ segment: 0, blending: false });
  });

  it('LESSON-7.1: while paused it moves and stays paused', () => {
    const session = at(5);
    session.pause();
    session.back();
    expect(snap(session)).toMatchObject({ state: 'paused', segment: 0, blending: true });
    session.play();
    advance(session, 1);
    expect(snap(session)).toMatchObject({ state: 'playing', blending: false });
    expectTime(snap(session).time, 6);
  });

  it('LESSON-7.1: in an early blend between repetitions, goes to the segment before', () => {
    const session = at(3, SHORT_LESSON);
    session.back();
    expect(snap(session).segment).toBe(0);
  });
});

describe('back later in a segment', () => {
  /** `session` is 2 s into the demonstrate: back restarts it. */
  function expectRestart(session: StickSession): void {
    expectPose(session.getPose(), P(3), 'pose before back');
    expectBackThroughBlend(session, 1);
    advance(session, 1);
    expectTime(snap(session).segmentTime, 0, 'segmentTime');
    expectPose(session.getPose(), P(2));
    expect(snap(session).skipped).toEqual([]);
  }

  it('LESSON-7.2: at exactly 2 s in, restarts the segment', () => {
    expectRestart(at(6));
  });

  it('LESSON-7.2: rounding over many steps does not change the choice', () => {
    const session = at(4);
    for (let i = 0; i < 120; i += 1) {
      session.advance(1000 / 60);
    }
    expectRestart(session);
  });

  it.each([
    [1, 2],
    [2.5, 3],
  ])('LESSON-7.2: at %s s, in the first segment, restarts it', (t, activation) => {
    const session = at(t);
    session.back();
    expect(snap(session)).toMatchObject({
      segment: 0,
      blending: false,
      cue: { text: TEXT.A, activation },
    });
    expectTime(snap(session).segmentTime, 0, 'segmentTime');
    expectTime(snap(session).time, t);
  });

  it.each([
    ['the blend between repetitions', SAMPLE, 12.5],
    ['the second repetition', SAMPLE, 15],
    ['a late blend between repetitions', SHORT_LESSON, 4.5],
  ])('LESSON-7.2: in %s, restarts the segment at its first repetition', (label, lesson, t) => {
    expectBackThroughBlend(at(t, lesson), 1, label);
  });

  it('LESSON-7.2: a second press in the blend of a restart goes to the segment before', () => {
    const session = at(8);
    expectBackThroughBlend(session, 1, 'first press');
    expectBackThroughBlend(session, 0, 'second press');
  });

  it('LESSON-7.2: a second press in the blend into the first segment starts that blend again', () => {
    const session = at(5.999);
    session.back();
    advance(session, 0.5);
    expectBackThroughBlend(session, 0);
    advance(session, 0.999);
    expect(snap(session).blending).toBe(true);
    advance(session, 0.001);
    expect(snap(session)).toMatchObject({ segment: 0, blending: false });
  });

  it('LESSON-7.2: while paused, a restart without a blend shows its first cue at once', () => {
    const session = at(1);
    session.pause();
    session.back();
    expect(snap(session)).toMatchObject({
      state: 'paused',
      segment: 0,
      blending: false,
      cue: { text: TEXT.A, activation: 2 },
    });
    session.play();
    expect(snap(session).cue).toMatchObject({ text: TEXT.A, activation: 2 });
  });

  it('LESSON-7.2: back before the session starts changes nothing', () => {
    const session = newSession();
    expectNothing(session, () => session.back());
  });
});

describe('a replayed segment', () => {
  /** Plays `session`, at `time` now, to the end of the lesson, expected at `end`. */
  function expectEnd(session: StickSession, end: number, skipped: number[]): void {
    const seen = watch(session);
    advance(session, end - snap(session).time - 0.1);
    expect(snap(session).state).toBe('playing');
    advance(session, 0.1);
    expectTime(snap(session).time, end);
    expect(seen.events).toEqual([{ type: 'completed', skipped }]);
    expect(snap(session)).toMatchObject({ state: 'completed', skipped });
  }

  /** Skips segments 0 and 1, then goes back to 1. */
  function backAfterTwoSkips(): StickSession {
    const session = at(1);
    session.next();
    session.next();
    advance(session, 1);
    session.back();
    return session;
  }

  it('LESSON-7.3: is not listed as skipped when it plays to its end', () => {
    const session = at(1);
    session.next();
    advance(session, 2);
    expectTime(snap(session).segmentTime, 1, 'segmentTime');
    session.back();
    expect(snap(session)).toMatchObject({ segment: 0, skipped: [] });
    expectEnd(session, 53, []);
  });

  it('LESSON-7.3: only the segment gone back to leaves the skipped list', () => {
    const session = backAfterTwoSkips();
    expect(snap(session)).toMatchObject({ segment: 1, skipped: [0] });
    expectEnd(session, 48, [0]);
  });

  it('LESSON-7.3: skipping it again lists it again', () => {
    const session = backAfterTwoSkips();
    session.next();
    expect(snap(session).skipped).toEqual([0, 1]);
  });
});

describe('exit', () => {
  /** The snapshot of a session that has not started. */
  const READY = {
    state: 'ready',
    time: 0,
    segment: 0,
    repetition: 0,
    segmentTime: 0,
    blending: false,
    cue: null,
    skipped: [],
  };

  it('LESSON-8.1: stops the session, returns to the start and emits exited', () => {
    const session = at(10.5);
    const seen = watch(session);
    session.exit();
    expect(seen.events).toEqual([{ type: 'exited', segment: 1 }]);
    expect(snap(session)).toEqual(READY);
    expectPose(session.getPose(), P(0));
    expectNothing(session, () => session.advance(60_000));
    expect(seen.events).toHaveLength(1);
  });

  it.each([
    ['in the blend into the segment', 3.5, false],
    ['while paused', 10.5, true],
  ])('LESSON-8.1: exit %s reports that segment', (_label, t, pause) => {
    const session = at(t);
    if (pause) {
      session.pause();
    }
    const seen = watch(session);
    session.exit();
    expect(seen.events).toEqual([{ type: 'exited', segment: 1 }]);
    expect(snap(session).state).toBe('ready');
  });

  it('LESSON-8.1: the next run starts over with nothing skipped', () => {
    const session = at(1);
    session.next();
    session.exit();
    expect(snap(session).skipped).toEqual([]);
    session.play();
    expectTime(snap(session).time, 0);
    advance(session, 48.9);
    expect(snap(session).state).toBe('playing');
    advance(session, 0.1);
    expect(snap(session)).toMatchObject({ state: 'completed', skipped: [] });
    expectTime(snap(session).time, 49);
  });

  it('LESSON-8.1: emits nothing before the session starts or after it completed', () => {
    const ready = newSession();
    expectNothing(ready, () => ready.exit(), 'exit in ready');
    const done = at(49);
    const seen = watch(done);
    done.exit();
    expect(seen.events).toEqual([]);
    expect(snap(done)).toEqual(READY);
  });
});

/** `TURN_LESSON` of the test design of #59: two turns that touch, in two repetitions. */
const TURN_LESSON: StickLesson = deepFreeze({
  id: 'turn',
  title: 'Turn',
  movement: TEST_PLANTED,
  segments: [
    {
      kind: 'demonstrate',
      from: 2,
      to: 6,
      speed: 0.5,
      repeat: 2,
      cues: [],
      turns: [
        { from: 2, to: 3, angle: -45 },
        { from: 3, to: 4, angle: 90 },
      ],
    },
  ],
});

describe('the angle asked for', () => {
  it('LESSON-11.1: the sample lesson asks for 30 degrees during its turn, else 0', () => {
    expect(newSession().getTurn(), 'ready').toBe(0);
    for (const [t, angle] of [
      [1, 0],
      [10, 0],
      [22, 0],
      [25.999, 0],
      [26, 30],
      [31.999, 30],
      [32, 0],
      [39, 30],
      [44.999, 30],
      [45, 0],
      [49, 0],
    ]) {
      expect(at(t).getTurn(), `at ${t}`).toBe(angle);
    }
  });

  it('LESSON-11.1: the turn starts on time also after many small steps', () => {
    const session = newSession();
    session.play();
    for (let i = 0; i < 260; i += 1) {
      session.advance(100);
    }
    expect(session.getTurn()).toBe(30);
  });

  it('LESSON-11.1: turns are on every repetition, at its speed, and not in a blend', () => {
    for (const [t, angle] of [
      [0, -45],
      [1.999, -45],
      [2, 90],
      [4, 0],
      [8.5, 0],
      [9, -45],
      [11, 90],
      [13, 0],
    ]) {
      expect(at(t, TURN_LESSON).getTurn(), `at ${t}`).toBe(angle);
    }
  });

  it('LESSON-11.1: the angle is that of the position, also while paused', () => {
    const session = at(28);
    expect(session.getTurn(), 'playing').toBe(30);
    expectNothing(session, () => session.getTurn(), 'getTurn');
    session.pause();
    expect(session.getTurn(), 'paused').toBe(30);
    session.back();
    expect(session.getTurn(), 'after back').toBe(0);
    session.next();
    expect(session.getTurn(), 'after next').toBe(0);
    session.exit();
    expect(session.getTurn(), 'after exit').toBe(0);
  });
});

describe('a segment with its own movement', () => {
  const F1 = lessonFlow('1', '1') as StickLesson;
  const [taught, mirrored] = F1.segments
    .filter((segment) => segment.kind === 'demonstrate')
    .map((segment) => segment.movement as Movement<StickPlusJointName>);
  const same = (actual: StickPose, expected: StickPose, tolerance = 1e-6) =>
    expect(maxPoseDifference(actual, expected)).toBeLessThanOrEqual(tolerance);

  it('LESSON-1.4 d: plays it for as long as it lasts, and the other segments the lesson movement', () => {
    const lesson: StickLesson = deepFreeze({
      id: 'own',
      title: 'Own',
      movement: TEST_PLANTED,
      segments: [
        { kind: 'hold', time: 0, duration: 2, cues: [] },
        { kind: 'practise', movement: TEST_WAVE, repeat: 1, cues: [] },
      ],
    });
    const practise = newSession(lesson).spans.find((span) => span.kind === 'practise');
    if (practise === undefined) {
      throw new Error('no practise span');
    }

    expect(practise.duration).toBe(4);
    same(at(practise.start + 1, lesson).getPose(), P(1, TEST_WAVE), 1e-9);
    same(at(1, lesson).getPose(), P(0), 1e-9);
  });

  it('LESSON-1.4 e: a mirrored round plays the mirrored movement, and Back blends to the taught one', () => {
    same(at(27.2, F1).getPose(), P(1, mirrored), 1e-9);

    const session = at(25, F1);
    expect(snap(session).blending).toBe(true);
    session.back();
    expect(snap(session)).toMatchObject({ segment: 1, blending: true });
    for (let ms = 0; ms < 20_000 && snap(session).blending; ms += 1) {
      session.advance(1);
    }
    expect(snap(session)).toMatchObject({ segment: 1, blending: false });
    // At most 1 ms into the round, which starts at rest.
    same(session.getPose(), P(0, taught), 1e-4);
  });

  it('LESSON-1.4 f: a span of a lesson without labels has no label key', () => {
    const { spans } = newSession();
    expect(spans.length).toBeGreaterThan(0);
    expect(spans.filter((span) => 'label' in span)).toEqual([]);
  });
});

/** Three holds of movement H: at 0, 4 and 2 s of it, with a blend of 1 s between them. */
const HANDS_LESSON: StickLesson = deepFreeze({
  id: 'hands',
  title: 'Hands',
  movement: HANDS_H,
  segments: [
    { kind: 'hold', time: 0, duration: 2, cues: [] },
    { kind: 'hold', time: 4, duration: 3, cues: [] },
    { kind: 'hold', time: 2, duration: 2, cues: [] },
  ],
});

describe('the hands while the figure steps between poses', () => {
  const expectHands = (
    session: StickSession,
    left: Partial<HandWeights>,
    right: Partial<HandWeights>,
    label: string,
  ): void => {
    const expected = { hands: { left: weightsOf(left), right: weightsOf(right) } };
    expect(maxHandDifference(session.getPose(), expected), label).toBeLessThanOrEqual(1e-9);
  };

  /** Half way through the blend from the first hold to the second. */
  const inBlend = (): StickSession => at(2.5, HANDS_LESSON);

  const halfWay = (session: StickSession): void => {
    expectHands(session, { relaxed: 0.5, hook: 0.5 }, { fist: 0.5, hook: 0.5 }, 'at 2.5 s');
  };

  it('FIGURE-22.5 i: a blend between holds goes through the shapes between them', () => {
    const session = inBlend();
    expect(snap(session).blending).toBe(true);
    halfWay(session);
    advance(session, 0.5);
    expectHands(session, { hook: 1 }, { hook: 1 }, 'at 3 s');
  });

  it('FIGURE-22.5 j: pause holds the shapes, and play goes on from them', () => {
    const session = inBlend();
    session.pause();
    const paused = session.getPose();
    advance(session, 5);
    expect(session.getPose()).toEqual(paused);
    halfWay(session);
    session.play();
    advance(session, 0.5);
    expectHands(session, { hook: 1 }, { hook: 1 }, 'after play');
  });

  it('FIGURE-22.5 k: next changes the hands gradually from those on screen', () => {
    const session = inBlend();
    session.next();
    halfWay(session);
    advance(session, 0.5);
    expectHands(
      session,
      { relaxed: 0.25, hook: 0.25, settled: 0.5 },
      { fist: 0.5, hook: 0.5 },
      'half way',
    );
    advance(session, 0.5);
    expectHands(session, { settled: 1 }, { fist: 0.5, hook: 0.5 }, 'after 1 s');
  });

  it('FIGURE-22.5 l: back changes the hands gradually from those on screen', () => {
    const session = inBlend();
    session.back();
    expect(snap(session).segment).toBe(0);
    halfWay(session);
    advance(session, 0.5);
    expectHands(session, { relaxed: 0.75, hook: 0.25 }, { fist: 0.75, hook: 0.25 }, 'half way');
    advance(session, 0.5);
    expectHands(session, { relaxed: 1 }, { fist: 1 }, 'after 1 s');
  });

  it('FIGURE-22.5 m: back later in a hold restarts it without a blend', () => {
    const session = at(5.5, HANDS_LESSON);
    session.back();
    expect(snap(session)).toMatchObject({ segment: 1, blending: false });
    expectHands(session, { hook: 1 }, { hook: 1 }, 'at the press');
  });

  it('FIGURE-22.5 n: in steps of 1 ms no hand jumps, also not at a press', () => {
    const presses: readonly (readonly [string, (session: StickSession) => void])[] = [
      ['none', () => {}],
      ['next', (session) => session.next()],
      ['back', (session) => session.back()],
    ];
    for (const [name, press] of presses) {
      const session = newSession(HANDS_LESSON);
      session.play();
      let previous = session.getPose();
      let largest = 0;
      const look = (): void => {
        const pose = session.getPose();
        largest = Math.max(largest, maxHandDifference(previous, pose));
        previous = pose;
      };
      for (let ms = 1; ms <= 4000; ms += 1) {
        session.advance(1);
        look();
        if (ms === 2500) {
          press(session);
          look();
        }
      }
      expect(largest, name).toBeLessThanOrEqual(0.0016);
      expect(largest, name).toBeGreaterThan(0.001);
    }
  });
});
