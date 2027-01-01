/**
 * The lessons and Flows whose cues are recorded (decision 9 of
 * `docs/changes/58-recorded-voice/design.md`): `tools/voice/record.mjs` records
 * their spoken cues, and the tests look for them.
 *
 * The sample lesson is listed beside the lessons of the path although no built
 * page plays it, because the end-to-end tests of the session and the voice play its clips
 * (decision 11 of `docs/changes/22-lesson-1/design.md`).
 *
 * The Flows are those of each lesson and the main Flow of each number of lessons
 * learned (decision 8 of `docs/changes/94-learn-and-flow/design.md`), with three
 * pairs of rounds, which hold every text of one and two. They come last, so that
 * the texts recorded for the lessons keep their place in the list. The app does not
 * import this file: it makes the one Flow it plays.
 */

import type { StickPlusJointName } from '../skeleton/types';
import { lessonFlow, mainFlow } from './flow';
import { PATH_LESSONS } from './path';
import { SAMPLE_LESSON } from './sample-lesson';
import type { Lesson } from './types';

const FLOWS = PATH_LESSONS.flatMap((_, index) => [
  lessonFlow(String(index + 1), '3'),
  mainFlow(index + 1),
]).filter((flow) => flow !== null);

export const SHIPPED_LESSONS: readonly Lesson<StickPlusJointName>[] = [
  ...PATH_LESSONS,
  SAMPLE_LESSON,
  ...FLOWS,
];
