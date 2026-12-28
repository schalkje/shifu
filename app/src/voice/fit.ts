/**
 * Whether the recordings of a lesson's spoken cues fit their time (VOICE-5;
 * decision 8 of `docs/changes/58-recorded-voice/design.md`). A check for authors,
 * not a rule of `validateLesson`: a lesson plays the same without a voice.
 */

import type { Lesson, LessonSegment } from '../lessons/types';
import type { Recordings } from './types';

export interface CueThatDoesNotFit {
  readonly segment: number; // index in lesson.segments
  readonly cue: number; // index in the segment's cues
  readonly text: string;
  readonly needed: number; // seconds; `Infinity` without a recording
  readonly available: number; // seconds
}

/** The length of the speech of a text; `undefined` when it is not recorded. */
export type SecondsOf = (text: string) => number | undefined;

/** Allows for rounding in the times of a cue that fits exactly. */
const TIME_TOLERANCE = 1e-9;

/** The longest recording of a text over all voices; `undefined` when a voice has none. */
export function longestRecording({ voices, clips }: Recordings): SecondsOf {
  return (text) => {
    if (!Object.hasOwn(clips, text)) {
      return undefined;
    }
    const { seconds } = clips[text];
    return voices.every(({ id }) => Object.hasOwn(seconds, id))
      ? Math.max(...voices.map(({ id }) => seconds[id]))
      : undefined;
  };
}

/** Where a segment's cues end, in the unit of their `at`. */
function cuesEnd(segment: LessonSegment, movementDuration: number): number {
  switch (segment.kind) {
    case 'explain':
    case 'hold':
      return segment.duration;
    case 'demonstrate':
      return segment.to;
    case 'practise':
      return movementDuration;
  }
}

/**
 * The spoken cues that last longer than the time until the next spoken cue, or
 * the end of their segment or repetition, and those without a recording. Blends
 * do not count as time.
 */
export function cuesThatDoNotFit<J extends string>(
  lesson: Lesson<J>,
  secondsOf: SecondsOf,
): readonly CueThatDoesNotFit[] {
  return lesson.segments.flatMap((segment, segmentIndex) => {
    const end = cuesEnd(segment, lesson.movement.duration);
    const speed = segment.kind === 'demonstrate' ? segment.speed : 1;
    return segment.cues.flatMap(({ at, text, speak }, cue) => {
      if (!speak) {
        return [];
      }
      const next = segment.cues.slice(cue + 1).find((later) => later.speak);
      const needed = secondsOf(text) ?? Number.POSITIVE_INFINITY;
      const available = ((next?.at ?? end) - at) / speed;
      return needed > available + TIME_TOLERANCE
        ? [{ segment: segmentIndex, cue, text, needed, available }]
        : [];
    });
  });
}
