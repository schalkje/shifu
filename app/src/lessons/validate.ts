/**
 * The lesson validator (LESSON-1.1, LESSON-1.2; decision 3 of
 * `docs/changes/20-guided-session/design.md`, the rules in "Validator rules"
 * of its `test-design.md`).
 *
 * It returns every problem, not only the first. A message is
 * `<path>: <reason>`, the path being `segments`, `segments[i].<field>` or
 * `segments[i].cues[j].at`, with at most one message per path. They come in
 * the order of the segments, then of the fields in `types.ts`, then of the
 * cues. A check that needs another field is made only when that field is
 * valid. `id`, `title`, cue texts and the movement itself are not checked.
 */

import { PLAYBACK_SPEEDS } from '../animation/types';
import type { Cue, Lesson, LessonSegment } from './types';

/** The times a cue of a segment may start at, seconds: `[start, end)`. */
interface CueRange {
  readonly start: number;
  readonly end: number;
}

/** Records a problem at `path`. */
type Report = (path: string, reason: string) => void;

/** Whether `time` is a movement time: finite and within `[0, duration]`. */
function isMovementTime(time: number, duration: number): boolean {
  return Number.isFinite(time) && time >= 0 && time <= duration;
}

function checkRepeat(repeat: number, path: string, report: Report): void {
  if (!Number.isInteger(repeat) || repeat < 1) {
    report(`${path}.repeat`, `must be a whole number of at least 1, got ${repeat}`);
  }
}

/**
 * Checks the segment's own fields and returns the range its cues must lie in,
 * or `null` when a field the range depends on is invalid.
 */
function checkFields(
  segment: LessonSegment,
  movementDuration: number,
  path: string,
  report: Report,
): CueRange | null {
  const outsideMovement = (time: number) =>
    `must be a time within 0 to ${movementDuration} s, got ${time}`;

  switch (segment.kind) {
    case 'explain':
    case 'hold': {
      const { time, duration } = segment;
      if (!isMovementTime(time, movementDuration)) {
        report(`${path}.time`, outsideMovement(time));
      }
      if (!Number.isFinite(duration) || duration <= 0) {
        report(`${path}.duration`, `must be more than 0 s and finite, got ${duration}`);
        return null;
      }
      return { start: 0, end: duration };
    }
    case 'demonstrate': {
      const { from, to, speed, repeat } = segment;
      const fromValid = isMovementTime(from, movementDuration);
      if (!fromValid) {
        report(`${path}.from`, outsideMovement(from));
      }
      let toValid = isMovementTime(to, movementDuration);
      if (!toValid) {
        report(`${path}.to`, outsideMovement(to));
      } else if (fromValid && to <= from) {
        toValid = false;
        report(`${path}.to`, `must be after from (${from} s), got ${to}`);
      }
      if (!PLAYBACK_SPEEDS.includes(speed)) {
        report(`${path}.speed`, `must be one of ${PLAYBACK_SPEEDS.join(', ')}, got ${speed}`);
      }
      checkRepeat(repeat, path, report);
      return fromValid && toValid ? { start: from, end: to } : null;
    }
    case 'practise':
      checkRepeat(segment.repeat, path, report);
      return { start: 0, end: movementDuration };
  }
}

/**
 * Checks that each cue's `at` is finite, within `range` if that is known, and
 * after the `at` before it if that one is finite and within the range.
 */
function checkCues(
  cues: readonly Cue[],
  range: CueRange | null,
  path: string,
  report: Report,
): void {
  let previous: number | null = null;
  cues.forEach(({ at }, j) => {
    const cuePath = `${path}.cues[${j}].at`;
    let valid = false;
    if (!Number.isFinite(at)) {
      report(cuePath, `must be finite, got ${at}`);
    } else if (range !== null && (at < range.start || at >= range.end)) {
      report(cuePath, `must be at least ${range.start} and before ${range.end} s, got ${at}`);
    } else {
      valid = true;
      if (previous !== null && at <= previous) {
        report(cuePath, `must be after the cue before it (${previous} s), got ${at}`);
      }
    }
    previous = valid ? at : null;
  });
}

/** Every problem of `lesson`, one message each; an empty list means it is valid. */
export function validateLesson<J extends string>(lesson: Lesson<J>): readonly string[] {
  const problems: string[] = [];
  const report: Report = (path, reason) => {
    problems.push(`${path}: ${reason}`);
  };

  if (lesson.segments.length === 0) {
    report('segments', 'a lesson needs at least one segment');
  }
  lesson.segments.forEach((segment, i) => {
    const path = `segments[${i}]`;
    const range = checkFields(segment, lesson.movement.duration, path, report);
    checkCues(segment.cues, range, path, report);
  });
  return problems;
}
