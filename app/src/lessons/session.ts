/**
 * The guided session: plays a lesson hands-free (LESSON-2 to 8; decisions 1
 * and 5 to 10 of `docs/changes/20-guided-session/design.md`, the rules in
 * "Session rules" of its `test-design.md`). The angle of the turns is decision 2
 * of `docs/changes/59-lesson-screen/design.md`.
 *
 * A lesson is laid out as a list of rounds, one per repetition of a segment,
 * each with the blend that leads into it, if any. The session is at one
 * position: some seconds into a round, or into the blend that leads into it.
 * Next and back go to a round too, blending from the pose on screen instead of
 * the planned one.
 *
 * A blend is a transition of the animation layer (decisions 6 and 7 of
 * `docs/changes/19-stepping/design.md`): 1 s where the feet stand in the same
 * places, otherwise as long as the figure takes to step there. It is planned
 * once, those of the plan with the session, and each has its own duration.
 *
 * A segment plays its own movement where it names one, otherwise the lesson's
 * (LESSON-1.4; decision 1 of `docs/changes/94-learn-and-flow/design.md`). A blend
 * uses the movement of the round it leads into.
 *
 * Times are in seconds; only `advance` takes milliseconds of real time. The
 * session keeps no clock and schedules nothing: the view's render loop calls
 * `advance`. It works for any movement and any skeleton.
 */

import { evaluate } from '../animation/evaluate';
import { planTransition } from '../animation/transition';
import type { Movement, Transition } from '../animation/types';
import type { Pose, Skeleton } from '../skeleton/types';
import type {
  ActiveCue,
  Cue,
  Lesson,
  LessonSegment,
  PlannedSpan,
  Session,
  SessionEvent,
  SessionSnapshot,
  SessionState,
  Turn,
} from './types';
import { validateLesson } from './validate';

/** From this many seconds into a segment, back restarts it (LESSON-7). */
const BACK_RESTARTS_AFTER = 2;

/**
 * A time this close below a boundary, in seconds, counts as reaching it, so
 * that the same total time gives the same state whatever the size of the
 * steps, despite floating-point rounding. It is far below one frame.
 */
const TIME_TOLERANCE = 1e-9;

/** Whether `time` has reached `boundary`, but for rounding. */
function reached(time: number, boundary: number): boolean {
  return time >= boundary - TIME_TOLERANCE;
}

/** How one repetition of a segment runs, whatever the segment's kind. */
interface Timing {
  /** Movement time at its start. */
  readonly from: number;
  /** Movement time at its end. */
  readonly to: number;
  /** Movement seconds per second; 0 while the figure stands still. */
  readonly speed: number;
  /** Seconds of real time. */
  readonly duration: number;
  readonly repeat: number;
  /** Empty while the figure stands still. */
  readonly turns: readonly Turn[];
  /** Seconds from the start of a repetition to `at`, a time as a cue's `at`. */
  startOf(at: number): number;
}

const NO_TURNS: readonly Turn[] = Object.freeze([]);

function timingOf(segment: LessonSegment, movementDuration: number): Timing {
  switch (segment.kind) {
    case 'explain':
    case 'hold': {
      const { time, duration } = segment;
      const startOf = (at: number) => at;
      return { from: time, to: time, speed: 0, duration, repeat: 1, turns: NO_TURNS, startOf };
    }
    case 'demonstrate': {
      const { from, to, speed, repeat, turns = NO_TURNS } = segment;
      const duration = (to - from) / speed;
      const startOf = (at: number) => (at - from) / speed;
      return { from, to, speed, duration, repeat, turns, startOf };
    }
    case 'practise':
      return {
        from: 0,
        to: movementDuration,
        speed: 1,
        duration: movementDuration,
        repeat: segment.repeat,
        turns: segment.turns ?? NO_TURNS,
        startOf: (at) => at,
      };
  }
}

/**
 * The movement `segment` plays. Segment types have no joint names of their own, but
 * a segment's movement is for the same skeleton as the lesson's, hence the cast.
 */
function movementOf<J extends string>(lesson: Lesson<J>, segment: LessonSegment): Movement<J> {
  return (segment.movement as Movement<J> | undefined) ?? lesson.movement;
}

/** One repetition of a segment. */
interface Round<J extends string> {
  readonly segment: number;
  readonly repetition: number;
  readonly movement: Movement<J>;
  readonly timing: Timing;
  readonly cues: readonly Cue[];
  readonly startPose: Pose<J>;
  /** The blend the plan has before this round, or `null` for none. */
  readonly blend: Transition<J> | null;
  /** Seconds from the start of the segment, its first repetition, to this round. */
  readonly segmentOffset: number;
}

/** The blend from one pose to another, or `null` where they do not differ. */
function blendBetween<J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  from: Pose<J>,
  to: Pose<J>,
): Transition<J> | null {
  const transition = planTransition(movement, skeleton, from, to);
  return transition.duration > 0 ? transition : null;
}

