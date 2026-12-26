# Tasks: Guided session engine

Part of the [change folder for #20](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in [`docs/changes/README.md`](../README.md).

| Stream | Tasks | Concern |
|---|---|---|
| A | T2, T3, T4, T5 | The test design and the engine: blending, the lesson format, the session. |
| B | T1, T10, T11 | The specs, the documents, and the final check with evidence. |
| C | T6, T7 | The unit tests. |
| D | T8, T9 | The page and the e2e tests. |

### T1: Apply the spec deltas

- **Stream:** B
- **Depends on:** none
- **Kind:** spec
- **Complexity:** medium
- **Owns:** `docs/specs/lessons/spec.md`, `docs/specs/figure-animation/spec.md`, `docs/specs/README.md`
- **Covers:** none
- **Status:** done

Create the lessons spec from its delta and apply the figure-animation delta.
Give each new scenario a **Verified by** line linking the test files that T6,
T7 and T9 write. Add the index row, prefix `LESSON`.

### T2: Write the test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** high
- **Owns:** `docs/changes/20-guided-session/test-design.md`
- **Covers:** LESSON-1.1, LESSON-1.2, LESSON-2.1, LESSON-2.2, LESSON-3.1, LESSON-3.2, LESSON-3.3, LESSON-4.1, LESSON-4.2, LESSON-5.1, LESSON-6.1, LESSON-6.2, LESSON-7.1, LESSON-7.2, LESSON-7.3, LESSON-8.1, LESSON-9.1, LESSON-9.2, FIGURE-14.1, FIGURE-16.1, FIGURE-16.2
- **Status:** done

Write the cases with exact expected values from `design.md`: the span list and
49 s total of the sample lesson, cue times at 0.5x and 1x on each repetition,
one rejection per AC1 case, back just before and at 2 s, next and back during
a blend and while paused, and one large step against many small ones. Fix the
sample lesson's cues and the names of the exported functions and snapshot
fields. Trial break: replacing the blend by a cut makes LESSON-4.2 fail.

### T3: Blend two poses

- **Stream:** A
- **Depends on:** T2
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/animation/blend.ts`, `app/src/animation/evaluate.ts`, `app/src/animation/types.ts`
- **Covers:** FIGURE-16.1, FIGURE-16.2
- **Status:** done

Add `blendPoses` and `posesDiffer` as decisions 4 and 6 say. Move the
constraint step of `evaluate` into a function both use, without changing what
`evaluate` returns.

### T4: Add the lesson format, validator and sample lesson

- **Stream:** A
- **Depends on:** T2
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/lessons/types.ts`, `app/src/lessons/validate.ts`, `app/src/lessons/sample-lesson.ts`
- **Covers:** LESSON-1.1, LESSON-1.2
- **Status:** done

Write the types of decision 2, `validateLesson` as decision 3 says, and the
sample lesson of decision 13, with a header saying it is a placeholder until
#22.

### T5: Add the session

- **Stream:** A
- **Depends on:** T3, T4
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/lessons/session.ts`, `app/src/lessons/types.ts`
- **Covers:** LESSON-2.1, LESSON-2.2, LESSON-3.1, LESSON-3.2, LESSON-3.3, LESSON-4.1, LESSON-4.2, LESSON-5.1, LESSON-6.1, LESSON-6.2, LESSON-7.1, LESSON-7.2, LESSON-7.3, LESSON-8.1
- **Status:** done

Write `createSession(lesson, skeleton)` as decisions 1 and 5 to 10 say, with
`play`, `pause`, `next`, `back`, `exit`, `advance`, the pose, the planned
spans and total, the snapshot and the two events.

### T6: Test blending, the validator and the layers

- **Stream:** C
- **Depends on:** T2, T3, T4
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/animation/blend.test.ts`, `app/src/lessons/validate.test.ts`, `app/src/layers.test.ts`
- **Covers:** LESSON-1.1, LESSON-1.2, FIGURE-14.1, FIGURE-16.1, FIGURE-16.2
- **Status:** done

Write the cases of `test-design.md`. Add `lessons` to the pure layers of
`layers.test.ts`, above `movements`, and check that no pure layer imports
React.

### T7: Test the session

- **Stream:** C
- **Depends on:** T2, T5
- **Kind:** test-unit
- **Complexity:** high
- **Owns:** `app/src/lessons/session.test.ts`
- **Covers:** LESSON-1.2, LESSON-2.1, LESSON-2.2, LESSON-3.1, LESSON-3.2, LESSON-3.3, LESSON-4.1, LESSON-4.2, LESSON-5.1, LESSON-6.1, LESSON-6.2, LESSON-7.1, LESSON-7.2, LESSON-7.3, LESSON-8.1
- **Status:** done

Write the cases of `test-design.md` with a simulated clock. Run the trial
break and report that it failed as expected.

### T8: Build the lesson page and move the player

- **Stream:** D
- **Depends on:** T2, T5
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/main.tsx`, `app/src/ui/Controls.tsx`, `app/src/ui/CameraControls.tsx`, `app/src/ui/LessonControls.tsx`, `app/index.html`
- **Covers:** LESSON-9.1, LESSON-9.2
- **Status:** done

Show the lesson page at `/` and today's player at `/?player` (decision 11).
Move Rotation, Front, Side and Rear to `CameraControls`, used by both.
`LessonControls` shows the caption line and the buttons Pause or Play, Back,
Next and Exit. The session starts on load; the view animates while it plays.

### T9: Test the page end to end

- **Stream:** D
- **Depends on:** T8
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/lesson.spec.ts`, `app/e2e/helpers.ts`
- **Covers:** LESSON-9.1, LESSON-9.2
- **Status:** done

Play the sample lesson to its end with Playwright's controlled clock, checking
the caption at the times in `test-design.md`, the figure moving, and each
button. Point `openApp` in `helpers.ts` at `/?player`, so the existing specs
run unchanged against the player.

### T10: Write ADR 0011 and update the documents

- **Stream:** B
- **Depends on:** T1, T5, T8
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/adr/0011-lessons-as-data.md`, `docs/adr/README.md`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Write the ADR from `design.md` decisions 1, 2 and 4, with the options: one
`Playback` per segment, and quaternion slerp. Update the architecture overview
and the app README as "Where it lands" says.

### T11: Check the whole change and gather evidence

- **Stream:** B
- **Depends on:** T1, T3, T4, T5, T6, T7, T8, T9, T10
- **Kind:** review
- **Complexity:** medium
- **Owns:** `docs/changes/20-guided-session/evidence/`
- **Covers:** none
- **Status:** todo

From a clean `npm ci`, run `npm run check`, the e2e suite and the pinned
`trace.sh` on `docs/specs`, and save the output. Save a screenshot of the
lesson page with a caption. Check the diff against the specs and `design.md`
and report gaps as deviations.
