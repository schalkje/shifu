/**
 * Lesson 1, commencing form: Wuji to Qi Shi (LESSON-12; decisions 5 and 10 and
 * "The script" of `docs/changes/22-lesson-1/design.md`). The figure shows the
 * movement in five rounds, three at half speed and two at full speed, and turns
 * once in each while the arms move. The teacher speaks while it moves, with
 * fewer words in the last rounds.
 *
 * `flow` is the form in a Flow (LESSON-14; decisions 2, 7 and 8 of
 * `docs/changes/94-learn-and-flow/design.md`): the same part of the movement, with
 * words for both sides. Why it turns is in `lesson-1.md` too.
 *
 * The references each cue follows are in `lesson-1.md`, beside this file. A cue
 * changed here is changed there too.
 */

import type { PlaybackSpeed } from '../animation/types';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import type { StickPlusJointName } from '../skeleton/types';
import type { Breath, DemonstrateSegment, Lesson } from './types';

/**
 * One round: the movement from the step to the lowered arms, once, so without
 * its still start and end. Its spoken cues come at the step, as the arms start
 * to rise, on the in-breath, and as they start to lower, on the out-breath.
 * `angle` is the round's turn, degrees.
 */
function round(
  speed: PlaybackSpeed,
  angle: number,
  step: string,
  rise: string,
  lower: string,
): DemonstrateSegment {
  const cue = (at: number, text: string, breath: Breath) => ({ at, text, breath, speak: true });
  return {
    kind: 'demonstrate',
    from: 2,
    to: 14,
    speed,
    repeat: 1,
    cues: [cue(2, step, 'none'), cue(6, rise, 'in'), cue(10, lower, 'out')],
    turns: [{ from: 5, to: 12, angle }],
  };
}

export const LESSON_1: Lesson<StickPlusJointName> = {
  id: 'lesson-1',
  title: 'Commencing form',
  movement: WUJI_QISHI,
  segments: [
    round(
      0.5,
      45,
      'Welcome. This is how the form begins. Watch it once.',
      'Keep your knees soft, and stop if anything hurts.',
      'If you have a health condition, ask your care team first.',
    ),
    round(
      0.5,
      35,
      'Now move with the figure. Shift your weight to the right, and step out with the left foot.',
      'Breathe in, and let your arms float up to shoulder height.',
      'Breathe out, let your arms sink, and softly bend your knees.',
    ),
    round(
      0.5,
      35,
      'Again. Weight on the right leg, and the left foot steps to shoulder width.',
      'Breathe in as your arms rise, with your shoulders relaxed.',
      'Breathe out as your palms press down, with your back upright.',
    ),
    round(
      1,
      20,
      'A little faster. Step left.',
      'Breathe in, arms float up.',
      'Breathe out, and sink down.',
    ),
    round(1, 20, 'Once more.', 'Breathe in.', 'Breathe out. Well done.'),
  ],
  flow: {
    from: 2,
    to: 14,
    rest: 0,
    cues: [
      { at: 2, text: 'Step left.', mirroredText: 'Step right.', breath: 'none' },
      { at: 6, text: 'Breathe in, arms float up.', breath: 'in' },
      { at: 10, text: 'Breathe out, and sink down.', breath: 'out' },
    ],
    turns: [{ from: 5, to: 12, angle: 45 }],
  },
};
