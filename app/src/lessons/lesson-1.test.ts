// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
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

const cue = (at: number, text: string, breath: Breath = 'none', speak = true): Cue => ({
  at,
  text,
  breath,
  speak,
});

/** "The script" of the design, row by row. */
const SCRIPT: readonly LessonSegment[] = [
  {
    kind: 'explain',
    time: 0,
    duration: 24,
    cues: [
      cue(0, 'Welcome. You will learn how the form begins.'),
      cue(4, 'Keep your knees soft, never locked.'),
      cue(8, 'If anything hurts, stop and rest.'),
      cue(12, 'If you have a health condition, ask your care team first.'),
      cue(18, 'Stand where you can see the whole figure.'),
    ],
  },
  {
    kind: 'explain',
    time: 0,
    duration: 30,
    cues: [
      cue(0, 'Stand with your feet together.'),
      cue(4, 'Let your arms hang at your sides.'),
      cue(8, 'Keep your body upright and relaxed.'),
      cue(12, 'Imagine your head is gently held from above.'),
      cue(17, 'Tuck your chin in slightly.'),
      cue(21, 'Breathe naturally, through your nose.'),
      cue(25, 'This quiet standing is called Wuji.', 'none', false),
    ],
  },
  {
    kind: 'hold',
    time: 0,
    duration: 14,
    cues: [
      cue(0, 'Stand like this with the figure.'),
      cue(5, 'Let your shoulders relax.'),
      cue(9, 'Let your breath come and go.'),
    ],
  },
  {
    kind: 'explain',
    time: 2,
    duration: 14,
    cues: [
      cue(0, 'Next, the left foot steps out.'),
      cue(4, 'First, move your weight onto your right leg.'),
      cue(9, 'Then step left, as wide as your shoulders.'),
    ],
  },
  {
    kind: 'demonstrate',
    from: 2,
    to: 6,
    speed: 0.5,
    repeat: 2,
    cues: [
      cue(2, 'Weight onto the right leg.'),
      cue(3.5, 'Breathe out, and step left.', 'out'),
      cue(5, 'Weight in the middle.'),
    ],
  },
  {
    kind: 'hold',
    time: 6,
    duration: 10,
    cues: [
      cue(0, 'Your feet are now shoulder-width apart.'),
      cue(5, 'Stand steady, without swaying.'),
    ],
  },
  {
    kind: 'explain',
    time: 6,
    duration: 18,
    cues: [
      cue(0, 'Now the arms rise in front of you.'),
      cue(4, 'Lift them slowly to shoulder height, palms down.'),
      cue(9, 'Let them float up. Do not use force.'),
      cue(14, 'Keep your shoulders down.'),
    ],
  },
  {
    kind: 'demonstrate',
    from: 6,
    to: 10,
    speed: 0.5,
    repeat: 2,
    cues: [cue(6, 'Breathe in as the arms rise.', 'in'), cue(8.5, 'Shoulders stay down.')],
  },
  {
    kind: 'hold',
    time: 10,
    duration: 8,
    cues: [
      cue(0, 'Arms at shoulder height, elbows a little bent.'),
      cue(4.5, 'Breathe naturally.'),
    ],
  },
  {
    kind: 'explain',
    time: 10,
    duration: 18,
    cues: [
      cue(0, 'Now the arms sink and the knees bend.'),
      cue(5, 'Press your palms down to your belly.'),
      cue(9, 'Bend your knees only a little.'),
      cue(13, 'Keep your back upright.'),
    ],
  },
  {
    kind: 'demonstrate',
    from: 10,
    to: 14,
    speed: 0.5,
    repeat: 2,
    cues: [cue(10, 'Breathe out as the arms sink.', 'out'), cue(12.5, 'Knees bend, back upright.')],
  },
  {
    kind: 'hold',
    time: 14,
    duration: 12,
    cues: [
      cue(0, 'Stay here, with your knees soft.'),
      cue(4, 'Palms face down, in front of your belly.'),
      cue(8, 'Breathe naturally.'),
    ],
  },
  {
    kind: 'explain',
    time: 0,
    duration: 10,
    cues: [cue(0, 'Now the whole movement, four times.'), cue(5, 'Move with the figure.')],
  },
  {
    kind: 'practise',
    repeat: 2,
    cues: [
      cue(0, 'Stand quietly.'),
      cue(2, 'Breathe out and step left.', 'out'),
      cue(6, 'Breathe in, arms rise.', 'in'),
      cue(10, 'Breathe out, arms sink.', 'out'),
      cue(14, 'Knees stay soft.'),
    ],
  },
  {
    kind: 'explain',
    time: 0,
    duration: 6,
    cues: [cue(0, 'Twice more, with fewer words from me.')],
  },
  {
    kind: 'practise',
    repeat: 2,
    cues: [cue(6, 'Breathe in.', 'in'), cue(10, 'Breathe out.', 'out')],
  },
  {
    kind: 'hold',
    time: 16,
    duration: 12,
    cues: [
      cue(0, 'Well done. That is how the form begins.'),
      cue(5, 'Practise it again whenever you like.'),
    ],
  },
];

