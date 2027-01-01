// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PlaybackSpeed } from '../animation/types';
import { quatRotate } from '../math/quat';
import { PART_MANE, PART_MANE_PHASES } from '../movements/part-mane';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type { Pose, StickPlusJointName, WorldTransforms } from '../skeleton/types';
import { distance } from '../testing/helpers';
import { LESSON_2 } from './lesson-2';
import { LESSON_PATH } from './path';
import { createSession } from './session';
import type { Breath, Cue, LessonSegment, PlannedSpan, Session } from './types';
import { validateLesson } from './validate';

/** A cue of the script: movement time, text and breath. */
type Line = readonly [at: number, text: string, breath: Breath];

const cue = ([at, text, breath]: Line): Cue => ({ at, text, breath, speak: true });

/** A round of "The lesson's data"; a round whose angle is 0 has no `turns`. */
function round(
  from: number,
  to: number,
  speed: PlaybackSpeed,
  turn: readonly [from: number, to: number, angle: number] | null,
  lines: readonly Line[],
): LessonSegment {
  const segment = {
    kind: 'demonstrate',
    from,
    to,
    speed,
    repeat: 1,
    cues: lines.map(cue),
  } as const;
  return turn === null
    ? segment
    : { ...segment, turns: [{ from: turn[0], to: turn[1], angle: turn[2] }] };
}

/** "The script" of decision 5 in the design, round by round. */
const SCRIPT: readonly LessonSegment[] = [
  round(
    1,
    9,
    0.5,
    [2, 8, 35],
    [
      [1, "Welcome back. Watch how the hands part the wild horse's mane.", 'none'],
      [4, 'The left heel lands first.', 'none'],
      [5.5, 'The hands part as the weight moves forward. Stop if anything hurts.', 'none'],
    ],
  ),
  round(1, 9, 0.5, null, [
    [1, 'Now with the figure. Breathe in, right toes out, left foot in, and hold a ball.', 'in'],
    [4, 'Step out, left heel first.', 'none'],
    [5.5, 'Breathe out. The left hand opens upward, and the right hand sinks to the hip.', 'out'],
  ]),
  round(
    9,
    17,
    0.5,
    [10, 16, -35],
    [
      [9, 'Now the right side. Breathe in, sit back, left toes out, and hold the ball.', 'in'],
      [12, 'Step out, right heel first.', 'none'],
      [13.5, 'Breathe out. The right hand opens, and the left hand sinks to the hip.', 'out'],
    ],
  ),
  round(9, 17, 0.5, null, [
    [9, 'Again. Breathe in, the left hand on top of the ball, the right foot in.', 'in'],
    [12, 'The heel, then the whole foot.', 'none'],
    [13.5, 'Breathe out, turn from the waist, and keep your back upright.', 'out'],
  ]),
  round(
    1,
    25,
    1,
    [2, 24, 20],
    [
      [1, 'Now as in the form, left side first. Breathe in.', 'in'],
      [5.5, 'Breathe out, and part the hands.', 'out'],
      [9, 'Breathe in, and hold the ball.', 'in'],
      [13.5, 'Breathe out, to the right.', 'out'],
      [17, 'Breathe in, left side again.', 'in'],
      [21.5, 'Breathe out, shoulders relaxed.', 'out'],
    ],
  ),
  round(
    1,
    25,
    1,
    [2, 24, -20],
    [
      [1, 'Once more. Breathe in.', 'in'],
      [5.5, 'Breathe out, left hand opens.', 'out'],
      [9, 'In, and hold the ball.', 'in'],
      [13.5, 'Out, right hand opens.', 'out'],
      [17, 'And in.', 'in'],
      [21.5, 'And out. Well done.', 'out'],
    ],
  ),
];

/** "The session's length": kind, segment, repetition, start, duration. */
const SPANS: readonly (readonly [PlannedSpan['kind'], number, number, number, number])[] = [
  ['demonstrate', 0, 0, 0, 16],
  ['blend', 1, 0, 16, 3.8],
  ['demonstrate', 1, 0, 19.8, 16],
  ['demonstrate', 2, 0, 35.8, 16],
  ['blend', 3, 0, 51.8, 3.8],
  ['demonstrate', 3, 0, 55.6, 16],
  ['blend', 4, 0, 71.6, 7],
  ['demonstrate', 4, 0, 78.6, 24],
  ['blend', 5, 0, 102.6, 10.2],
  ['demonstrate', 5, 0, 112.8, 24],
];

const session: Session<StickPlusJointName> = createSession(LESSON_2, STICK_PLUS_SKELETON);

/** The session started anew and advanced `seconds` in one step. */
function at(seconds: number): Session<StickPlusJointName> {
  session.exit();
  session.play();
  session.advance(seconds * 1000);
  return session;
}

/** The session time of a movement time in a segment. */
function lessonTime(segment: number, movementTime: number): number {
  const span = session.spans.find((s) => s.kind === 'demonstrate' && s.segment === segment);
  const data = SCRIPT[segment];
  if (span === undefined || data.kind !== 'demonstrate') {
    throw new Error(`no round ${segment}`);
  }
  return span.start + (movementTime - data.from) / data.speed;
}