/** Every repetition of every segment, in order, with the blends the plan needs. */
function layOut<J extends string>(lesson: Lesson<J>, skeleton: Skeleton<J>): readonly Round<J>[] {
  const rounds: Round<J>[] = [];
  let previousEnd: Pose<J> | null = null;
  lesson.segments.forEach((segment, index) => {
    const movement = movementOf(lesson, segment);
    const timing = timingOf(segment, movement.duration);
    const startPose = evaluate(movement, skeleton, timing.from);
    const endPose = timing.speed === 0 ? startPose : evaluate(movement, skeleton, timing.to);
    const into =
      previousEnd === null ? null : blendBetween(movement, skeleton, previousEnd, startPose);
    // The same between any two repetitions, so planned once.
    const again = timing.repeat > 1 ? blendBetween(movement, skeleton, endPose, startPose) : null;
    let segmentOffset = 0;
    for (let repetition = 0; repetition < timing.repeat; repetition++) {
      const blend = repetition === 0 ? into : again;
      if (repetition > 0 && blend !== null) {
        segmentOffset += blend.duration;
      }
      rounds.push({
        segment: index,
        repetition,
        movement,
        timing,
        cues: segment.cues,
        startPose,
        blend,
        segmentOffset,
      });
      segmentOffset += timing.duration;
    }
    previousEnd = endPose;
  });
  return rounds;
}

/** The plan to report: the rounds and the blends before them, with their times. */
function planSpans<J extends string>(
  lesson: Lesson<J>,
  rounds: readonly Round<J>[],
): { readonly spans: readonly PlannedSpan[]; readonly totalDuration: number } {
  const spans: PlannedSpan[] = [];
  let start = 0;
  const add = (kind: PlannedSpan['kind'], round: Round<J>, duration: number): void => {
    const { segment, repetition } = round;
    const { label } = lesson.segments[segment];
    const own = label !== undefined && { label };
    spans.push(Object.freeze({ kind, segment, repetition, ...own, start, duration }));
    start += duration;
  };
  for (const round of rounds) {
    if (round.blend !== null) {
      add('blend', round, round.blend.duration);
    }
    add(lesson.segments[round.segment].kind, round, round.timing.duration);
  }
  return { spans: Object.freeze(spans), totalDuration: start };
}

/** Where a session is. Immutable, so a pose belongs to one position. */
interface Position<J extends string> {
  /** Index of the round. */
  readonly round: number;
  /** While blending into the round: that blend. */
  readonly blend: Transition<J> | null;
  /** Session time at which the round, or the blend into it, began. */
  readonly began: number;
  /** Seconds since then. */
  readonly elapsed: number;
}

const NONE_SKIPPED: readonly number[] = Object.freeze([]);

/** Whether two snapshots hold the same values. */
function sameSnapshot(a: SessionSnapshot, b: SessionSnapshot): boolean {
  return (Object.keys(a) as (keyof SessionSnapshot)[]).every((key) => a[key] === b[key]);
}

/**
 * Creates a session for `lesson` (see `Session` in `types.ts`), in `ready`.
 * Throws a `RangeError` with every problem if the lesson is not valid.
 */
