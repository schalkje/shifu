/**
 * A sample lesson on the planted test movement (decision 13 of
 * `docs/changes/20-guided-session/design.md`), with one segment of each kind.
 * With the blends between its segments and repetitions it lasts 49 s.
 *
 * Only the tests and the development server use it. It claims no teaching
 * authority: its cues show how a session works, not how a movement should be
 * taught. Its values are fixed in "The sample lesson" of the folder's
 * `test-design.md`; its one turn (decision 9 of
 * `docs/changes/59-lesson-screen/design.md`) in that of the `test-design.md`
 * there.
 */

import { TEST_PLANTED } from '../movements/test-planted';
import type { StickPlusJointName } from '../skeleton/types';
import type { Breath, Cue, Lesson } from './types';

/** A cue at `at` seconds (see `Cue`), spoken unless `speak` is false. */
function cue(at: number, text: string, breath: Breath = 'none', speak = true): Cue {
  return { at, text, breath, speak };
}

export const SAMPLE_LESSON: Lesson<StickPlusJointName> = {
  id: 'sample-wuji-qishi',
  title: 'Raising and lowering the arms',
  movement: TEST_PLANTED,
  segments: [
    {
      kind: 'explain',
      time: 0,
      duration: 3,
      cues: [
        cue(0, 'Raise and lower the arms.'),
        cue(1.5, 'Watch the figure first.', 'none', false),
      ],
    },
    {
      kind: 'demonstrate',
      from: 2,
      to: 6,
      speed: 0.5,
      repeat: 2,
      cues: [cue(2.5, 'Breathe in as the arms rise.', 'in'), cue(5, 'Keep the shoulders relaxed.')],
    },
    {
      kind: 'hold',
      time: 6,
      duration: 2,
      cues: [cue(0.5, 'Breathe softly.')],
    },
    {
      kind: 'practise',
      repeat: 2,
      cues: [
        cue(0, 'Follow the figure.'),
        cue(2, 'Breathe in, arms up.', 'in'),
        cue(6, 'Breathe out, arms down.', 'out'),
        cue(10, 'Stand still.'),
      ],
      turns: [{ from: 2, to: 8, angle: 30 }],
    },
  ],
};
