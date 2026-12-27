// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluate } from '../animation/evaluate';
import { quatRotate } from '../math/quat';
import { TEST_STEPS } from '../movements/test-steps';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import {
  type Pose,
  STICK_PLUS_JOINTS,
  type StickPlusJointName,
  type Vec3,
  type WorldTransforms,
} from '../skeleton/types';
import { deepFreeze, distance, maxPoseDifference } from '../testing/helpers';
import { createSession } from './session';
import type { Lesson, PlannedSpan, Session, SessionEvent, SessionSnapshot } from './types';

type J = StickPlusJointName;
type Side = 'left' | 'right';
type StickPose = Pose<J>;
type StickSession = Session<J>;

const SKELETON = STICK_PLUS_SKELETON;
const SIDES: readonly Side[] = ['left', 'right'];
const TIMEOUT_MS = 60_000;

const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');

/** `STEPS_LESSON` of the test design. */
const STEPS_LESSON: Lesson<J> = deepFreeze({
  id: 'steps',
  title: 'Steps',
  movement: TEST_STEPS,
  segments: [
    { kind: 'explain', time: 0, duration: 1, cues: [] },
    { kind: 'demonstrate', from: 0, to: 4, speed: 2, repeat: 2, cues: [] },
    { kind: 'hold', time: 4, duration: 1, cues: [] },
    { kind: 'hold', time: 5, duration: 1, cues: [] },
    { kind: 'practise', repeat: 2, cues: [] },
  ],
});

type SpanRow = readonly [PlannedSpan['kind'], number, number, number, number];

/** The plan of the test design: `[kind, segment, repetition, start, duration]`. */
const PLAN: readonly SpanRow[] = [
  ['explain', 0, 0, 0, 1],
  ['demonstrate', 1, 0, 1, 2],
  ['blend', 1, 1, 3, 2.2],
  ['demonstrate', 1, 1, 5.2, 2],
  ['hold', 2, 0, 7.2, 1],
  ['blend', 3, 0, 8.2, 1],
  ['hold', 3, 0, 9.2, 1],
  ['blend', 4, 0, 10.2, 2.2],
  ['practise', 4, 0, 12.4, 20],
  ['blend', 4, 1, 32.4, 5.4],
  ['practise', 4, 1, 37.8, 20],
];
const TOTAL = 57.8;

/** `P(t)` of the test design. */
const P = (t: number): StickPose => evaluate(TEST_STEPS, SKELETON, t);

// ---------------------------------------------------------------------------
// The session
// ---------------------------------------------------------------------------

const newSession = (): StickSession => createSession(STEPS_LESSON, SKELETON);

const advance = (session: StickSession, seconds: number): void => session.advance(seconds * 1000);