export function createSession<J extends string>(
  lesson: Lesson<J>,
  skeleton: Skeleton<J>,
): Session<J> {
  const problems = validateLesson(lesson);
  if (problems.length > 0) {
    throw new RangeError(`Invalid lesson: ${problems.join('; ')}`);
  }

  const rounds = layOut(lesson, skeleton);
  const { spans, totalDuration } = planSpans(lesson, rounds);
  const start: Position<J> = { round: 0, blend: null, began: 0, elapsed: 0 };

  let state: SessionState = 'ready';
  let position = start;
  let skipped = NONE_SKIPPED;
  let cue: ActiveCue | null = null;
  /** How many cues of the current round have started. */
  let cuesStarted = 0;
  /** How many cues have started in the life of the session. */
  let activations = 0;

  let snapshot = takeSnapshot();
  let pose = rounds[0].startPose;
  /** The position `pose` was computed for. */
  let posedAt = start;
  const listeners = new Set<() => void>();
  const eventListeners = new Set<(event: SessionEvent) => void>();

  /** Seconds since the segment began, 0 during the blend that leads into it. */
  function segmentTime(): number {
    const { segmentOffset } = rounds[position.round];
    if (position.blend === null) {
      return segmentOffset + position.elapsed;
    }
    // A blend between two repetitions ends at the offset; one into the segment is before it.
    return Math.max(0, segmentOffset - position.blend.duration + position.elapsed);
  }

  function takeSnapshot(): SessionSnapshot {
    const { segment, repetition } = rounds[position.round];
    return Object.freeze({
      state,
      time: position.began + position.elapsed,
      segment,
      repetition,
      segmentTime: segmentTime(),
      blending: position.blend !== null && state !== 'completed',
      cue,
      skipped,
    });
  }

  /** Takes a new snapshot and notifies if it differs, then emits `event`. */
  function publish(event?: SessionEvent): void {
    const latest = takeSnapshot();
    if (!sameSnapshot(latest, snapshot)) {
      snapshot = latest;
      for (const listener of [...listeners]) {
        listener();
      }
    }
    if (event !== undefined) {
      for (const listener of [...eventListeners]) {
        listener(event);
      }
    }
  }

  /** Starts, one by one, the cues of the current round that the position has reached. */
  function startCues(): void {
    if (position.blend !== null) {
      return;
    }
    const { cues, timing } = rounds[position.round];
    while (
      cuesStarted < cues.length &&
      reached(position.elapsed, timing.startOf(cues[cuesStarted].at))
    ) {
      const { text, breath, speak } = cues[cuesStarted];
      cuesStarted += 1;
      activations += 1;
      cue = Object.freeze({ text, breath, speak, activation: activations });
    }
  }

  /** Goes to the start of a round, or of the `blend` into it. */
  function enter(round: number, blend: Transition<J> | null, began: number): void {
    position = { round, blend, began, elapsed: 0 };
    cuesStarted = 0;
    if (rounds[round].repetition === 0) {
      cue = null;
    }
  }

  /** Goes to the start of a segment, through a blend if the pose on screen differs. */
  function goToSegment(segment: number): void {
    const round = rounds.findIndex((candidate) => candidate.segment === segment);
    const { movement, startPose } = rounds[round];
    const blend = blendBetween(movement, skeleton, getPose(), startPose);
    enter(round, blend, position.began + position.elapsed);
    startCues();
  }

  /** Back to the start, with nothing skipped and no cue. */
  function reset(): void {
    position = start;
    cuesStarted = 0;
    cue = null;
    skipped = NONE_SKIPPED;
  }

  /** Ends the session where it is, so the pose stays the one on screen. */
  function complete(): void {
    state = 'completed';
    cue = null;
    publish(Object.freeze({ type: 'completed', skipped }));
  }

  function getPose(): Pose<J> {
    if (posedAt !== position) {
      const { round, blend, elapsed } = position;
      const { movement, startPose, timing } = rounds[round];
      if (blend !== null) {
        pose = blend.poseAt(elapsed);
      } else if (timing.speed === 0) {
        pose = startPose;
      } else {
        pose = evaluate(movement, skeleton, timing.from + elapsed * timing.speed);
      }
      posedAt = position;
    }
    return pose;
  }

  return {
    lesson,
    spans,
    totalDuration,

    play() {
      if (state === 'completed') {
        reset();
      }
      state = 'playing';
      startCues();
      publish();
    },

    pause() {
      if (state === 'playing') {
        state = 'paused';
        publish();
      }
    },

    next() {
      if (state === 'ready' || state === 'completed') {
        return;
      }
      const { segment } = rounds[position.round];
      if (!skipped.includes(segment)) {
        skipped = Object.freeze([...skipped, segment].sort((a, b) => a - b));
      }
      if (segment === lesson.segments.length - 1) {
        complete();
      } else {
        goToSegment(segment + 1);
        publish();
      }
    },

    back() {
      if (state === 'ready' || state === 'completed') {
        return;
      }
      const { segment } = rounds[position.round];
      const restarts = segment === 0 || reached(segmentTime(), BACK_RESTARTS_AFTER);
      const target = restarts ? segment : segment - 1;
      if (skipped.includes(target)) {
        skipped = Object.freeze(skipped.filter((index) => index !== target));
      }
      goToSegment(target);
      publish();
    },

    exit() {
      const underWay = state === 'playing' || state === 'paused';
      const { segment } = rounds[position.round];
      state = 'ready';
      reset();
      publish(underWay ? Object.freeze({ type: 'exited', segment }) : undefined);
    },

    advance(dtMs: number) {
      if (state !== 'playing' || !(dtMs > 0)) {
        return;
      }
      let elapsed = position.elapsed + dtMs / 1000;
      // Each turn ends one round or blend and carries the leftover time into the next.
      for (;;) {
        const { round, blend, began } = position;
        const duration = blend === null ? rounds[round].timing.duration : blend.duration;
        const ends = reached(elapsed, duration);
        position = { round, blend, began, elapsed: ends ? duration : elapsed };
        startCues();
        if (!ends) {
          publish();
          return;
        }
        if (blend !== null) {
          enter(round, null, began + duration);
        } else if (round + 1 < rounds.length) {
          enter(round + 1, rounds[round + 1].blend, began + duration);
        } else {
          complete();
          return;
        }
        elapsed = Math.max(0, elapsed - duration);
      }
    },

    getPose,

    // Asked on every frame, so it reads the position and evaluates no pose.
    getTurn() {
      if (state === 'ready' || state === 'completed' || position.blend !== null) {
        return 0;
      }
      const { turns, startOf } = rounds[position.round].timing;
      const { elapsed } = position;
      const turn = turns.find(
        ({ from, to }) => reached(elapsed, startOf(from)) && !reached(elapsed, startOf(to)),
      );
      return turn?.angle ?? 0;
    },

    getSnapshot() {
      return snapshot;
    },

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    onEvent(listener: (event: SessionEvent) => void) {
      eventListeners.add(listener);
      return () => {
        eventListeners.delete(listener);
      };
    },
  };
}
