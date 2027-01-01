/**
 * Lesson 2, Part the wild horse's mane (LESSON-13; decision 5 and "The script"
 * of `docs/changes/24-lesson-2/design.md`). The figure shows the movement in six
 * rounds: the left bow step twice at half speed, the right one twice, then the
 * whole movement twice at full speed. It turns once in every other round, so
 * that a round seen from the side is followed by one seen from the front.
 *
 * `flow` is the form in a Flow (LESSON-14; decisions 2, 7 and 8 of
 * `docs/changes/94-learn-and-flow/design.md`): the three bow steps, with words for
 * both sides and a turn for each step. Why it turns is in `lesson-2.md` too.
 *
 * The references each cue follows are in `lesson-2.md`, beside this file. A cue
 * changed here is changed there too.
 */

import type { PlaybackSpeed } from '../animation/types';
import { PART_MANE } from '../movements/part-mane';
import type { StickPlusJointName } from '../skeleton/types';
import type { Breath, DemonstrateSegment, Lesson } from './types';

/** A spoken cue: its movement time in seconds, its text and the breath it names. */
type Line = readonly [at: number, text: string, breath?: Breath];

/**
 * One round: the movement from `from` to `to`, once. `angle` is the round's
 * turn in degrees, which starts 1 s into the range and ends 1 s before its end;
 * 0 for a round without one.
 */
function round(
  from: number,
  to: number,
  speed: PlaybackSpeed,
  angle: number,
  lines: readonly Line[],
): DemonstrateSegment {
  return {
    kind: 'demonstrate',
    from,
    to,
    speed,
    repeat: 1,
    cues: lines.map(([at, text, breath = 'none']) => ({ at, text, breath, speak: true })),
    ...(angle !== 0 && { turns: [{ from: from + 1, to: to - 1, angle }] }),
  };
}

export const LESSON_2: Lesson<StickPlusJointName> = {
  id: 'lesson-2',
  title: "Part the wild horse's mane",
  movement: PART_MANE,
  segments: [
    round(1, 9, 0.5, 35, [
      [1, "Welcome back. Watch how the hands part the wild horse's mane."],
      [4, 'The left heel lands first.'],
      [5.5, 'The hands part as the weight moves forward. Stop if anything hurts.'],
    ]),
    round(1, 9, 0.5, 0, [
      [1, 'Now with the figure. Breathe in, right toes out, left foot in, and hold a ball.', 'in'],
      [4, 'Step out, left heel first.'],
      [5.5, 'Breathe out. The left hand opens upward, and the right hand sinks to the hip.', 'out'],
    ]),
    round(9, 17, 0.5, -35, [
      [9, 'Now the right side. Breathe in, sit back, left toes out, and hold the ball.', 'in'],
      [12, 'Step out, right heel first.'],
      [13.5, 'Breathe out. The right hand opens, and the left hand sinks to the hip.', 'out'],
    ]),
    round(9, 17, 0.5, 0, [
      [9, 'Again. Breathe in, the left hand on top of the ball, the right foot in.', 'in'],
      [12, 'The heel, then the whole foot.'],
      [13.5, 'Breathe out, turn from the waist, and keep your back upright.', 'out'],
    ]),
    round(1, 25, 1, 20, [
      [1, 'Now as in the form, left side first. Breathe in.', 'in'],
      [5.5, 'Breathe out, and part the hands.', 'out'],
      [9, 'Breathe in, and hold the ball.', 'in'],
      [13.5, 'Breathe out, to the right.', 'out'],
      [17, 'Breathe in, left side again.', 'in'],
      [21.5, 'Breathe out, shoulders relaxed.', 'out'],
    ]),
    round(1, 25, 1, -20, [
      [1, 'Once more. Breathe in.', 'in'],
      [5.5, 'Breathe out, left hand opens.', 'out'],
      [9, 'In, and hold the ball.', 'in'],
      [13.5, 'Out, right hand opens.', 'out'],
      [17, 'And in.', 'in'],
      [21.5, 'And out. Well done.', 'out'],
    ]),
  ],
  flow: {
    from: 1,
    to: 25,
    rest: 8,
    cues: [
      { at: 1, text: 'Breathe in, and hold the ball.', breath: 'in' },
      {
        at: 5.5,
        text: 'Breathe out, left hand opens.',
        mirroredText: 'Breathe out, right hand opens.',
        breath: 'out',
      },
      { at: 9, text: 'In, and hold the ball.', breath: 'in' },
      {
        at: 13.5,
        text: 'Breathe out, right hand opens.',
        mirroredText: 'Breathe out, left hand opens.',
        breath: 'out',
      },
      { at: 17, text: 'In, and hold the ball.', breath: 'in' },
      {
        at: 21.5,
        text: 'Breathe out, left hand opens.',
        mirroredText: 'Breathe out, right hand opens.',
        breath: 'out',
      },
    ],
    turns: [
      { from: 2, to: 8, angle: 35 },
      { from: 10, to: 16, angle: -35 },
      { from: 18, to: 24, angle: 35 },
    ],
  },
};
