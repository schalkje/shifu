# Tasks: Camera that follows a travelling figure

Part of the [change folder for #53](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.4.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T5, T6 | Test design, the view, its tests, the review and the pictures |
| B | T2 | Spec and documents |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/53-follow-camera/test-design.md`
- **Covers:** FIGURE-20.1, FIGURE-20.2, FIGURE-20.3, FIGURE-20.4, FIGURE-20.5
- **Status:** done

Write the cases with exact values for the unit tests with the view's stubs, and
name which present cases change.

### T2: Spec and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** low
- **Owns:** `docs/specs/figure-animation/spec.md`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Apply the delta to the figure animation spec, with **Verified by** lines, and
update the documents "Where it lands" names.

### T3: The view

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/render/view.ts`, `app/src/render/types.ts`
- **Covers:** FIGURE-20.1, FIGURE-20.2, FIGURE-20.3, FIGURE-20.4, FIGURE-20.5
- **Status:** done

Decisions 1 to 6, with the distances of the fade chosen by looking at the page at
390 × 844 and 1440 × 900, light and dark.

### T4: Unit tests

- **Stream:** A
- **Depends on:** T3
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/render/view.test.ts`
- **Covers:** FIGURE-20.1, FIGURE-20.2, FIGURE-20.3, FIGURE-20.4, FIGURE-20.5
- **Status:** todo

Implement the cases of the test design, and the trial break.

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
- **Owns:** `docs/changes/53-follow-camera/evidence/`
- **Covers:** FIGURE-20.4
- **Status:** todo

Save pictures of the page before and after the change, with the figure at its
start and, on a movement moved for the picture only, 2.5 m away, at 390 × 844
and 1440 × 900, on the code with the review's fixes. No shipped file changes.
