# Tasks: Lesson layout for a phone held sideways

Part of the [change folder for #57](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.4.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T5, T6 | Test design, the layout, its tests, the review and the pictures |
| B | T2 | Spec and documents |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** low
- **Owns:** `docs/changes/57-lesson-sideways/test-design.md`
- **Covers:** SHELL-4.3
- **Status:** done

Write the cases with exact values, and the sizes of the canvas and the controls at
390 × 844 and 1440 × 900 before the change, which T4 compares with (AC5).

### T2: Spec and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** low
- **Owns:** `docs/specs/app-shell/spec.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Apply the delta to the app shell spec, with its **Verified by** line, and describe
the sideways layout in the app's README.

### T3: The layout

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/ui/screens.css`
- **Covers:** SHELL-4.3
- **Status:** done

The media query with the layout (decisions 1 to 6).

### T4: End-to-end tests

- **Stream:** A
- **Depends on:** T3
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/lesson-screen.spec.ts`
- **Covers:** SHELL-4.3
- **Status:** todo

Implement the cases of the test design in Chromium and WebKit, and the trial
break.

### T5: Final review

- **Stream:** A
- **Depends on:** T2, T4
- **Kind:** review
- **Complexity:** medium
- **Owns:** none
- **Covers:** none
- **Status:** todo

Reads the whole change against the spec and the design.

### T6: Pictures

- **Stream:** A
- **Depends on:** T5
- **Kind:** test-e2e
- **Complexity:** low
- **Owns:** `docs/changes/57-lesson-sideways/evidence/`
- **Covers:** none
- **Status:** todo

Save pictures of lesson 1 at 844 × 390, with the panel behind More closed and
open, and at 568 × 320, on the code with the review's fixes.
