/**
 * A Flow (LESSON-14; decisions 1, 2 and 5 to 9 of
 * `docs/changes/94-learn-and-flow/design.md`, ADR 0015): the forms of some lessons
 * one after the other, in pairs of rounds, one as taught and one mirrored. It is an
 * ordinary lesson, made here from the `flow` of the lessons it covers, so the
 * session plays it as any other.
 *
 * It begins and ends with the figure standing still. Between two rounds the session
 * itself brings the figure back to where the Flow began.
 */

import { linkMovements } from '../animation/link';
import { mirrorMovement } from '../animation/mirror';
import type { Movement } from '../animation/types';
import type { StickPlusJointName } from '../skeleton/types';
import { PATH_LESSONS } from './path';
import type { Breath, Cue, FlowPart, Lesson, LessonSegment, Turn } from './types';

/** How many pairs of rounds a Flow has. */
export type FlowTimes = 1 | 2 | 3;

const ALL_TIMES: readonly FlowTimes[] = [1, 2, 3];
const DEFAULT_TIMES: FlowTimes = 3;

/** How long the figure stands still at the start and at the end, seconds. */
const SETTLE_S = 12;
const CLOSE_S = 20;

/** A spoken cue at `at` seconds (see `Cue`). */
function cue(at: number, text: string, breath: Breath = 'none'): Cue {
  return { at, text, breath, speak: true };
}

const SETTLE_CUES: readonly Cue[] = [
  cue(0, 'Stand quietly, and let your shoulders sink.'),
  cue(4, 'Breathe in.', 'in'),
  cue(8, 'Breathe out.', 'out'),
];

const CLOSE_CUES: readonly Cue[] = [
  cue(0, 'Stand quietly again, and let the breath settle.'),
  cue(14, 'Well done.'),
];

/** The cues of the rest before a round, which starts with what that round is. */
function restCues(round: string): readonly Cue[] {
  return [cue(0, `${round} Breathe in.`, 'in'), cue(4, 'Breathe out.', 'out')];
}

/** What a round shows and says: one for the rounds as taught, one for the mirrored ones. */
interface Side {
  readonly movement: Movement<StickPlusJointName>;
  readonly cues: readonly Cue[];
  readonly turns: readonly Turn[];
  /** The cues of a rest before such a round. */
  readonly restCues: readonly Cue[];
}

/**
 * The cues and turns of the `flows` one after the other, in the time of the linked
 * movement. Mirrored, a cue names the other side and the camera turns the other way.
 */
function inOrder(flows: readonly FlowPart[], mirrored: boolean): Pick<Side, 'cues' | 'turns'> {
  const cues: Cue[] = [];
  const turns: Turn[] = [];
  let start = 0;
  for (const flow of flows) {
    const formStart = start;
    /**
     * From movement time of the lesson to that of the linked movement. Added up as
     * `link.ts` does, so that rounding puts no turn past the end of the round.
     */
    const inRound = (time: number): number => formStart + (time - flow.from);
    for (const { at, text, mirroredText = text, breath } of flow.cues) {
      cues.push(cue(inRound(at), mirrored ? mirroredText : text, breath));
    }
    for (const { from, to, angle } of flow.turns) {
      turns.push({ from: inRound(from), to: inRound(to), angle: mirrored ? -angle : angle });
    }
    start = inRound(flow.to);
  }
  return { cues, turns };
}

/**
 * The Flow through `lessons`, in that order, with `pairs` pairs of rounds. Its
 * movement, the round as taught, is called `title`.
 *
 * Throws a `RangeError` for a lesson that has no `flow`, without lessons, and when
 * the movements do not fit together (see `linkMovements`).
 */
export function flowLesson(
  id: string,
  title: string,
  lessons: readonly Lesson<StickPlusJointName>[],
  pairs: FlowTimes,
): Lesson<StickPlusJointName> {
  const flows = lessons.map((lesson) => {
    if (lesson.flow === undefined) {
      throw new RangeError(`${lesson.id} has no flow, so it cannot be in a Flow`);
    }
    return lesson.flow;
  });
  const movement = linkMovements(
    title,
    lessons.map((lesson, i) => ({
      movement: lesson.movement,
      from: flows[i].from,
      to: flows[i].to,
    })),
  );
  const taught: Side = {
    movement,
    ...inOrder(flows, false),
    restCues: restCues('Once more.'),
  };
  const mirrored: Side = {
    movement: mirrorMovement(movement),
    ...inOrder(flows, true),
    restCues: restCues('The other side.'),
  };
  // Every round ends with the form of the last lesson.
  const { rest } = flows[flows.length - 1];

  const segments: LessonSegment[] = [
    { kind: 'hold', label: 'Settle', time: 0, duration: SETTLE_S, cues: SETTLE_CUES },
  ];
  const rounds = 2 * pairs;
  for (let round = 1; round <= rounds; round++) {
    const side = round % 2 === 1 ? taught : mirrored;
    const own = { label: `Round ${round} of ${rounds}`, movement: side.movement };
    if (round > 1 && rest > 0) {
      segments.push({ kind: 'hold', ...own, time: 0, duration: rest, cues: side.restCues });
    }
    segments.push({
      kind: 'demonstrate',
      ...own,
      from: 0,
      to: side.movement.duration,
      speed: 1,
      repeat: 1,
      cues: side.cues,
      turns: side.turns,
    });
  }
  segments.push({ kind: 'hold', label: 'Close', time: 0, duration: CLOSE_S, cues: CLOSE_CUES });
  return { id, title, movement, segments };
}

/** The main Flow of lessons 1 to `learned`, with three pairs of rounds; null for 0. */
export function mainFlow(learned: number): Lesson<StickPlusJointName> | null {
  return learned === 0
    ? null
    : flowLesson(`flow-main-${learned}`, 'Flow', PATH_LESSONS.slice(0, learned), 3);
}

/**
 * The Flow at `#/flow/<number>?times=<times>`, of that one lesson. Other `times` than
 * `1`, `2` and `3` are three. Null when there is no lesson with that number that has
 * content.
 */
export function lessonFlow(
  number: string,
  times: string | null,
): Lesson<StickPlusJointName> | null {
  const lesson = /^[1-9][0-9]*$/.test(number) ? PATH_LESSONS.at(Number(number) - 1) : undefined;
  if (lesson === undefined) {
    return null;
  }
  const pairs = ALL_TIMES.find((known) => String(known) === times) ?? DEFAULT_TIMES;
  return flowLesson(`flow-${lesson.id}`, `Flow: ${lesson.title}`, [lesson], pairs);
}
