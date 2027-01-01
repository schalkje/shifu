// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PlaybackSpeed } from '../animation/types';
import { quatRotate } from '../math/quat';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON, STICK_PLUS_SOLE } from '../skeleton/stickplus';
import type { Pose, StickPlusJointName, WorldTransforms } from '../skeleton/types';
import { distance } from '../testing/helpers';
import { LESSON_1 } from './lesson-1';
import { createSession } from './session';
import type { Breath, Cue, LessonSegment, PlannedSpan, Session } from './types';
import { validateLesson } from './validate';

const cue = (at: number, text: string, breath: Breath): Cue => ({
  at,
  text,
  breath,
  speak: true,
});

/** A round of the script: its speed, its turn and the words at 2, 6 and 10. */
const round = (
  speed: PlaybackSpeed,
  angle: number,
  step: string,
  rise: string,
  lower: string,
): LessonSegment => ({
  kind: 'demonstrate',
  from: 2,
  to: 14,
  speed,
  repeat: 1,
  cues: [cue(2, step, 'none'), cue(6, rise, 'in'), cue(10, lower, 'out')],
  turns: [{ from: 5, to: 12, angle }],
});

/** The script of LESSON-12.1 in the test design, round by round. */
const SCRIPT: readonly LessonSegment[] = [
  round(
    0.5,
    45,
    'Welcome. This is how the form begins. Watch it once.',
    'Keep your knees soft, and stop if anything hurts.',
    'If you have a health condition, ask your care team first.',
  ),
  round(
    0.5,
    35,
    'Now move with the figure. Shift your weight to the right, and step out with the left foot.',
    'Breathe in, and let your arms float up to shoulder height.',
    'Breathe out, let your arms sink, and softly bend your knees.',
  ),
  round(
    0.5,
    35,
    'Again. Weight on the right leg, and the left foot steps to shoulder width.',
    'Breathe in as your arms rise, with your shoulders relaxed.',
    'Breathe out as your palms press down, with your back upright.',
  ),
  round(
    1,
    20,
    'A little faster. Step left.',
    'Breathe in, arms float up.',
    'Breathe out, and sink down.',
  ),
  round(1, 20, 'Once more.', 'Breathe in.', 'Breathe out. Well done.'),
];

const TEXTS = SCRIPT.flatMap((segment) => segment.cues.map((c) => c.text));

/** The planned spans of the test design: kind, segment, repetition, start, duration. */
const SPANS: readonly (readonly [PlannedSpan['kind'], number, number, number, number])[] = [
  ['demonstrate', 0, 0, 0, 24],
  ['blend', 1, 0, 24, 2.2],
  ['demonstrate', 1, 0, 26.2, 24],
  ['blend', 2, 0, 50.2, 2.2],
  ['demonstrate', 2, 0, 52.4, 24],
  ['blend', 3, 0, 76.4, 2.2],
  ['demonstrate', 3, 0, 78.6, 12],
  ['blend', 4, 0, 90.6, 2.2],
  ['demonstrate', 4, 0, 92.8, 12],
];

const newSession = (): Session<StickPlusJointName> => createSession(LESSON_1, STICK_PLUS_SKELETON);

/** A new session, played and advanced `seconds` in one step. */
function at(seconds: number): Session<StickPlusJointName> {
  const session = newSession();
  session.play();
  session.advance(seconds * 1000);
  return session;
}

