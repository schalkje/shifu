/**
 * The lesson path: the forms of Yang 24 in their order (decision 1 of
 * `docs/changes/23-home-progress/design.md`, SHELL-9.1; the names are fixed in
 * "The path" of its `test-design.md`), and the lessons of it that have content.
 * Data only, in a pure layer (FIGURE-14).
 */

import type { StickPlusJointName } from '../skeleton/types';
import { LESSON_1 } from './lesson-1';
import { LESSON_2 } from './lesson-2';
import type { Lesson } from './types';

/** One lesson of the path. */
export interface PathLesson {
  /** Its place in the form, from 1. */
  readonly number: number;
  /** The common English name of the movement. */
  readonly name: string;
  /** The route that opens the lesson; `null` while it has no content. */
  readonly address: string | null;
  /** The route of the movement's player; `null` while it has none. */
  readonly movement: string | null;
}

/** A lesson that has no content yet. */
function soon(number: number, name: string): PathLesson {
  return { number, name, address: null, movement: null };
}

export const LESSON_PATH: readonly PathLesson[] = [
  { number: 1, name: 'Commencing form', address: '/lesson/1', movement: '/movement/1' },
  { number: 2, name: "Part the wild horse's mane", address: '/lesson/2', movement: '/movement/2' },
  soon(3, 'White crane spreads its wings'),
  soon(4, 'Brush knee and step forward'),
  soon(5, 'Play the lute'),
  soon(6, 'Repulse the monkey'),
  soon(7, "Grasp the sparrow's tail, left"),
  soon(8, "Grasp the sparrow's tail, right"),
  soon(9, 'Single whip'),
  soon(10, 'Wave hands like clouds'),
  // The form does single whip twice.
  soon(11, 'Single whip'),
  soon(12, 'High pat on horse'),
  soon(13, 'Kick with the right heel'),
  soon(14, 'Strike the ears with both fists'),
  soon(15, 'Turn and kick with the left heel'),
  soon(16, 'Snake creeps down, left'),
  soon(17, 'Snake creeps down, right'),
  soon(18, 'Fair lady works the shuttles'),
  soon(19, 'Needle at sea bottom'),
  soon(20, 'Fan through the back'),
  soon(21, 'Turn, deflect, parry and punch'),
  soon(22, 'Apparent close-up'),
  soon(23, 'Cross hands'),
  soon(24, 'Closing form'),
];

/**
 * The lessons of the path that have content, which a Flow can lead through: the
 * first ones, without a gap, so lesson n is at index n - 1.
 */
export const PATH_LESSONS: readonly Lesson<StickPlusJointName>[] = [LESSON_1, LESSON_2];