/** The planned spans of the test design: kind, segment, repetition, start, duration. */
const SPANS: readonly (readonly [PlannedSpan['kind'], number, number, number, number])[] = [
  ['explain', 0, 0, 0, 24],
  ['explain', 1, 0, 24, 30],
  ['hold', 2, 0, 54, 14],
  ['explain', 3, 0, 68, 14],
  ['demonstrate', 4, 0, 82, 8],
  ['blend', 4, 1, 90, 2.2],
  ['demonstrate', 4, 1, 92.2, 8],
  ['hold', 5, 0, 100.2, 10],
  ['explain', 6, 0, 110.2, 18],
  ['demonstrate', 7, 0, 128.2, 8],
  ['blend', 7, 1, 136.2, 1],
  ['demonstrate', 7, 1, 137.2, 8],
  ['hold', 8, 0, 145.2, 8],
  ['explain', 9, 0, 153.2, 18],
  ['demonstrate', 10, 0, 171.2, 8],
  ['blend', 10, 1, 179.2, 1],
  ['demonstrate', 10, 1, 180.2, 8],
  ['hold', 11, 0, 188.2, 12],
  ['blend', 12, 0, 200.2, 2.2],
  ['explain', 12, 0, 202.4, 10],
  ['practise', 13, 0, 212.4, 16],
  ['blend', 13, 1, 228.4, 2.2],
  ['practise', 13, 1, 230.6, 16],
  ['blend', 14, 0, 246.6, 2.2],
  ['explain', 14, 0, 248.8, 6],
  ['practise', 15, 0, 254.8, 16],
  ['blend', 15, 1, 270.8, 2.2],
  ['practise', 15, 1, 273, 16],
  ['hold', 16, 0, 289, 12],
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
  it('LESSON-10.1: the lesson is valid', () => {
    expect(validateLesson(LESSON_1)).toEqual([]);
  });

  it('LESSON-10.1: teaches Wuji to Qi Shi with the script of the design', () => {
    expect(LESSON_1.id).toBe('lesson-1');
    expect(LESSON_1.title).toBe('Commencing form');
    expect(LESSON_1.movement).toBe(WUJI_QISHI);
    expect(LESSON_1.segments).toHaveLength(17);
    expect(LESSON_1.segments.flatMap((s) => s.cues)).toHaveLength(52);
    expect(LESSON_1.segments).toEqual(SCRIPT);
  });

  it('LESSON-10.1: the plan takes 301 s, about 5 minutes', () => {
    const { spans, totalDuration } = newSession();
    expect(spans.map((s) => [s.kind, s.segment, s.repetition])).toEqual(
      SPANS.map((row) => row.slice(0, 3)),
    );
    expect(spans).toHaveLength(29);
    spans.forEach((span, i) => {
      expect(Math.abs(span.start - SPANS[i][3]), `span ${i} start`).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(span.duration - SPANS[i][4]), `span ${i} duration`).toBeLessThanOrEqual(1e-9);
    });
    expect(Math.abs(totalDuration - 301)).toBeLessThanOrEqual(1e-9);
    expect(totalDuration).toBeGreaterThanOrEqual(270);
    expect(totalDuration).toBeLessThanOrEqual(330);
  });

  it('LESSON-10.1: shows each moving part twice at half speed', () => {
    const shown = LESSON_1.segments.flatMap((s) =>
      s.kind === 'demonstrate' ? [[s.from, s.to, s.speed, s.repeat]] : [],
    );
    expect(shown).toEqual([
      [2, 6, 0.5, 2],
      [6, 10, 0.5, 2],
      [10, 14, 0.5, 2],
    ]);
  });

  it('LESSON-10.1: practises four times, the last two with fewer words', () => {
    const practised = LESSON_1.segments.flatMap((s, index) =>
      s.kind === 'practise'
        ? [{ index, repeat: s.repeat, spoken: s.cues.filter((c) => c.speak).length }]
        : [],
    );
    expect(practised).toEqual([
      { index: 13, repeat: 2, spoken: 5 },
      { index: 15, repeat: 2, spoken: 2 },
    ]);
  });
});