describe('lesson 1: the course', () => {
  it('LESSON-12.1 a: the lesson is valid', () => {
    expect(validateLesson(LESSON_1)).toEqual([]);
  });

  it('LESSON-12.1 b: teaches Wuji to Qi Shi in the five rounds of the script', () => {
    expect(LESSON_1.id).toBe('lesson-1');
    expect(LESSON_1.title).toBe('Commencing form');
    expect(LESSON_1.movement).toBe(WUJI_QISHI);
    expect(LESSON_1.segments).toEqual(SCRIPT);
  });

  it('LESSON-12.1 b: no segment has a movement or a label of its own, and no span a label', () => {
    expect(LESSON_1.segments.filter((s) => 'movement' in s || 'label' in s)).toEqual([]);
    expect(newSession().spans.filter((span) => 'label' in span)).toEqual([]);
  });

  it('LESSON-12.1 c: the plan takes 104.8 s, between 1:30 and 2:00', () => {
    const { spans, totalDuration } = newSession();
    expect(spans.map((s) => [s.kind, s.segment, s.repetition])).toEqual(
      SPANS.map((row) => row.slice(0, 3)),
    );
    spans.forEach((span, i) => {
      expect(Math.abs(span.start - SPANS[i][3]), `span ${i} start`).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(span.duration - SPANS[i][4]), `span ${i} duration`).toBeLessThanOrEqual(1e-9);
    });
    expect(Math.abs(totalDuration - 104.8)).toBeLessThanOrEqual(1e-9);
    expect(totalDuration).toBeGreaterThanOrEqual(90);
    expect(totalDuration).toBeLessThanOrEqual(120);
  });

  it('LESSON-12.1 d: no two cues have the same words', () => {
    const texts = LESSON_1.segments.flatMap((segment) => segment.cues.map((c) => c.text));
    expect(texts).toHaveLength(15);
    expect(new Set(texts).size).toBe(15);
  });

  it.each([
    [1, 6, 20, 45],
    [2, 32.2, 46.2, 35],
    [3, 58.4, 72.4, 35],
    [4, 81.6, 88.6, 20],
    [5, 95.8, 102.8, 20],
  ])('LESSON-12.1 e: round %i turns the figure once, from %f to %f s', (_, from, to, angle) => {
    const turns = [from - 0.01, from, to - 0.01, to].map((time) => at(time).getTurn());
    expect(turns).toEqual([0, angle, angle, 0]);
  });

  it('LESSON-12.1 f: the references page has a table row for every cue', () => {
    const page = readFileSync(new URL('./lesson-1.md', import.meta.url), 'utf8');
    const cells = new Set(
      page
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.startsWith('|'))
        .flatMap((line) => line.split('|').map((part) => part.trim())),
    );
    expect(TEXTS).toHaveLength(15);
    expect(TEXTS.filter((text) => !cells.has(text))).toEqual([]);
  });
});

describe('lesson 1: the health note', () => {
  const SOFT = 'Keep your knees soft, and stop if anything hurts.';
  const CARE = 'If you have a health condition, ask your care team first.';

  it('LESSON-12.2 a: the first round holds the health note', () => {
    const [first] = LESSON_1.segments;
    expect(first.cues).toContainEqual({ at: 6, text: SOFT, breath: 'in', speak: true });
    expect(first.cues).toContainEqual({ at: 10, text: CARE, breath: 'out', speak: true });
  });

  it('LESSON-12.2 b: a played session says the health note in the first round', () => {
    for (const [time, text] of [
      [8, SOFT],
      [16, CARE],
    ] as const) {
      const { segment, cue: active } = at(time).getSnapshot();
      expect(segment, `at ${time}`).toBe(0);
      expect(active?.text, `at ${time}`).toBe(text);
    }
  });
});

describe('lesson 1: breathing', () => {
  it.each([1, 2, 3, 4])(
    'LESSON-12.3 a: segment %i says to breathe in at 6 and out at 10',
    (index) => {
      const { cues } = LESSON_1.segments[index];
      expect(cues).toContainEqual(SCRIPT[index].cues[1]);
      expect(cues).toContainEqual(SCRIPT[index].cues[2]);
    },
  );

  /** At each time the cue says `breath` aloud, and 10 ms earlier it does not yet. */
  function expectBreathStarts(times: readonly number[], breath: Breath): void {
    for (const time of times) {
      const now = at(time).getSnapshot().cue;
      expect(now?.breath, `at ${time}`).toBe(breath);
      expect(now?.speak, `at ${time}`).toBe(true);
      expect(at(time - 0.01).getSnapshot().cue?.breath, `before ${time}`).not.toBe(breath);
    }
  }

  it('LESSON-12.3 b: breathe in starts as the arms start to rise', () => {
    expectBreathStarts([34.2, 60.4, 82.6, 96.8], 'in');
  });

  it('LESSON-12.3 c: breathe out starts as the arms start to lower', () => {
    expectBreathStarts([42.2, 68.4, 86.6, 100.8], 'out');
  });
});

