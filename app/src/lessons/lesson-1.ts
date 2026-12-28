/**
 * Lesson 1, commencing form: Wuji to Qi Shi (LESSON-10; decision 5 and "The
 * script" of `docs/changes/22-lesson-1/design.md`). It explains, shows each
 * part at half speed, holds, and then practises the whole movement four times,
 * the last two with fewer words.
 *
 * The references each cue follows are in `lesson-1.md`, beside this file. A cue
 * changed here is changed there too.
 */

import { WUJI_QISHI } from '../movements/wuji-qishi';
import type { StickPlusJointName } from '../skeleton/types';
import type { Breath, Cue, Lesson } from './types';

/** A cue at `at` seconds (see `Cue`), spoken unless `speak` is false. */
function cue(at: number, text: string, breath: Breath = 'none', speak = true): Cue {
  return { at, text, breath, speak };
}

export const LESSON_1: Lesson<StickPlusJointName> = {
  id: 'lesson-1',
  title: 'Commencing form',
  movement: WUJI_QISHI,
  segments: [
    {
      kind: 'explain',
      time: 0,
      duration: 24,
      cues: [
        cue(0, 'Welcome. You will learn how the form begins.'),
        cue(4, 'Keep your knees soft, never locked.'),
        cue(8, 'If anything hurts, stop and rest.'),
        cue(12, 'If you have a health condition, ask your care team first.'),
        cue(18, 'Stand where you can see the whole figure.'),
      ],
    },
    {
      kind: 'explain',
      time: 0,
      duration: 30,
      cues: [
        cue(0, 'Stand with your feet together.'),
        cue(4, 'Let your arms hang at your sides.'),
        cue(8, 'Keep your body upright and relaxed.'),
        cue(12, 'Imagine your head is gently held from above.'),
        cue(17, 'Tuck your chin in slightly.'),
        cue(21, 'Breathe naturally, through your nose.'),
        cue(25, 'This quiet standing is called Wuji.', 'none', false),
      ],
    },
    {
      kind: 'hold',
      time: 0,
      duration: 14,
      cues: [
        cue(0, 'Stand like this with the figure.'),
        cue(5, 'Let your shoulders relax.'),
        cue(9, 'Let your breath come and go.'),
      ],
    },
    {
      kind: 'explain',
      time: 2,
      duration: 14,
      cues: [
        cue(0, 'Next, the left foot steps out.'),
        cue(4, 'First, move your weight onto your right leg.'),
        cue(9, 'Then step left, as wide as your shoulders.'),
      ],
    },
    {
      kind: 'demonstrate',
      from: 2,
      to: 6,
      speed: 0.5,
      repeat: 2,
      cues: [
        cue(2, 'Weight onto the right leg.'),
        cue(3.5, 'Breathe out, and step left.', 'out'),
        cue(5, 'Weight in the middle.'),
      ],
    },
    {
      kind: 'hold',
      time: 6,
      duration: 10,
      cues: [
        cue(0, 'Your feet are now shoulder-width apart.'),
        cue(5, 'Stand steady, without swaying.'),
      ],
    },
    {
      kind: 'explain',
      time: 6,
      duration: 18,
      cues: [
        cue(0, 'Now the arms rise in front of you.'),
        cue(4, 'Lift them slowly to shoulder height, palms down.'),
        cue(9, 'Let them float up. Do not use force.'),
        cue(14, 'Keep your shoulders down.'),
      ],
    },
    {
      kind: 'demonstrate',
      from: 6,
      to: 10,
      speed: 0.5,
      repeat: 2,
      cues: [cue(6, 'Breathe in as the arms rise.', 'in'), cue(8.5, 'Shoulders stay down.')],
    },
    {
      kind: 'hold',
      time: 10,
      duration: 8,
      cues: [
        cue(0, 'Arms at shoulder height, elbows a little bent.'),
        cue(4.5, 'Breathe naturally.'),
      ],
    },
    {
      kind: 'explain',
      time: 10,
      duration: 18,
      cues: [
        cue(0, 'Now the arms sink and the knees bend.'),
        cue(5, 'Press your palms down to your belly.'),
        cue(9, 'Bend your knees only a little.'),
        cue(13, 'Keep your back upright.'),
      ],
    },
    {
      kind: 'demonstrate',
      from: 10,
      to: 14,
      speed: 0.5,
      repeat: 2,
      cues: [
        cue(10, 'Breathe out as the arms sink.', 'out'),
        cue(12.5, 'Knees bend, back upright.'),
      ],
    },
    {
      kind: 'hold',
      time: 14,
      duration: 12,
      cues: [
        cue(0, 'Stay here, with your knees soft.'),
        cue(4, 'Palms face down, in front of your belly.'),
        cue(8, 'Breathe naturally.'),
      ],
    },
    {
      kind: 'explain',
      time: 0,
      duration: 10,
      cues: [cue(0, 'Now the whole movement, four times.'), cue(5, 'Move with the figure.')],
    },
    {
      kind: 'practise',
      repeat: 2,
      cues: [
        cue(0, 'Stand quietly.'),
        cue(2, 'Breathe out and step left.', 'out'),
        cue(6, 'Breathe in, arms rise.', 'in'),
        cue(10, 'Breathe out, arms sink.', 'out'),
        cue(14, 'Knees stay soft.'),
      ],
    },
    {
      kind: 'explain',
      time: 0,
      duration: 6,
      cues: [cue(0, 'Twice more, with fewer words from me.')],
    },
    {
      kind: 'practise',
      repeat: 2,
      cues: [cue(6, 'Breathe in.', 'in'), cue(10, 'Breathe out.', 'out')],
    },
    {
      kind: 'hold',
      time: 16,
      duration: 12,
      cues: [
        cue(0, 'Well done. That is how the form begins.'),
        cue(5, 'Practise it again whenever you like.'),
      ],
    },
  ],
};
