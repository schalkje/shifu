/**
 * Types of the lessons layer: the lesson format, a lesson as data that names a
 * movement and says how to practise it (LESSON-1). Decision 2 of
 * `docs/changes/20-guided-session/design.md`; the names are fixed in
 * `test-design.md` of the same folder.
 *
 * This layer is pure (FIGURE-14): it imports no rendering library, no browser
 * API and no UI framework, only math, skeleton, animation and movements.
 *
 * Two clocks, both in seconds: movement time, a position within the movement,
 * and a segment's own time since it began.
 */

import type { Movement, PlaybackSpeed } from '../animation/types';

/** What the breath does during a cue. */
export type Breath = 'in' | 'out' | 'none';

/** A timed instruction. It lasts until the next cue of its segment. */
export interface Cue {
  /**
   * When it starts, seconds: movement time in `demonstrate` and `practise`,
   * time since the segment began in `explain` and `hold`.
   */
  readonly at: number;
  /** What is shown, and spoken when `speak` is true. */
  readonly text: string;
  readonly breath: Breath;
  /** Whether to speak the text. */
  readonly speak: boolean;
}

/** The figure stands still while the teacher explains. */
export interface ExplainSegment {
  readonly kind: 'explain';
  /** The pose shown: movement time in seconds. */
  readonly time: number;
  /** Seconds of real time. */
  readonly duration: number;
  /** In increasing order of `at`, within `[0, duration)`. */
  readonly cues: readonly Cue[];
}

/** The figure stands still in a position the student holds. */
export interface HoldSegment {
  readonly kind: 'hold';
  /** The pose held: movement time in seconds. */
  readonly time: number;
  /** Seconds of real time. */
  readonly duration: number;
  /** In increasing order of `at`, within `[0, duration)`. */
  readonly cues: readonly Cue[];
}

/** A range of the movement, shown at a chosen speed. */
export interface DemonstrateSegment {
  readonly kind: 'demonstrate';
  /** Start of the range: movement time in seconds. */
  readonly from: number;
  /** End of the range: movement time in seconds, after `from`. */
  readonly to: number;
  /** A multiple of real time. */
  readonly speed: PlaybackSpeed;
  /** How many times the range plays, a whole number of at least 1. */
  readonly repeat: number;
  /** In increasing order of `at`, within `[from, to)`. */
  readonly cues: readonly Cue[];
}

/** The whole movement at speed 1, for the student to move along with. */
export interface PractiseSegment {
  readonly kind: 'practise';
  /** How many times the movement plays, a whole number of at least 1. */
  readonly repeat: number;
  /** In increasing order of `at`, within `[0, movement.duration)`. */
  readonly cues: readonly Cue[];
}

export type LessonSegment = ExplainSegment | DemonstrateSegment | HoldSegment | PractiseSegment;

/** A lesson: data the session plays. `validateLesson` says whether it is valid. */
export interface Lesson<J extends string = string> {
  readonly id: string;
  readonly title: string;
  /** The movement itself, as there is no registry of movements. */
  readonly movement: Movement<J>;
  /** Played in this order; at least one. */
  readonly segments: readonly LessonSegment[];
}