describe('lesson 2: the course', () => {
  it('LESSON-13.1 a: the lesson is valid', () => {
    expect(validateLesson(LESSON_2)).toEqual([]);
  });

  it("LESSON-13.1 b: teaches Part the Wild Horse's Mane in the six rounds of the script", () => {
    expect(LESSON_2.id).toBe('lesson-2');
    expect(LESSON_2.title).toBe("Part the wild horse's mane");
    expect(LESSON_2.title).toBe(LESSON_PATH[1].name);
    expect(LESSON_2.movement).toBe(PART_MANE);
    expect(LESSON_2.segments).toEqual(SCRIPT);
    // `toEqual` takes an undefined `turns` for none.
    expect(LESSON_2.segments.map((segment) => 'turns' in segment)).toEqual([
      true,
      false,
      true,
      false,
      true,
      true,
    ]);
  });

  it('LESSON-13.1 b: no segment has a movement or a label of its own, and no span a label', () => {
    expect(LESSON_2.segments.filter((s) => 'movement' in s || 'label' in s)).toEqual([]);
    expect(session.spans.filter((span) => 'label' in span)).toEqual([]);
  });

  it('LESSON-13.1 c: the plan takes 136.8 s, with four ways back', () => {
    const { spans, totalDuration } = session;
    expect(spans.map((s) => [s.kind, s.segment, s.repetition])).toEqual(
      SPANS.map((row) => row.slice(0, 3)),
    );
    spans.forEach((span, i) => {
      expect(Math.abs(span.start - SPANS[i][3]), `span ${i} start`).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(span.duration - SPANS[i][4]), `span ${i} duration`).toBeLessThanOrEqual(1e-9);
    });
    expect(Math.abs(totalDuration - 136.8)).toBeLessThanOrEqual(1e-9);
  });

  it('LESSON-13.1 d: stepping back takes at most a quarter of the lesson', () => {
    const blends = session.spans
      .filter((span) => span.kind === 'blend')
      .reduce((sum, span) => sum + span.duration, 0);
    expect(blends).toBeGreaterThan(0);
    expect(blends).toBeLessThanOrEqual(0.25 * session.totalDuration);
  });

  it.each([
    [1, 0, 2, 8, 35],
    [3, 2, 10, 16, -35],
    [5, 4, 2, 24, 20],
    [6, 5, 2, 24, -20],
  ])('LESSON-13.1 e: round %i turns the figure once', (_, segment, from, to, angle) => {
    const start = lessonTime(segment, from);
    const end = lessonTime(segment, to);
    const turns = [start - 0.01, start, end - 0.01, end].map((time) => at(time).getTurn());
    expect(turns).toEqual([0, angle, angle, 0]);
  });

  it('LESSON-13.1 f: 24 cues in other words each, one of which says to stop', () => {
    const texts = LESSON_2.segments.flatMap((segment) => segment.cues.map((c) => c.text));
    expect(texts).toHaveLength(24);
    expect(new Set(texts).size).toBe(24);
    expect(texts.filter((text) => /hurts/.test(text))).toEqual([
      'The hands part as the weight moves forward. Stop if anything hurts.',
    ]);
  });

  it('LESSON-13.1 g: the references page has a table row for every cue and phase', () => {
    const page = readFileSync(new URL('./lesson-2.md', import.meta.url), 'utf8');
    const rows = page
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('|'))
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((part) => part.trim()),
      );
    const cueRows = rows.filter(([round]) => /^\d+$/.test(round));
    expect(cueRows.map((row) => row.slice(0, 4))).toEqual(
      LESSON_2.segments.flatMap((segment, i) =>
        segment.cues.map(({ at, text, breath }) => [
          String(i + 1),
          String(at),
          text,
          breath === 'none' ? '-' : breath,
        ]),
      ),
    );
    expect(cueRows).toHaveLength(24);
    const phases = ['Sit back', 'Hold the ball', 'Step', 'Part', 'Settle'];
    const phaseRows = rows.filter(([name]) => phases.includes(name));
    expect(phaseRows.map(([name]) => name)).toEqual(phases);
    // Every row names what it follows, or says that it is Shifu's own.
    expect([...cueRows, ...phaseRows].filter((row) => !row.at(-1))).toEqual([]);
  });
});

