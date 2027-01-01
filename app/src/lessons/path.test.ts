// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LESSON_PATH, PATH_LESSONS } from './path';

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
  it('SHELL-9.1 a: has the 24 movements of Yang 24 in order, the first two with an address', () => {
    expect(LESSON_PATH).toHaveLength(24);
    expect(LESSON_PATH.map((lesson) => lesson.number)).toEqual(
      Array.from({ length: 24 }, (_, index) => index + 1),
    );
    expect(LESSON_PATH.map((lesson) => lesson.name)).toEqual(NAMES);
    expect(LESSON_PATH.map((lesson) => lesson.address)).toEqual([
      '/lesson/1',
      '/lesson/2',
      ...Array<null>(22).fill(null),
    ]);
  });

  it('SHELL-9.4 a: only lessons 1 and 2 have a movement player, and their lesson addresses stay', () => {
    expect(LESSON_PATH.map((lesson) => lesson.movement)).toEqual([
      '/movement/1',
      '/movement/2',
      ...Array<null>(22).fill(null),
    ]);
    expect(LESSON_PATH[0].address).toBe('/lesson/1');
    expect(LESSON_PATH[1].address).toBe('/lesson/2');
  });
});

describe('the lessons a Flow leads through', () => {
  it('LESSON-14.2 d: are the first lessons of the path, those with an address, each with a part', () => {
    const open = LESSON_PATH.filter((lesson) => lesson.address !== null);
    expect(PATH_LESSONS).toHaveLength(open.length);
    expect(open.map((lesson) => lesson.number)).toEqual(open.map((_, index) => index + 1));
    expect(PATH_LESSONS.map((lesson) => lesson.title)).toEqual(open.map((lesson) => lesson.name));
    expect(PATH_LESSONS.filter((lesson) => lesson.flow === undefined)).toEqual([]);
  });
});
