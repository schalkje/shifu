/**
 * Whether a lesson's spoken cues fit their time (VOICE-5; decision 9 of
 * `docs/changes/21-voice-cues/design.md`). A check for authors, not a rule of
 * `validateLesson`: the real speed of a device's voice is not known.
 */

import type { Lesson, LessonSegment } from '../lessons/types';

export interface CueThatDoesNotFit {
  readonly segment: number; // index in lesson.segments
  readonly cue: number; // index in the segment's cues
  readonly text: string;
  readonly needed: number; // seconds
  readonly available: number; // seconds
}

/** Allows for rounding in the times of a cue that fits exactly. */
const TIME_TOLERANCE = 1e-9;

export function estimateSpeechSeconds(text: string): number {
  // A dash or other punctuation on its own is not spoken.
  const words = text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
  // 0.3 s for the cue and 0.4 s a word, in tenths so that the sum is exact.
  return (3 + 4 * words) / 10;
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
 * The spoken cues that are estimated to last longer than the time until the
 * next spoken cue, or the end of their segment or repetition. Blends do not
 * count as time.
 */
export function cuesThatDoNotFit<J extends string>(
  lesson: Lesson<J>,
): readonly CueThatDoesNotFit[] {
  return lesson.segments.flatMap((segment, segmentIndex) => {
    const end = cuesEnd(segment, lesson.movement.duration);
    const speed = segment.kind === 'demonstrate' ? segment.speed : 1;
    return segment.cues.flatMap(({ at, text, speak }, cue) => {
      if (!speak) {
        return [];
      }
      const next = segment.cues.slice(cue + 1).find((later) => later.speak);
      const needed = estimateSpeechSeconds(text);
      const available = ((next?.at ?? end) - at) / speed;
      return needed > available + TIME_TOLERANCE
        ? [{ segment: segmentIndex, cue, text, needed, available }]
        : [];
    });
  });
}
