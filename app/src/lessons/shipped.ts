/**
 * The lessons that ship with the app (decision 9 of
 * `docs/changes/58-recorded-voice/design.md`). Their spoken cues are the ones
 * that are recorded (`tools/voice/record.mjs`) and that the tests look for.
 */

import type { StickPlusJointName } from '../skeleton/types';
import { SAMPLE_LESSON } from './sample-lesson';
import type { Lesson } from './types';

export const SHIPPED_LESSONS: readonly Lesson<StickPlusJointName>[] = [SAMPLE_LESSON];