/** "At t": a new session, played and advanced `t` seconds in one step. */
function at(t: number): StickSession {
  const session = newSession();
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

/** Nothing else pressed, the session completes at `time`, not before. */
function expectEndsAt(session: StickSession, time: number): void {
  advance(session, time - snap(session).time - 0.001);
  expect(snap(session).state, `still playing before ${time}`).toBe('playing');
  advance(session, 0.001);
  expect(snap(session).state, `completed at ${time}`).toBe('completed');
  expectTime(snap(session).time, time, 'ends at');
}

// ---------------------------------------------------------------------------
// What is on screen
// ---------------------------------------------------------------------------

interface Frame {
  readonly pose: StickPose;
  readonly world: WorldTransforms<J>;
}

function frameOf(pose: StickPose): Frame {
  return { pose, world: forwardKinematics(SKELETON, pose) };
}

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

const POINTS = ['ankle', 'heel', 'toe'] as const;

function headingOf(world: WorldTransforms<J>, side: Side): number {
  const f = quatRotate(world[`${side}Ankle`].rotation, { x: 0, y: 0, z: 1 });
  return (Math.atan2(f.x, f.z) * 180) / Math.PI;
}

/** Whether the foot's heel and toe are both above the ground. */
function inTheAir(world: WorldTransforms<J>, side: Side): boolean {
  const { heel, toe } = pointsOf(world, side);
  return Math.min(heel.y, toe.y) > 1e-6;
}

/** `count` frames, 1 ms apart, from where the session is. */
function record(session: StickSession, count: number): Frame[] {
  const frames = [frameOf(session.getPose())];
  while (frames.length < count) {
    session.advance(1);
    frames.push(frameOf(session.getPose()));
  }
  return frames;
}

/** One listed step: the foot, and its start and end in seconds from the start of the blend. */
type Stride = readonly [Side, number, number];

const ONE_STEP: readonly Stride[] = [['left', 0.6, 1.6]];
const ONE_STEP_FROM_THE_AIR: readonly Stride[] = [['left', 0, 1.6]];
const THREE_STEPS: readonly Stride[] = [
  ['right', 0.6, 1.6],
  ['left', 2.2, 3.2],
  ['right', 3.8, 4.8],
];

/**
 * What is wrong with frames 1 ms apart, the first at `firstMs` milliseconds from
 * the start of the blend, against a walk: the jump bound; one foot at least on
 * the ground; during each step the other foot still, the stepping one off the
 * ground 0.5 s before it lands and flat on the ground when it has. With no
 * steps, both feet stand still throughout. The first violation of each check.
 */
function walkViolations(
  frames: readonly Frame[],
  firstMs: number,
  walk: readonly Stride[],
): string[] {
  const violations = new Map<string, string>();
  const report = (check: string, text: string): void => {
    if (!violations.has(check)) {
      violations.set(check, `${check}: ${text}`);
    }
  };
  const msOf = (i: number): number => firstMs + i;
  const lastMs = msOf(frames.length - 1);

  for (const [i, { world }] of frames.entries()) {
    if (i > 0) {
      for (const joint of STICK_PLUS_JOINTS) {
        const moved = distance(world[joint].position, frames[i - 1].world[joint].position);
        if (!(moved <= 0.002)) {
          report('jump', `${joint} moves ${moved} m at ${msOf(i)} ms`);
        }
      }
    }
    const lowest = Math.min(
      ...SIDES.flatMap((side) => {
        const { heel, toe } = pointsOf(world, side);
        return [heel.y, toe.y];
      }),
    );
    if (!(lowest <= 1e-6)) {
      report('ground', `both feet in the air, ${lowest} m up, at ${msOf(i)} ms`);
    }
  }

  const still = (side: Side, startMs: number, endMs: number): void => {
    const from = Math.max(0, startMs - firstMs);
    const to = Math.min(frames.length - 1, endMs - firstMs);
    const first = pointsOf(frames[from].world, side);
    for (let i = from; i <= to; i += 1) {
      const now = pointsOf(frames[i].world, side);
      for (const point of POINTS) {
        const off = distance(now[point], first[point]);
        if (!(off <= 0.001)) {
          report(
            `still ${side}`,
            `${point} moves ${off} m in ${startMs}-${endMs} at ${msOf(i)} ms`,
          );
        }
      }
    }
  };

  if (walk.length === 0) {
    for (const side of SIDES) {
      still(side, firstMs, lastMs);
    }
  }
  for (const [side, start, end] of walk) {
    const startMs = Math.round(start * 1000);
    const endMs = Math.round(end * 1000);
    if (endMs < firstMs) {
      continue;
    }
    if (endMs > lastMs) {
      report('walk', `the frames stop at ${lastMs} ms, before the step ending at ${endMs}`);
      continue;
    }
    still(other(side), startMs, endMs);
    const middle = endMs - 500 - firstMs;
    if (middle >= 0) {
      const { heel, toe } = pointsOf(frames[middle].world, side);
      if (!(Math.min(heel.y, toe.y) > 0.04)) {
        report(
          'lifted',
          `${side} only ${Math.min(heel.y, toe.y)} m up at ${endMs - 500} ms, in its step`,
        );
      }
    }
    const landed = pointsOf(frames[endMs - firstMs].world, side);
    if (!(Math.abs(landed.heel.y) <= 1e-6 && Math.abs(landed.toe.y) <= 1e-6)) {
      report(
        'lands',
        `${side} heel ${landed.heel.y}, toe ${landed.toe.y} at ${endMs} ms, its step's end`,
      );
    }
  }
  return [...violations.values()];
}

/** The foot stands flat at `[x, z, heading]`, within 1e-4 m and 1e-3 degrees. */
function expectStandsAt(
  world: WorldTransforms<J>,
  side: Side,
  [x, z, heading]: readonly [number, number, number],
): void {
  const { ankle } = pointsOf(world, side);
  expect(Math.hypot(ankle.x - x, ankle.z - z), `${side} place`).toBeLessThanOrEqual(1e-4);
  expect(Math.abs(ankle.y - 0.07), `${side} height`).toBeLessThanOrEqual(1e-6);
  expect(Math.abs(headingOf(world, side) - heading), `${side} heading`).toBeLessThanOrEqual(1e-3);
}

// ---------------------------------------------------------------------------
// The planned blends
// ---------------------------------------------------------------------------

interface Planned {
  /** Session time at which the blend starts, and how long it lasts. */
  readonly start: number;
  readonly duration: number;
  readonly samples: number;
  readonly walk: readonly Stride[];
}

const PLANNED: readonly Planned[] = [
  { start: 3, duration: 2.2, samples: 2301, walk: ONE_STEP },
  { start: 8.2, duration: 1, samples: 1101, walk: [] },
  { start: 10.2, duration: 2.2, samples: 2301, walk: ONE_STEP },
  { start: 32.4, duration: 5.4, samples: 5501, walk: THREE_STEPS },
];

const plannedCache = new Map<Planned, readonly Frame[]>();

/** The frames from 50 ms before a planned blend to 50 ms after it, sampled once. */
function plannedFrames(blend: Planned): readonly Frame[] {
  let frames = plannedCache.get(blend);
  if (frames === undefined) {
    frames = record(at(blend.start - 0.05), Math.round(blend.duration * 1000) + 101);
    plannedCache.set(blend, frames);
  }
  return frames;
}

// ---------------------------------------------------------------------------
// Next and back
// ---------------------------------------------------------------------------

interface Way {
  /** The segment gone to, and its start pose. */
  readonly target: number;
  readonly pose: StickPose;
  readonly duration: number;
  readonly walk: readonly Stride[];
  readonly endsAt: number;
}

/**
 * Calls next or back, samples the blend from the pose on screen to 50 ms after
 * it, and checks all a case of the test design gives. It plays after the call,
 * which goes on after a `call` that paused.
 */
function expectWay(
  session: StickSession,
  call: (session: StickSession) => void,
  way: Way,
): readonly Frame[] {
  const before = frameOf(session.getPose());
  call(session);
  expectPose(session.getPose(), before.pose, 'the pose just after the call');
  expect(snap(session).blending, 'blending after the call').toBe(true);
  expect(snap(session).segment).toBe(way.target);
  expectTime(snap(session).segmentTime, 0, 'segmentTime in the blend');
  session.play();

  const ms = Math.round(way.duration * 1000);
  const frames = [before, ...record(session, 1)];
  while (frames.length - 2 < ms - 1) {
    session.advance(1);
    frames.push(frameOf(session.getPose()));
  }
  expect(snap(session).blending, 'blending 1 ms before the end').toBe(true);
  session.advance(1);
  frames.push(frameOf(session.getPose()));
  expect(snap(session).blending, 'blending at the end').toBe(false);
  expect(snap(session).segment).toBe(way.target);
  expectTime(snap(session).segmentTime, 0, 'segmentTime after the blend');
  expectPose(session.getPose(), way.pose, 'the start pose of the target');
  for (let i = 0; i < 50; i += 1) {
    session.advance(1);
    frames.push(frameOf(session.getPose()));
  }

  // The pose before the call and the one just after it are both at 0 ms.
  expect(walkViolations(frames.slice(0, 2), 0, []), 'the call itself').toEqual([]);
  expect(walkViolations(frames.slice(1), 0, way.walk)).toEqual([]);
  expectEndsAt(session, way.endsAt);
  return frames;
}

const next = (session: StickSession): void => session.next();
const back = (session: StickSession): void => session.back();

// ---------------------------------------------------------------------------
// The cases
// ---------------------------------------------------------------------------

describe('blends on the stepping test movement', () => {
  it('LESSON-4.1: a. has a blend wherever two poses differ, and none where they are the same', () => {
    const { spans } = newSession();

    const blends = spans.filter((span) => span.kind === 'blend').map((span) => span.start);
    expect(blends).toHaveLength(4);
    for (const [i, start] of [3, 8.2, 10.2, 32.4].entries()) {
      expectTime(blends[i], start, `blend ${i}`);
    }
    // At 1 and 7.2 the next round follows at once.
    for (const start of [1, 7.2]) {
      const there = spans.filter((span) => Math.abs(span.start - start) <= 1e-9);
      expect(
        there.map((span) => span.kind === 'blend'),
        `at ${start}`,
      ).toEqual([false]);
    }
  });

  it('LESSON-4.1: b. blends for 1 s where the feet stand in the same places', () => {
    const span = newSession().spans.find((s) => s.kind === 'blend' && s.segment === 3);
    expectTime(span?.duration ?? Number.NaN, 1, 'duration');

    const { world } = frameOf(at(8.7).getPose());
    const places: readonly [Side, Vec3][] = [
      ['left', { x: 0.25, y: 0.07, z: 0 }],
      ['right', { x: -0.05, y: 0.07, z: 0 }],
    ];
    for (const [side, place] of places) {
      expect(distance(pointsOf(world, side).ankle, place), `${side} ankle`).toBeLessThanOrEqual(
        1e-6,
      );
    }
  });
});

describe('steps back where the feet stand elsewhere', () => {
  it('LESSON-4.3: a. reports the time the planned steps take before it starts', () => {
    const { spans, totalDuration } = newSession();

    expect(spans.map((s) => [s.kind, s.segment, s.repetition])).toEqual(
      PLAN.map((row) => row.slice(0, 3)),
    );
    for (const [i, span] of spans.entries()) {
      expect(Math.abs(span.start - PLAN[i][3]), `span ${i} start`).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(span.duration - PLAN[i][4]), `span ${i} duration`).toBeLessThanOrEqual(1e-9);
    }
    expect(Math.abs(totalDuration - TOTAL), 'total').toBeLessThanOrEqual(1e-9);
  });

  it(
    'LESSON-4.3: b. steps through the planned blends, one foot at a time',
    () => {
      const violations: string[] = [];
      let samples = 0;
      for (const blend of PLANNED) {
        const frames = plannedFrames(blend);
        samples += frames.length;
        expect(frames, `blend at ${blend.start}`).toHaveLength(blend.samples);
        const found = walkViolations(frames, -50, blend.walk);
        violations.push(...found.map((text) => `blend at ${blend.start}, ${text}`));
      }
      expect(violations).toEqual([]);
      expect(samples).toBe(11204);
      // At 34, 1.6 s into the walk, the right foot is down.
      expectStandsAt(frameOf(at(34).getPose()).world, 'right', [-0.0404, 0.3232, 0]);
    },
    TIMEOUT_MS,
  );

  it('LESSON-4.3: c. completes at 57.8 s in one step and in steps of 250 ms', () => {
    for (const [dt, count] of [
      [TOTAL, 1],
      [0.25, 232],
    ] as const) {
      const session = newSession();
      const events: SessionEvent[] = [];
      session.onEvent((event) => events.push(event));
      session.play();
      for (let i = 1; i < count; i += 1) {
        advance(session, dt);
      }
      expect(snap(session).state, `before step ${count}`).toBe('playing');
      advance(session, dt);

      expect(snap(session).state).toBe('completed');
      expectTime(snap(session).time, TOTAL);
      expect(events).toEqual([{ type: 'completed', skipped: [] }]);
      expect(snap(session).skipped).toEqual([]);
    }
  });

  it("LESSON-4.3: d. counts each blend's own duration in the segment time", () => {
    for (const [time, segmentTime] of [
      [4.1, 3.1],
      [5.2, 4.2],
      [11.3, 0],
      [36, 23.6],
      [37.8, 25.4],
    ] as const) {
      expectTime(snap(at(time)).segmentTime, segmentTime, `segmentTime at ${time}`);
    }
  });

  it('LESSON-4.3: e. next while standing steps to the next segment', () => {
    expectWay(at(9.5), next, {
      target: 4,
      pose: P(0),
      duration: 2.2,
      walk: ONE_STEP,
      endsAt: 57.1,
    });
  });

  it('LESSON-4.3: f. back while standing apart walks back to the start', () => {
    const session = at(31.4);
    expectPose(session.getPose(), P(19), 'P(19) before the call');
    expectWay(session, back, {
      target: 4,
      pose: P(0),
      duration: 5.4,
      walk: THREE_STEPS,
      endsAt: 82.2,
    });
  });

  it('LESSON-4.3: g. next in the middle of a step sets the foot down', () => {
    const session = at(2.5);
    expectPose(session.getPose(), P(3), 'P(3) before the call');
    expect(inTheAir(frameOf(session.getPose()).world, 'left'), 'left in the air').toBe(true);
    expectWay(session, next, {
      target: 2,
      pose: P(4),
      duration: 2.2,
      walk: ONE_STEP_FROM_THE_AIR,
      endsAt: 55.3,
    });
  });

  it('LESSON-4.3: h. back with the right foot in the air walks back', () => {
    const session = at(28.4);
    expectPose(session.getPose(), P(16), 'P(16) before the call');
    expect(inTheAir(frameOf(session.getPose()).world, 'right'), 'right in the air').toBe(true);
    expectWay(session, back, {
      target: 4,
      pose: P(0),
      duration: 7,
      walk: [
        ['right', 0, 1.6],
        ['left', 2.2, 3.2],
        ['right', 3.8, 4.8],
        ['left', 5.4, 6.4],
      ],
      endsAt: 80.8,
    });
  });

  it('LESSON-4.3: i. next twice goes at once, then steps', () => {
    const session = at(0.5);
    session.next();
    expect(snap(session).segment).toBe(1);
    expect(snap(session).blending, 'no blend into segment 1').toBe(false);
    expectWay(session, next, {
      target: 2,
      pose: P(4),
      duration: 2.2,
      walk: ONE_STEP,
      endsAt: 53.3,
    });
    expect(snap(session).skipped).toEqual([0, 1]);
  });

  it('LESSON-4.3: j. back in the blend between repetitions steps back', () => {
    const session = at(4.1);
    expectTime(snap(session).segmentTime, 3.1, 'segmentTime before the call');
    expect(inTheAir(frameOf(session.getPose()).world, 'left'), 'left in the air').toBe(true);
    expectWay(session, back, {
      target: 1,
      pose: P(0),
      duration: 2.2,
      walk: ONE_STEP_FROM_THE_AIR,
      endsAt: 63.1,
    });
  });

  it('LESSON-4.3: k. back in the blend into a segment steps to the one before', () => {
    const session = at(11.3);
    expect(inTheAir(frameOf(session.getPose()).world, 'left'), 'left in the air').toBe(true);
    expectWay(session, back, {
      target: 3,
      pose: P(5),
      duration: 2.2,
      walk: ONE_STEP_FROM_THE_AIR,
      endsAt: 62.1,
    });
  });

  it('LESSON-4.3: l. back in the middle of a walk steps back from there', () => {
    const session = at(35.1);
    const { world } = frameOf(session.getPose());
    expect(inTheAir(world, 'left'), 'left in the air').toBe(true);
    expectStandsAt(world, 'right', [-0.0404, 0.3232, 0]);
    expectWay(session, back, {
      target: 4,
      pose: P(0),
      duration: 3.8,
      walk: [
        ['left', 0, 1.6],
        ['right', 2.2, 3.2],
      ],
      endsAt: 84.3,
    });
  });

  it('LESSON-4.3: m. next while paused waits for play, then steps', () => {
    expectWay(
      at(4.1),
      (session) => {
        session.pause();
        const before = session.getPose();
        session.next();
        expectPose(session.getPose(), before, 'the pose just after next');
        const snapshot = snap(session);
        const pose = session.getPose();
        advance(session, 5);
        expect(snap(session)).toBe(snapshot);
        expect(session.getPose()).toBe(pose);
        expect(snapshot.state).toBe('paused');
        expect(snapshot.blending).toBe(true);
        expectTime(snapshot.time, 4.1);
      },
      { target: 2, pose: P(4), duration: 2.2, walk: ONE_STEP_FROM_THE_AIR, endsAt: 56.9 },
    );
  });

  it(
    'LESSON-4.3: n. a walk paused in the middle goes on where it was',
    () => {
      const session = at(35.1);
      session.pause();
      const pose = session.getPose();
      advance(session, 5);
      expect(session.getPose()).toBe(pose);
      session.play();
      expect(session.getPose()).toBe(pose);

      // From 2.7 s into the walk to 50 ms after it, as in case b.
      const walk = PLANNED[3];
      const frames = record(session, 2751);
      expect(walkViolations(frames, 2700, walk.walk)).toEqual([]);
      const uninterrupted = plannedFrames(walk);
      const apart = frames.flatMap((frame, i) => {
        const off = maxPoseDifference(frame.pose, uninterrupted[2750 + i].pose);
        return off <= 1e-6 ? [] : [`${2700 + i} ms: ${off}`];
      });
      expect(apart.slice(0, 1), 'the walk of case b').toEqual([]);
      expectEndsAt(session, TOTAL);
    },
    TIMEOUT_MS,
  );
});
