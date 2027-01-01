// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { handOfShape, handsOf, RELAXED_HANDS } from './hands';

describe('the hands of a pose', () => {
  it('FIGURE-22.4 f: a pose without shapes has two relaxed hands, and a shape is all of it', () => {
    const relaxed = { relaxed: 1, settled: 0, fist: 0, hook: 0 };
    expect(handsOf({})).toBe(RELAXED_HANDS);
    expect(RELAXED_HANDS).toEqual({ left: relaxed, right: relaxed });
    for (const part of [RELAXED_HANDS, RELAXED_HANDS.left, RELAXED_HANDS.right]) {
      expect(Object.isFrozen(part)).toBe(true);
    }

    expect(handOfShape('relaxed')).toEqual(relaxed);
    expect(handOfShape('settled')).toEqual({ relaxed: 0, settled: 1, fist: 0, hook: 0 });
    expect(handOfShape('fist')).toEqual({ relaxed: 0, settled: 0, fist: 1, hook: 0 });
    expect(handOfShape('hook')).toEqual({ relaxed: 0, settled: 0, fist: 0, hook: 1 });

    const hands = { left: handOfShape('fist'), right: handOfShape('hook') };
    expect(handsOf({ hands })).toBe(hands);
  });
});