describe('lesson 1: the figure never jumps', () => {
  it('LESSON-12.4 a to d: the whole lesson in 1 ms steps, with its blends', {
    timeout: 120000,
  }, () => {
    const session = newSession();
    const worst = { move: 0, bone: 0, lowest: Number.POSITIVE_INFINITY, limit: 0, ankle: 0 };
    let samples = 0;
    let lastPose: Pose<StickPlusJointName> | null = null;
    let lastWorld: WorldTransforms<StickPlusJointName> | null = null;
    const bones = STICK_PLUS_SKELETON.joints.map((joint) => ({
      ...joint,
      rest: Math.hypot(joint.offset.x, joint.offset.y, joint.offset.z),
    }));
    // `!(a <= b)` so that NaN replaces the worst value and then fails the bound.
    const worse = (value: number, than: number): boolean => !(value <= than);

    const sample = (): void => {
      samples += 1;
      const pose = session.getPose();
      if (pose === lastPose) {
        return;
      }
      lastPose = pose;
      const world = forwardKinematics(STICK_PLUS_SKELETON, pose);
      for (const { name, parent, rest, limits } of bones) {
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
        if (angles !== undefined) {
          for (const axis of ['x', 'y', 'z'] as const) {
            const angle = angles[axis];
            // How far outside the limits, degrees.
            const over = Math.max(limits[axis].min - angle, angle - limits[axis].max);
            if (worse(over, worst.limit)) worst.limit = over;
          }
        }
      }
      for (const ankle of ['leftAnkle', 'rightAnkle'] as const) {
        const { position, rotation } = world[ankle];
        const heel = position.y + quatRotate(rotation, STICK_PLUS_SOLE.heel).y;
        if (!(heel >= worst.lowest)) worst.lowest = heel;
      }
      const off = distance(world.rightAnkle.position, { x: -0.2, y: 0.07, z: 0 });
      if (worse(off, worst.ankle)) worst.ankle = off;
      lastWorld = world;
    };

    session.play();
    sample();
    // A session that runs long stops here and fails on its state.
    while (session.getSnapshot().state === 'playing' && samples < 200000) {
      session.advance(1);
      sample();
    }

    expect(samples).toBe(104801);
    expect(session.getSnapshot().state).toBe('completed');
    expect(session.getSnapshot().skipped).toEqual([]);
    expect(worst.move, 'largest move in 1 ms, m').toBeLessThanOrEqual(0.002);
    expect(worst.bone, 'largest bone length error, m').toBeLessThanOrEqual(1e-6);
    expect(worst.lowest, 'lowest joint or heel, m').toBeGreaterThanOrEqual(-1e-6);
    expect(worst.limit, 'furthest outside a joint limit, degrees').toBeLessThanOrEqual(1e-9);
    expect(worst.ankle, 'largest right ankle error, m').toBeLessThanOrEqual(1e-6);
  });
});

describe('lesson 1: the figure never stands still', () => {
  it('LESSON-12.5 a, b: some joint moves 0.3 mm in every 0.2 s', { timeout: 120000 }, () => {
    const session = newSession();
    const names = STICK_PLUS_SKELETON.joints.map((joint) => joint.name);
    const positions = () => {
      const world = forwardKinematics(STICK_PLUS_SKELETON, session.getPose());
      return names.map((name) => world[name].position);
    };

    session.play();
    const samples = [positions()];
    // A session that runs long stops here and fails on its state.
    while (session.getSnapshot().state === 'playing' && samples.length < 20000) {
      session.advance(10);
      samples.push(positions());
    }

    /** How far each joint moved in each step. */
    const steps = samples
      .slice(1)
      .map((sample, i) => sample.map((position, joint) => distance(samples[i][joint], position)));
    /** A window is 20 steps; its move is the longest path of any joint in it. */
    const windows = steps.slice(19).map((_, start) => {
      const stretch = steps.slice(start, start + 20);
      return Math.max(
        ...names.map((_name, joint) => stretch.reduce((path, step) => path + step[joint], 0)),
      );
    });
    // The start times of the still windows, s. `!(a >= b)` so that NaN counts as still.
    const still = windows.flatMap((move, start) => (!(move >= 0.0003) ? [start / 100] : []));

    expect(still, 'start times of the still windows, s').toEqual([]);
    expect(names).toHaveLength(22);
    expect(samples).toHaveLength(10481);
    expect(windows).toHaveLength(10461);
    expect(session.getSnapshot().state).toBe('completed');
  });
});
