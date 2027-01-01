/**
 * Types of the lessons layer: the lesson format, a lesson as data that names a
 * movement and says how to practise it (LESSON-1), and the session that plays
 * a lesson (LESSON-2 to 8). Decisions 2 and 5 to 10 of
 * `docs/changes/20-guided-session/design.md`; the names are fixed in
 * `test-design.md` of the same folder. The turns are decisions 1 and 2 of
 * `docs/changes/59-lesson-screen/design.md`. A segment's own movement and label,
 * and the part of a lesson in a Flow, are decisions 1, 2 and 6 to 8 of
 * `docs/changes/94-learn-and-flow/design.md`.
 *
 * This layer is pure (FIGURE-14): it imports no rendering library, no browser
 * API and no UI framework, only math, skeleton, animation and movements.
 *
 * Three clocks, all in seconds: movement time, a position within the movement;
 * a segment's own time since it began; and session time, what has played since
 * the session started. Only `Session.advance` takes milliseconds of real time.
 */

import type { Movement, PlaybackSpeed } from '../animation/types';
import type { Pose } from '../skeleton/types';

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

/**
 * A stretch of the movement in which the figure is to be seen from another
 * side: `[from, to)` in movement seconds, on every repetition.
 */
export interface Turn {
  readonly from: number;
  readonly to: number;
  /** Degrees, as the camera's azimuth, signed: -180 to 180, not 0. */
  readonly angle: number;
}

/** The figure stands still while the teacher explains. */
export interface ExplainSegment {
  readonly kind: 'explain';
  /** Shown beside the progress bar instead of the count of segments. */
  readonly label?: string;
  /** The movement it plays. Omitted: the lesson's. */
  readonly movement?: Movement;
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
  /** Shown beside the progress bar instead of the count of segments. */
  readonly label?: string;
  /** The movement it plays. Omitted: the lesson's. */
  readonly movement?: Movement;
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
  /** Shown beside the progress bar instead of the count of segments. */
  readonly label?: string;
  /** The movement it plays. Omitted: the lesson's. */
  readonly movement?: Movement;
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
  /** In order without overlap, within `[from, to]`. */
  readonly turns?: readonly Turn[];
}

/** The whole movement at speed 1, for the student to move along with. */
export interface PractiseSegment {
  readonly kind: 'practise';
  /** Shown beside the progress bar instead of the count of segments. */
  readonly label?: string;
  /** The movement it plays. Omitted: the lesson's. */
  readonly movement?: Movement;
  /** How many times the movement plays, a whole number of at least 1. */
  readonly repeat: number;
  /** In increasing order of `at`, within `[0, movement.duration)`. */
  readonly cues: readonly Cue[];
  /** In order without overlap, within `[0, movement.duration]`. */
  readonly turns?: readonly Turn[];
}

export type LessonSegment = ExplainSegment | DemonstrateSegment | HoldSegment | PractiseSegment;

/** A spoken cue of a lesson's form in a Flow. */
export interface FlowCue {
  /** When it starts: movement time of the lesson, seconds. */
  readonly at: number;
  readonly text: string;
  /** Said in a mirrored round instead of `text`; only where `text` names a side. */
  readonly mirroredText?: string;
  readonly breath: Breath;
}

/**
 * What a lesson brings to a Flow (LESSON-14): the part of its movement that is
 * its form, with the words and the turns that go with it. `flow.ts` uses it. All
 * times but `rest` are movement time of the lesson, seconds.
 */
export interface FlowPart {
  /** Start of the form, the time of a keyframe. */
  readonly from: number;
  /** End of the form, the time of a later keyframe. */
  readonly to: number;
  /**
   * How long the figure stands still before the next round when a round ends with
   * this form, seconds of real time; 0 for none.
   */
  readonly rest: number;
  /** In increasing order of `at`, within `[from, to)`. */
  readonly cues: readonly FlowCue[];
  /**
   * As the round as taught shows them, in order without overlap, within
   * `[from, to]`. A mirrored round turns the other way.
   */
  readonly turns: readonly Turn[];
}

