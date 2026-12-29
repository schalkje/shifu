# Test design: Lesson layout for a phone held sideways

Part of the [change folder for #57](design.md).

The cases for the layout (T3) and its end-to-end tests (T4), from the decisions
in [`design.md`](design.md) and the
[spec delta](specs/app-shell/delta.md). A rule marked **(settled here)** fills a
gap. What is not named is free, and no test depends on it.

## Shared fixtures and conventions

- All cases go in `app/e2e/lesson-screen.spec.ts`, in Chromium and WebKit, and
  reuse its helpers. Test names start with `SHELL-4.3:`.
- The viewport is set before the page loads, on the paused clock. Geometry cases
  use `openLesson(page, '/lesson/1')`; cases that need cue times use the sample
  lesson at `#/session` (`openLessonAt`).
- `W` x `H` is the viewport. "Canvas", "progress", "caption", "controls" and
  "column" are the boxes of `canvas`, `.lesson .progress`, `.lesson .caption`,
  `.lesson .controls` and `.lesson`, in CSS px as [left, top, width, height].
- **(settled here)** Geometry agrees within 1 px. "Do not overlap" allows 0.5 px.
  "Unchanged" is exact (`toEqual`); for the canvas it is all of `canvasSize`.
- **(settled here)** The column is the whole `.lesson` box, padding included:
  left `W - C`, top 0, width `C`, height `H`, where `C` is 34 % of `W`, at least
  256 and at most 320.
- **(settled here)** Padding, gaps and font sizes inside the column are free.

## The sizes before the change (AC5)

Measured at `#/lesson/1` before the change, the same in Chromium and WebKit on
Windows, panel closed.

| Box | 390 x 844 | 1440 x 900 |
|---|---|---|
| canvas | [0, 0, 390, 599] | [0, 0, 1440, 736] |
| progress | [16, 607, 358, 27] | [400, 744, 640, 27] |
| caption | [16, 638, 358, 88] | [16, 775, 1408, 60] |
| controls | [16, 734, 358, 98] | [16, 843, 1408, 45] |

**(settled here)** CI runs on Linux with other fonts, so a test allows 8 px on
every top and height, and 1 px on every left and width.

## Trial break

T4 changes `min-width: 35rem` in the media query to `36rem`, runs the tests and
reverts it. The cases at 568 x 320 and 560 x 320 must fail, and the geometry
cases at 844 x 390 must still pass.

## Cases

### SHELL-4.3: The lesson page sideways

Implemented by: T4.

#### Geometry

Panel closed, first frame of lesson 1.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 844 x 390 | Canvas [0, 0, 557.04, 390], so 66 % of the width (at least 506.4). Column [557.04, 0, 286.96, 390] |
| b | edge | 568 x 320 | Canvas [0, 0, 312, 320]. Column [312, 0, 256, 320] |
| c | normal | a and b | Progress, caption and controls lie inside the column. Progress bottom <= caption top, caption bottom <= controls top. No two of progress, caption and the six buttons overlap, and none overlaps the canvas. Controls bottom is at least `H - 16` |
| d | normal | a and b | Buttons: Pause, Back, Next share one top; Exit, Mute, More share a lower one. All six widths are equal. Exit, Mute, More have the left of Pause, Back, Next |
| e | edge | a and b, `window.Audio` removed (as in `LESSON-9.3: without audio`) | No Mute. Exit has the left of Pause and More the left of Back, so the third place of the second row is empty. The five widths are equal. Geometry of a or b holds |

#### Captions

| Case | Kind | Given | Expected |
|---|---|---|---|
| f | edge | 844 x 390 and 568 x 320; every lesson of `LESSON_PATH` with an address; every text of `captionsOf` | `misfits` is `[]`. `misfits` also counts the text's distance to the column's left and right edge, so a caption that sticks out sideways is reported. This holds at all `CAPTION_SIZES` too |
| g | edge | Both sizes; canvas, progress and controls read before and after `misfits` | All unchanged: no caption changes the canvas or moves a button |
| h | normal | Both sizes, the longest caption of lesson 1 in place | The space above the text (to progress) and below it (to controls) differ by at most 12 px |

#### Scrolling and reach

| Case | Kind | Given | Expected |
|---|---|---|---|
| i | normal | Both sizes, panel closed | `expectNoScroll`; `expectReachable` for Home, Pause, Back, Next, Exit, Mute, More |
| j | normal | Both sizes, panel open | `expectNoScroll`; `expectReachable` for those and all of `PANEL_CONTROLS`, Voice and Rotation included; `expectNoScroll` again |

#### The panel behind More

| Case | Kind | Given | Expected |
|---|---|---|---|
| k | normal | Both sizes: canvas closed, open, closed again | All three unchanged |
| l | edge | Both sizes, open | Panel left = canvas right = column left, panel right = `W`. Panel top >= 0 and at most that of the progress bar; its bottom above the buttons (changed after the AI review) |
| v | edge | Both sizes, root font 16, 20 and 24 px, a cue on screen, panel open | The caption is visible, right = canvas right, bottom = `H`, top below `H` / 3; canvas and controls as with the panel closed; the panel's bottom above the buttons; closed again, the caption is back (added after the AI review) |

No test looks at the slide of the panel. That its contents can be scrolled into
view is part of case j.

#### The canvas keeps its size

| Case | Kind | Given | Expected |
|---|---|---|---|
| m | normal | Both sizes, sample lesson: at 1 s (a cue), at 3.5 s (empty caption), completed (`nextToEnd(page, 4)`, label `Completed`) | Canvas unchanged at all three, and so are the boxes of the six buttons, also as Pause becomes Play |

#### Where the layout applies

Panel closed. "Sideways" means: canvas [0, 0, `W - C`, `H`]. "Stacked" means:
canvas left 0, top 0, width `W`, and controls top >= canvas bottom.

| Case | Kind | Given | Expected |
|---|---|---|---|
| n | edge | 844 x 480 (30rem high) | Sideways, `C` 286.96 |
| o | edge | 844 x 481 | Stacked |
| p | edge | 560 x 320 (35rem wide) | Sideways, `C` 256 |
| q | edge | 559 x 320 | Stacked |
| r | edge | 1200 x 480 | Sideways, `C` 320 (the upper limit; 34 % would be 408) |
| s | edge | Loaded at 390 x 844, then `setViewportSize` 844 x 390, then back; one `step` after each | Stacked, sideways as in a, stacked again |

#### The other sizes (AC5)

| Case | Kind | Given | Expected |
|---|---|---|---|
| t | normal | 390 x 844 and 1440 x 900, `#/lesson/1`, panel closed | The four boxes of "The sizes before the change", within its tolerance. Canvas [0, 0] and width exactly `W`; progress, caption and controls follow each other below it |

#### Pictures

| Case | Kind | Given | Expected |
|---|---|---|---|
| u | normal | Skipped unless `SHIFU_EVIDENCE=1`, Chromium, dark, lesson 1, figure drawn | In `docs/changes/57-lesson-sideways/evidence/`: `lesson-sideways-844x390-closed.png`, `lesson-sideways-844x390-open.png`, `lesson-sideways-568x320-closed.png` |

T6 runs only case u (`-g "SHELL-4.3: pictures"`), so that the pictures of #59
stay as they are.

## Present cases that change

| Where | Change |
|---|---|
| `LESSON-9.3: at <size> the panel leaves the canvas its size and turning by hand` | At 844 x 390 the panel's place is checked by case l instead (decision 6). The other sizes keep theirs |
| `misfits` | Also measures against the column's left and right edge (case f) |

All other present cases keep their expected results.