/** One pass through the whole lesson in 1 ms steps, made once for h and i. */
function playWhole() {
  const whole = createSession(LESSON_2, STICK_PLUS_SKELETON);
  const worst = { move: 0, bone: 0, lowest: Number.POSITIVE_INFINITY, limit: 0 };
  let samples = 0;
  let blending = 0;
  let lastPose: Pose<StickPlusJointName> | null = null;
  let lastWorld: WorldTransforms<StickPlusJointName> | null = null;
  const bones = STICK_PLUS_SKELETON.joints.map((joint) => ({
    ...joint,
    rest: Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z),
    ankle: joint.name === 'leftAnkle' || joint.name === 'rightAnkle',
  }));
  // `!(a <= b)` so that NaN replaces the worst value and then fails the bound.
  const worse = (value: number, than: number): boolean => !(value <= than);

  const sample = (): void => {
    samples += 1;
    const blend = whole.getSnapshot().blending;
    if (blend) blending += 1;
    const pose = whole.getPose();
    if (pose === lastPose) {
      return;
    }
    lastPose = pose;
    const world = forwardKinematics(STICK_PLUS_SKELETON, pose);
    for (const { name, parent, rest, limits, ankle } of bones) {
      const { position } = world[name];
      if (lastWorld !== null) {
        const move = distance(lastWorld[name].position, position);
        if (worse(move, worst.move)) worst.move = move;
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
          // How far outside the limits, degrees.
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

  whole.play();
  sample();
  // A session that runs long stops here and fails on its state.
  while (whole.getSnapshot().state === 'playing' && samples < 250000) {
    whole.advance(1);
    sample();
  }

  const { state, skipped } = whole.getSnapshot();
  return { ...worst, samples, blending, state, skipped };
}

describe('lesson 2: the whole lesson, with its blends', () => {
  let pass: ReturnType<typeof playWhole> | undefined;
  const whole = () => {
    pass ??= playWhole();
    return pass;
  };

  it('LESSON-13.1 h: plays to the end without the figure jumping', { timeout: 120000 }, () => {
    const { samples, state, skipped, move } = whole();
    expect(samples).toBe(136801);
    expect(state).toBe('completed');
    expect(skipped).toEqual([]);
    expect(move, 'largest move in 1 ms, m').toBeLessThanOrEqual(0.002);
  });

  it('LESSON-13.1 i: keeps bones, ground and joint limits', { timeout: 120000 }, () => {
    const { samples, blending, bone, lowest, limit } = whole();
    expect(samples).toBe(136801);
    // The 24.8 s of blends, the only samples in which the ankles are not checked.
    expect(blending).toBe(24800);
    expect(bone, 'largest bone length error, m').toBeLessThanOrEqual(1e-6);
    expect(lowest, 'lowest joint or heel, m').toBeGreaterThanOrEqual(-1e-6);
    expect(limit, 'furthest outside a joint limit, degrees').toBeLessThanOrEqual(1e-9);
  });
});

/** The cues of a segment of the lesson that name this breath: their movement times. */
const breaths = (segment: number, breath: Breath): number[] =>
  LESSON_2.segments[segment].cues.filter((c) => c.breath === breath).map((c) => c.at);

describe('lesson 2: breathing', () => {
  const { first, second, third, part } = PART_MANE_PHASES;
  /** The starts of the bow steps each round shows; the first round only watches. */
  const STEPS = [[], [first], [second], [second], [first, second, third], [first, second, third]];

  it('LESSON-13.2 a: breathe in is said as each bow step starts', () => {
    expect(LESSON_2.segments.map((_, i) => breaths(i, 'in'))).toEqual(STEPS);
  });

  it('LESSON-13.2 b: breathe out is said as the hands part in each bow step', () => {
    expect(LESSON_2.segments.map((_, i) => breaths(i, 'out'))).toEqual(
      STEPS.map((starts) => starts.map((start) => start + part)),
    );
  });

  it('LESSON-13.2 e: every cue marked with a breath names it, as the captions do not show the mark', () => {
    const NAMED = { in: /\bin\b/i, out: /\bout\b/i };
    for (const [i, { cues }] of LESSON_2.segments.entries()) {
      for (const { breath, text } of cues) {
        if (breath === 'none') continue;
        // The slow rounds teach it in full; the last one is short enough to say "in" and "out".
        const named = i < 5 ? new RegExp(`\\bbreathe ${breath}\\b`, 'i') : NAMED[breath];
        expect(text, `round ${i + 1}`).toMatch(named);
      }
    }
  });

  it('LESSON-13.2 c: the first round and the steps name no breath', () => {
    expect(LESSON_2.segments[0].cues.map((c) => c.breath)).toEqual(['none', 'none', 'none']);
    expect([1, 2, 3].map((i) => breaths(i, 'none'))).toEqual([[4], [12], [12]]);
  });

  it('LESSON-13.2 d: a session says each breath from its time on', () => {
    const named = SCRIPT.flatMap((data, segment) =>
      data.cues.filter((c) => c.breath !== 'none').map((c) => ({ ...c, segment })),
    );
    expect(named).toHaveLength(18);
    for (const { segment, at: movementTime, text, breath } of named) {
      const time = lessonTime(segment, movementTime);
      const now = at(time).getSnapshot().cue;
      expect([now?.text, now?.breath], `at ${time}`).toEqual([text, breath]);
      expect(at(time - 0.01).getSnapshot().cue?.text, `before ${time}`).not.toBe(text);
    }
  });
});
