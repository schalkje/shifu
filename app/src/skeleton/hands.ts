/**
 * The shapes of the hands in a pose (decisions 1 to 3 of
 * `docs/changes/98-hand-shapes/design.md`; FIGURE-22).
 *
 * A shape is data beside the joints: this layer says how much of each shape a
 * hand has, and the view draws it.
 */

import type { HandShape, HandWeights, PoseHands } from './types';

/** The weights of one hand, each as `weightOf` gives it. */
export function handWeights(weightOf: (shape: HandShape) => number): HandWeights {
  return {
    relaxed: weightOf('relaxed'),
    settled: weightOf('settled'),
    fist: weightOf('fist'),
    hook: weightOf('hook'),
  };
}

/** A hand that has exactly `shape`: 1 for it, 0 for the others. */
export function handOfShape(shape: HandShape): HandWeights {
  return handWeights((other) => (other === shape ? 1 : 0));
}

/** Both hands relaxed: the hands of a pose that says nothing about them. */
export const RELAXED_HANDS: PoseHands = Object.freeze({
  left: Object.freeze(handOfShape('relaxed')),
  right: Object.freeze(handOfShape('relaxed')),
});

/** The hands of a pose; `RELAXED_HANDS` if it has none. */
export function handsOf(pose: { readonly hands?: PoseHands }): PoseHands {
  return pose.hands ?? RELAXED_HANDS;
}
