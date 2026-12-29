# Design: Lesson layout for a phone held sideways

Part of the [change folders](../README.md).

- **Issue:** #57, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #57, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** `test-design.md`, written by T1.
- **Spec deltas:** [lessons](specs/lessons/delta.md) and [app shell](specs/app-shell/delta.md).

## Approach

One media query in [`screens.css`](../../../app/src/ui/screens.css) puts the
figure and the lesson's controls side by side instead of one above the other.
The markup and the code stay as they are, so the order for Tab and for a screen
reader does too. Every other size keeps its rules.

The layout was tried with injected CSS in Chromium, with the longest caption of
lesson 1 (91 characters), at 932 × 430, 844 × 390, 844 × 340, 667 × 375,
667 × 325 and 568 × 320 CSS px. The lower ones are what a browser's toolbars
leave. The caption had room above and below at all of them, 14 px at the least.

## Decisions

1. **A column beside the figure.** The figure stands on the left over the full
   height; on the right are the progress bar, the caption and the buttons, from
   top to bottom. The owner chose this on 2026-12-29 over a slim row below the
   figure.
2. **When it applies:** `(orientation: landscape) and (max-height: 30rem) and
   (min-width: 35rem)`. The height keeps laptops out; the width keeps out a page
   zoomed to 400 %, which is as low but much narrower. 35rem is 560 px, so the
   smallest phone in use, 568 px wide sideways, gets it.
3. **The column's width** is 34 % of the page, but at least 16rem, which three
   buttons and the longest caption need, and at most 20rem, so that the figure
   gets the rest. Its width does not depend on the caption, so the canvas keeps
   its size while cues change (LESSON-9).
4. **The caption takes the height that is left** between the progress bar and
   the buttons, and stands in its middle. The buttons stay at the lower edge and
   never move. On a page at most 19rem (304 px) high, what a browser's toolbars
   leave of a small phone, its text is 20 px instead of 24, or the longest
   caption would touch the buttons (found in the final review).
5. **Six buttons in two rows of three,** all of one width: Play or Pause, Back
   and Next above, Exit, Mute and More below. Without Mute (VOICE-4.1) the last
   place stays empty.
6. **More opens over the figure,** from the column's left edge, as high as the
   page at most and never wider than the canvas. While it slides, the part that
   would lie over the column is clipped, as it is on an upright phone.

## Where it lands

- `app/src/ui/screens.css`: the layout (decisions 1 to 6).
- `docs/specs/app-shell/spec.md`: the delta, SHELL-4.3.
- `app/README.md`: the lesson page on a phone held sideways.
- `app/e2e/lesson-screen.spec.ts`: the tests of SHELL-4.3.

`docs/architecture/README.md` does not describe the layout of the screens, so it
does not change.

## Risks

- A longer caption in a later lesson does not fit in the column. The caption test
  of LESSON-9.4 measures every caption of the path at 844 × 390, and T1 adds the
  smallest size of this layout.
- The other layouts change by accident. The present tests of LESSON-9.4 and
  SHELL-4.1 measure them, and T4 compares the upright phone and the laptop with
  sizes measured before the change.
