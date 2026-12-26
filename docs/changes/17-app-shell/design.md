# Design: Design system and app shell

Part of the [change folders](../README.md).

- **Issue:** #17, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #17, with the Tests table and the
  risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** [app-shell](specs/app-shell/delta.md),
  [figure-animation](specs/figure-animation/delta.md),
  [lessons](specs/lessons/delta.md).

## Approach

React takes over the whole page: a hash router shows a Home screen or a Lesson
screen. The Lesson screen holds the canvas, a bar with Play or Pause, Restart
and "More", and a drawer with the other controls of
[`Controls.tsx`](../../../app/src/ui/Controls.tsx). The Three.js view stays
imperative behind `createView`
([ADR 0008](../../adr/0008-ui-framework-react.md)).

Colours, type sizes and spacing are CSS custom properties with a light and a
dark set, chosen by `prefers-color-scheme`. The figure's colours are in the
same stylesheet and are passed to the view as plain numbers.

#20 (pull request #34) changes the same page files. The theme, the font and
the new spec are built first. The screens start only after #34 is merged and
`origin/main` is merged into this branch.

## Decisions

1. **react-router with hash URLs.** `react-router` 8.5.5 (MIT). Any static
   host can serve the app without rewrite rules. Unknown routes and unknown
   lesson ids redirect to Home, replacing the history entry. Recorded in a new
   ADR.
2. **`#/lesson/1` shows the movement player,** as AC7 says, playing Wuji to
   Qi Shi. The sample session of #20 moves from `/` to `#/session`, with no
   link from Home, until #22 supplies the real lesson 1. `/?player` goes away.
3. **One source of colours.** `app/src/styles/tokens.css` holds every colour,
   the figure's included. `ui/theme.ts` reads the computed values and reports
   a change of `prefers-color-scheme`.
4. **The palette.** Light: text `#22252a` on `#f6f2e9`, accent `#a63d2f`.
   Dark: text `#ece7dc` on `#14181f`, accent `#e58a76`. The dark figure keeps
   segments `#1a8c8a` and joints `#a3d9cf`. The light figure has segments
   `#24474a` and mid-teal joints that are lighter than the segments (FIGURE-1)
   and at least 3:1 against the paper. T3 sets the remaining values within the
   contrast limits of SHELL-3.
5. **The view takes colours.** `createView` gets a set of colours and
   `setColors`, which recolours the materials and the clear colour and
   requests one frame. The view reads no CSS.
6. **The Lesson screen owns the view.** It creates the view when it opens and
   disposes it when it closes (FIGURE-15.3). The WebGL error message stays.
7. **A bar row of 56 px below the canvas.** It keeps its space while faded, so
   the canvas never resizes and the bar never covers the feet. At 844 × 390
   this leaves 334 px, 86 % of the height, for the canvas. The way back to
   Home floats at the top left.
8. **A non-modal drawer.** The figure stays visible while scrubbing. It is a
   bottom sheet in portrait and a side panel in landscape and on a laptop.
   Escape or "More" closes it. Closed with the keyboard, focus returns to
   "More"; closed with a mouse or by touch, focus moves to the stage, so the
   bar can fade (decided with the owner on 2026-12-26).
9. **The fade.** A faded bar ignores presses, so the first tap only brings it
   back. Keyboard focus reaching the bar also shows it. After a mouse or touch
   press in the bar, focus moves to the stage: a clicked button keeps focus,
   and the bar would otherwise never fade. A key press leaves focus where it
   is, so the bar stays for keyboard users until focus leaves it.
10. **The font is Source Serif 4** (OFL-1.1): the upright Latin file with a
    variable weight, 50 kB, from `@fontsource-variable/source-serif-4` 6.0.0.
    The file and its licence are copied into `app/src/assets/fonts/`, so it
    adds no dependency. Headings and captions use it; everything else uses the
    system sans-serif.

## Where it lands

This section is the plan's Documentation entry.

- `docs/specs/app-shell/spec.md` (new) and its row in `docs/specs/README.md`:
  the `SHELL` spec (T1).
- `docs/specs/figure-animation/spec.md`: FIGURE-1, FIGURE-9, FIGURE-10 and
  FIGURE-15 (T10).
- `docs/specs/lessons/spec.md`, which #34 adds: LESSON-9's address (T10).
- A new ADR for react-router and hash URLs, and its row in
  `docs/adr/README.md`. #34 plans 0011; Build takes the next number free on
  `main` (T8).
- `docs/architecture/README.md`: the shell, the themes, the view's lifetime,
  and React owning whole screens (T8).
- `app/README.md`: the screens, the drawer, the layout, the font and the new
  tests (T8).
- `docs/changes/README.md`: the index row for this folder (Plan).
- `README.md` and `CLAUDE.md`: no change; neither describes the screens.

## Risks

- **Merge with #20.** Handled by the order above. If #34 does not merge, Build
  stops before T10 and asks the owner.
- **Overlays in pixel tests.** A canvas screenshot also captures what lies on
  top of it, so the e2e helpers close the drawer before each shot.
- **Light-theme pixel classes.** The e2e classifier is tuned to the dark
  palette; the test design sets thresholds per theme.
- **Leaked WebGL contexts** when moving between screens: a test opens and
  leaves the Lesson screen repeatedly.
