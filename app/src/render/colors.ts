/**
 * The view's default colours: the palette after the reference image of #5
 * (decision 6 of `docs/changes/5-stick-plus-figure/design.md`), used when
 * `createView` is given no colours (decision 5 of
 * `docs/changes/17-app-shell/design.md`). Kept free of Three.js so any test can
 * import it; the e2e pixel classes repeat these values as literals.
 */

import type { ViewColors } from './types';

/** The canvas background, and the ground between the grid lines. */
export const BACKGROUND_COLOR = 0x353538;

/** The limbs, the spine, the shoulder and pelvis bars, the head, the backs of the hands, the feet. */
export const SEGMENT_COLOR = 0x1a8c8a;

/** The joint spheres, the palm side of each hand and the face marker. */
export const JOINT_COLOR = 0xa3d9cf;

/** The ground grid's lines. */
export const GRID_COLOR = 0x5a5a5e;

/** The four colours above, as `createView` takes them. */
export const DEFAULT_VIEW_COLORS: ViewColors = {
  background: BACKGROUND_COLOR,
  grid: GRID_COLOR,
  segment: SEGMENT_COLOR,
  joint: JOINT_COLOR,
};
