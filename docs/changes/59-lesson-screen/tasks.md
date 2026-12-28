# Tasks: Lesson screen

Part of the [change folder for #59](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.3.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T5, T6 | Test design, the lesson data, the screen and the tests |
| B | T2 | Spec and documents |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/59-lesson-screen/test-design.md`
- **Covers:** LESSON-1.3, LESSON-9.3, LESSON-9.4, LESSON-10.1, LESSON-10.2, LESSON-11.1, LESSON-11.2, LESSON-11.3, LESSON-11.4
- **Status:** done

Write the cases with exact values, the exported names and types of the turns,
the progress and the camera's turning, and which present cases change.

### T2: Spec and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** low
- **Owns:** `docs/specs/lessons/spec.md`, `docs/specs/app-shell/spec.md`, `docs/specs/README.md`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Apply the delta to the lessons spec and update the documents "Where it lands"
names.

### T3: Turns in the lesson

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/lessons/`
- **Covers:** LESSON-1.3, LESSON-10.1, LESSON-11.1
- **Status:** done

The type and its validation, `getTurn` of the session, the pure computation of
the progress, and the turn of the sample lesson (decisions 1, 2, 6 and 9).
Present tests that fix the sample lesson's values change with it.

### T4: The screen

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/ui/`
- **Covers:** LESSON-9.3, LESSON-9.4, LESSON-10.1, LESSON-10.2, LESSON-11.1, LESSON-11.2, LESSON-11.3, LESSON-11.4
- **Status:** todo

The turning of the camera, as a part that is tested without a browser, the
progress bar, the panel and the layout (decisions 3 to 8).

### T5: Unit tests

- **Stream:** A
- **Depends on:** T3, T4
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/lessons/`, `app/src/ui/`
- **Covers:** LESSON-1.3, LESSON-10.1, LESSON-11.1, LESSON-11.2, LESSON-11.3, LESSON-11.4
- **Status:** todo

Implement the unit cases of the test design, and the trial break. Only test files
change.

### T6: End-to-end tests

- **Stream:** A
- **Depends on:** T4, T5
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/`, `app/playwright.config.ts`, `docs/changes/59-lesson-screen/evidence/`
- **Covers:** LESSON-9.3, LESSON-9.4, LESSON-10.1, LESSON-10.2, LESSON-11.1, LESSON-11.2, LESSON-11.3, LESSON-11.4
- **Status:** todo

Test the page in Chromium and WebKit, open More where present tests use a control
that moved there, and take pictures at the three sizes with the panel open and
closed. Starts once #58's end-to-end tests are merged into this branch, as both
change `voice.spec.ts`.
