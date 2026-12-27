// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LESSON_PATH } from './path';

/** "The path" of the test design, in order. */
const NAMES = [
  'Commencing form',
  "Part the wild horse's mane",
  'White crane spreads its wings',
  'Brush knee and step forward',
  'Play the lute',
  'Repulse the monkey',
  "Grasp the sparrow's tail, left",
  "Grasp the sparrow's tail, right",
  'Single whip',
  'Wave hands like clouds',
  'Single whip',
  'High pat on horse',
  'Kick with the right heel',
  'Strike the ears with both fists',
  'Turn and kick with the left heel',
  'Snake creeps down, left',
  'Snake creeps down, right',
  'Fair lady works the shuttles',
  'Needle at sea bottom',
  'Fan through the back',
  'Turn, deflect, parry and punch',
  'Apparent close-up',
  'Cross hands',
  'Closing form',
];

describe('the lesson path', () => {
  it('SHELL-9.1 a: has the 24 movements of Yang 24 in order, only the first with an address', () => {
    expect(LESSON_PATH).toHaveLength(24);
    expect(LESSON_PATH.map((lesson) => lesson.number)).toEqual(
      Array.from({ length: 24 }, (_, index) => index + 1),
    );
    expect(LESSON_PATH.map((lesson) => lesson.name)).toEqual(NAMES);
    expect(LESSON_PATH.map((lesson) => lesson.address)).toEqual([
      '/lesson/1',
      ...Array<null>(23).fill(null),
    ]);
  });
});