/** A lesson: data the session plays. `validateLesson` says whether it is valid. */
export interface Lesson<J extends string = string> {
  readonly id: string;
  readonly title: string;
  /** The movement itself, as there is no registry of movements. */
  readonly movement: Movement<J>;
  /** Played in this order; at least one. */
  readonly segments: readonly LessonSegment[];
  /** How the lesson is done in a Flow. Omitted: it cannot be in one. */
  readonly flow?: FlowPart;
}

/**
 * `ready` at the start, before `play` and after `exit`; `completed` after the
 * last segment, until `play` or `exit`.
 */
export type SessionState = 'ready' | 'playing' | 'paused' | 'completed';

/**
 * One stretch of the plan: one repetition of a segment, or a blend. A blend
 * lasts 1 s where the feet of its two poses stand in the same places, otherwise
 * as long as the figure takes to step there (LESSON-4).
 */
export interface PlannedSpan {
  readonly kind: LessonSegment['kind'] | 'blend';
  /** For a blend: the segment and repetition it leads into. */
  readonly segment: number;
  readonly repetition: number;
  /** The label of that segment; no key when it has none. */
  readonly label?: string;
  /** Seconds from the start of the session. */
  readonly start: number;
  /** Seconds of real time. */
  readonly duration: number;
}

/** The cue to show now. */
export interface ActiveCue {
  readonly text: string;
  readonly breath: Breath;
  readonly speak: boolean;
  /**
   * Counts the cue starts of the session, from 1. A cue that starts again has
   * a new number, which tells it from one still showing. Back or next can start
   * a cue while the session is paused, so voice also checks the state.
   */
  readonly activation: number;
}

/** What a session shows at one moment; frozen. Indexes count from 0. */
export interface SessionSnapshot {
  readonly state: SessionState;
  /** Seconds played since the start. Paused time does not count; next and back leave it. */
  readonly time: number;
  /** During a blend, the segment it leads into. */
  readonly segment: number;
  /** During a blend, the repetition it leads into. */
  readonly repetition: number;
  /** Seconds since the segment began, 0 during the blend that leads into it. */
  readonly segmentTime: number;
  /** In any blend, also one between two repetitions, and one in which the figure steps. */
  readonly blending: boolean;
  readonly cue: ActiveCue | null;
  /** Indexes of the skipped segments, ascending. */
  readonly skipped: readonly number[];
}

export type SessionEvent =
  | { readonly type: 'completed'; readonly skipped: readonly number[] }
  | { readonly type: 'exited'; readonly segment: number };

/**
 * Plays a lesson from start to end with no input. It keeps no clock and
 * schedules nothing: the view's render loop calls `advance`.
 */
export interface Session<J extends string = string> {
  readonly lesson: Lesson<J>;
  /** The plan with no input. Next and back do not change it. */
  readonly spans: readonly PlannedSpan[];
  /** The sum of the spans' durations, seconds. */
  readonly totalDuration: number;
  /** Starts, resumes, or in `completed` starts again from the beginning. */
  play(): void;
  /** Freezes the session until `play`. */
  pause(): void;
  /**
   * Skips the current segment and goes to the start of the next one, or
   * completes from the last. Nothing in `ready` and `completed`.
   */
  next(): void;
  /**
   * Restarts the current segment, or goes to the start of the one before when
   * the current one began less than 2 s ago or is still being blended into.
   * Nothing in `ready` and `completed`.
   */
  back(): void;
  /** Returns to `ready`, emitting `exited` when a run was under way. */
  exit(): void;
  /** Plays `dtMs` milliseconds of real time; nothing unless `playing` and `dtMs > 0`. */
  advance(dtMs: number): void;
  /** The pose on screen: the same object until the position changes. */
  getPose(): Pose<J>;
  /** The angle asked for now, degrees; 0 for none. Changes nothing. */
  getTurn(): number;
  /** The same object until something in it changes. */
  getSnapshot(): SessionSnapshot;
  /** Calls `listener` once for each call that changed the snapshot. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Calls `listener` for each event, after the `subscribe` listeners. Returns the unsubscribe. */
  onEvent(listener: (event: SessionEvent) => void): () => void;
}
