/**
 * How far a session is in its lesson, for the progress bar (LESSON-10.1;
 * decision 6 of `docs/changes/59-lesson-screen/design.md`, the rules in
 * "lessons/lesson-progress.ts" of its `test-design.md`). One part for each
 * segment, computed from the session's plan and a snapshot of it. A segment's own
 * label is decision 6 of `docs/changes/94-learn-and-flow/design.md` (LESSON-10.3).
 */

import type { PlannedSpan, SessionSnapshot } from './types';

export interface ProgressPart {
  /** Planned seconds of the segment. */
  readonly seconds: number;
  /** The share played, 0 to 1. */
  readonly played: number;
}

export interface LessonProgress {
  /** One for each segment. */
  readonly parts: readonly ProgressPart[];
  /** Whole, 0 to 100. */
  readonly percent: number;
  /** `Completed`, else the current segment's own label, else `Round <n> of <m>`. */
  readonly label: string;
}

/**
 * The planned seconds of each segment: its repetitions and the blends between
 * them. The blend that leads into it is not counted, as the segment's time
 * stands at 0 during it.
 */
function secondsPerSegment(spans: readonly PlannedSpan[]): readonly number[] {
  const seconds: number[] = [];
  for (const { kind, segment, repetition, duration } of spans) {
    const leadsIn = kind === 'blend' && repetition === 0;
    seconds[segment] = (seconds[segment] ?? 0) + (leadsIn ? 0 : duration);
  }
  return seconds;
}

/** The progress of the session with the plan `spans` at `snapshot`. */
export function lessonProgress(
  spans: readonly PlannedSpan[],
  snapshot: SessionSnapshot,
): LessonProgress {
  const { state, segment, segmentTime } = snapshot;
  const completed = state === 'completed';
  // Segments before the current one count as played, also when they were skipped.
  const parts = secondsPerSegment(spans).map((seconds, index) => {
    if (completed || index < segment) {
      return { seconds, played: 1 };
    }
    const played = index === segment ? Math.min(1, Math.max(0, segmentTime / seconds)) : 0;
    return { seconds, played };
  });

  if (completed) {
    return { parts, percent: 100, label: 'Completed' };
  }
  let total = 0;
  let done = 0;
  for (const { seconds, played } of parts) {
    total += seconds;
    done += played * seconds;
  }
  // Rounded down, so that 100 means completed; the term absorbs rounding errors.
  const percent = Math.floor((100 * done) / total + 1e-9);
  const own = spans.find((span) => span.segment === segment)?.label;
  return { parts, percent, label: own ?? `Round ${segment + 1} of ${parts.length}` };
}
