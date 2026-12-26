# Tasks: Design system and app shell

Part of the [change folder for #17](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in [`docs/changes/README.md`](../README.md).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T2, T8, T9 | The new spec, the test design, the documents and the final check. |
| B | T3, T4 | The theme: tokens, font, and the view's colours. |
| C | T5 | The unit tests. |
| D | T10, T6, T7 | After #34 is merged: the other specs, the screens and the e2e tests. |

### T1: Write the app-shell spec

- **Stream:** A
- **Depends on:** none
- **Kind:** spec
- **Complexity:** medium
- **Owns:** `docs/specs/app-shell/spec.md`, `docs/specs/README.md`
- **Covers:** none
- **Status:** done

Create the spec from its delta, with a **Verified by** line per scenario linking
the test files T5 and T7 write. Add the index row, prefix `SHELL`.

### T2: Write the test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** high
- **Owns:** `docs/changes/17-app-shell/test-design.md`
- **Covers:** SHELL-1.1, SHELL-1.2, SHELL-1.3, SHELL-2.1, SHELL-2.2, SHELL-3.1, SHELL-4.1, SHELL-4.2, SHELL-5.1, SHELL-6.1, SHELL-6.2, SHELL-6.3, SHELL-6.4, SHELL-7.1, SHELL-8.1, FIGURE-1.1, FIGURE-2.2, FIGURE-15.2, LESSON-9.1
- **Status:** done

Write the cases with exact expected values: the colour pairs and their limits,
the pixel classes and thresholds per theme, the sizes, the fade at just before
and at 3 s with a controlled clock, and each case where the bar stays. Fix the
names of the tokens and of the exported functions. Trial break: a text token
set too light makes SHELL-3.1 fail.

### T3: Add the tokens, the base styles, the font and the theme reader

- **Stream:** B
- **Depends on:** T2
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/styles/`, `app/src/assets/fonts/`, `app/src/ui/theme.ts`
- **Covers:** SHELL-2.1, SHELL-3.1, SHELL-7.1
- **Status:** done

Follow decisions 3, 4 and 10. The styles cover type, spacing, buttons, sliders,
the select and the focus ring. Copy the font file with its licence.

### T4: Give the view a set of colours

- **Stream:** B
- **Depends on:** T2
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/render/colors.ts`, `app/src/render/figure.ts`, `app/src/render/view.ts`, `app/src/render/types.ts`
- **Covers:** SHELL-2.2, FIGURE-1.1, FIGURE-2.2, FIGURE-15.2
- **Status:** done

Follow decision 5. Without given colours the view uses today's four
values, so the current page and its e2e tests keep working until T6 and T7.

### T5: Test the tokens and the recolouring

- **Stream:** C
- **Depends on:** T2, T3, T4
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/styles/tokens.test.ts`, `app/src/render/view.test.ts`
- **Covers:** SHELL-2.2, SHELL-3.1, FIGURE-1.1, FIGURE-15.2
- **Status:** done

Compute the contrast ratios from the values in `tokens.css`. Check that
`setColors` recolours every material and the clear colour and draws one frame.
Run the trial break and report that it failed as expected.

### T6: Build the shell and the screens

- **Stream:** D
- **Depends on:** T3, T4, T10
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/package.json`, `app/package-lock.json`, `app/index.html`, `app/src/main.tsx`, `app/src/ui/Controls.tsx`, `app/src/ui/CameraControls.tsx`, `app/src/ui/LessonControls.tsx`, `app/src/ui/App.tsx`, `app/src/ui/HomeScreen.tsx`, `app/src/ui/LessonScreen.tsx`, `app/src/ui/SessionScreen.tsx`, `app/src/ui/FigureStage.tsx`, `app/src/vite-env.d.ts`, `app/src/ui/ControlBar.tsx`, `app/src/ui/MoreDrawer.tsx`, `app/src/ui/bar-fade.ts`, `app/src/ui/screens.css`
- **Covers:** SHELL-1.1, SHELL-1.2, SHELL-1.3, SHELL-2.1, SHELL-2.2, SHELL-4.1, SHELL-4.2, SHELL-5.1, SHELL-6.1, SHELL-6.2, SHELL-6.3, SHELL-6.4, SHELL-7.1, SHELL-8.1, LESSON-9.1
- **Status:** done

Add `react-router` 8.5.5 and follow decisions 1, 2 and 6 to 9. The inline styles
leave `index.html`. The page of #20 becomes `SessionScreen` at `#/session`.
`Controls.tsx` is split over the bar and the drawer and removed.

### T7: Test the shell end to end

- **Stream:** D
- **Depends on:** T2, T6
- **Kind:** test-e2e
- **Complexity:** high
- **Owns:** `app/e2e/`
- **Covers:** SHELL-1.1, SHELL-1.2, SHELL-1.3, SHELL-2.1, SHELL-2.2, SHELL-4.1, SHELL-4.2, SHELL-5.1, SHELL-6.1, SHELL-6.2, SHELL-6.3, SHELL-6.4, SHELL-7.1, SHELL-8.1, FIGURE-1.1, FIGURE-2.2, FIGURE-15.2, LESSON-9.1
- **Status:** done

Write `shell.spec.ts`, `theme.spec.ts` and `bar.spec.ts`. In `helpers.ts`, open
`#/lesson/1`, reach the drawer controls, close the drawer before a screenshot,
and give the pixel classes per theme. Point `lesson.spec.ts` at `#/session`.
Run one e2e suite at a time on the machine.

### T8: Write the ADR and update the documents

- **Stream:** A
- **Depends on:** T1, T6
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/adr/`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Write the ADR for react-router and hash URLs, with the options: history URLs, a
small router of our own, and no router. Take the next number free on `main`.
Update the documents as "Where it lands" says.

### T9: Check the whole change and gather evidence

- **Stream:** A
- **Depends on:** T1, T2, T3, T4, T5, T6, T7, T8, T10
- **Kind:** review
- **Complexity:** medium
- **Owns:** `docs/changes/17-app-shell/evidence/`
- **Covers:** none
- **Status:** done

From a clean `npm ci`, run `npm run check`, the e2e suite and the pinned
`trace.sh` on `docs/specs`, and save the output. Save screenshots of both
screens in both themes, at the three sizes, and of the focus ring. Check the
diff against the specs and `design.md` and report gaps as deviations.

### T10: Update the figure and lesson specs after #34

- **Stream:** D
- **Depends on:** T1
- **Kind:** spec
- **Complexity:** low
- **Owns:** `docs/specs/figure-animation/spec.md`, `docs/specs/lessons/spec.md`
- **Covers:** none
- **Status:** done

Start only when #34 is merged and Build has merged `origin/main` into this
branch; until then Build waits here and says so. Then apply the figure-animation
and lessons deltas, and add the new tests to the **Verified by** lines.
