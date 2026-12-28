/**
 * The lessons whose cues are recorded (decision 9 of
 * `docs/changes/58-recorded-voice/design.md`): `tools/voice/record.mjs` records
 * their spoken cues, and the tests look for them.
 *
 * The sample lesson is listed beside lesson 1 although no built page plays it,
 * because the end-to-end tests of the session and the voice play its clips
 * (decision 11 of `docs/changes/22-lesson-1/design.md`).
 */

import type { StickPlusJointName } from '../skeleton/types';
import { LESSON_1 } from './lesson-1';
import { SAMPLE_LESSON } from './sample-lesson';
import type { Lesson } from './types';

export const SHIPPED_LESSONS: readonly Lesson<StickPlusJointName>[] = [LESSON_1, SAMPLE_LESSON];