describe('lesson 1: the health note', () => {
  const NOTE: readonly (readonly [number, string])[] = [
    [4, 'Keep your knees soft, never locked.'],
    [8, 'If anything hurts, stop and rest.'],
    [12, 'If you have a health condition, ask your care team first.'],
  ];

  it('LESSON-10.2: the first segment explains, and speaks the health note', () => {
    const [first] = LESSON_1.segments;
    expect(first.kind).toBe('explain');
    for (const [time, text] of NOTE) {
      expect(first.cues).toContainEqual({ at: time, text, breath: 'none', speak: true });
    }
  });

  it('LESSON-10.2: a played session shows the health note at 4, 8 and 12 s', () => {
    const session = newSession();
    session.play();
    let played = 0;
    for (const [time, text] of NOTE) {
      session.advance((time - played) * 1000);
      played = time;
      const { segment, cue: active } = session.getSnapshot();
      expect(segment, `at ${time}`).toBe(0);
      expect(active?.text, `at ${time}`).toBe(text);
    }
  });

  it('LESSON-10.2: the references page lists every cue', () => {
    const lines = readFileSync(new URL('./lesson-1.md', import.meta.url), 'utf8').split('\n');
    const texts = SCRIPT.flatMap((s) => s.cues.map((c) => c.text));
    expect(texts).toHaveLength(52);
    expect(texts.filter((text) => !lines.some((line) => line.includes(text)))).toEqual([]);
  });
});

describe('lesson 1: breathing', () => {
  it('LESSON-10.3: the demonstrations say when to breathe in and out', () => {
    expect(LESSON_1.segments[7].cues).toContainEqual(cue(6, 'Breathe in as the arms rise.', 'in'));
    expect(LESSON_1.segments[10].cues).toContainEqual(
      cue(10, 'Breathe out as the arms sink.', 'out'),
    );
  });

  it('LESSON-10.3: both practices say when to breathe in and out', () => {
    expect(LESSON_1.segments[13].cues).toContainEqual(cue(6, 'Breathe in, arms rise.', 'in'));
    expect(LESSON_1.segments[13].cues).toContainEqual(cue(10, 'Breathe out, arms sink.', 'out'));
    expect(LESSON_1.segments[15].cues).toContainEqual(cue(6, 'Breathe in.', 'in'));
    expect(LESSON_1.segments[15].cues).toContainEqual(cue(10, 'Breathe out.', 'out'));
  });

  /** At each time the cue says `breath` aloud, and 10 ms earlier it does not yet. */
  function expectBreathStarts(times: readonly number[], breath: Breath): void {
    for (const time of times) {
      const now = at(time).getSnapshot().cue;
      expect(now?.breath, `at ${time}`).toBe(breath);
      expect(now?.speak, `at ${time}`).toBe(true);
      expect(at(time - 0.01).getSnapshot().cue?.breath, `before ${time}`).not.toBe(breath);
    }
  }

  it('LESSON-10.3: breathe in starts as the arms start to rise', () => {
    expectBreathStarts([128.2, 137.2, 218.4, 236.6, 260.8, 279], 'in');
  });

  it('LESSON-10.3: breathe out starts as the arms start to lower', () => {
    expectBreathStarts([171.2, 180.2, 222.4, 240.6, 264.8, 283], 'out');
  });
});

describe('lesson 1: the figure never jumps', () => {
  it('LESSON-10.4: the whole lesson in 1 ms steps, with its blends', { timeout: 120000 }, () => {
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
    while (session.getSnapshot().state === 'playing' && samples < 400000) {
      session.advance(1);
      sample();
    }

    expect(samples).toBe(301001);
    expect(session.getSnapshot().state).toBe('completed');
    expect(session.getSnapshot().skipped).toEqual([]);
    expect(worst.move, 'largest move in 1 ms, m').toBeLessThanOrEqual(0.002);
    expect(worst.bone, 'largest bone length error, m').toBeLessThanOrEqual(1e-6);
    expect(worst.lowest, 'lowest joint or heel, m').toBeGreaterThanOrEqual(-1e-6);
    expect(worst.limit, 'furthest outside a joint limit, degrees').toBeLessThanOrEqual(1e-9);
    expect(worst.ankle, 'largest right ankle error, m').toBeLessThanOrEqual(1e-6);
  });
});
