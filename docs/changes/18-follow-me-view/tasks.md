# Tasks: Follow-me viewpoint

Part of the [change folder for #18](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.3.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T5 | Test design, code and tests |
| B | T2 | Specs and documents |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** low
- **Owns:** `docs/changes/18-follow-me-view/test-design.md`
- **Covers:** FIGURE-10.2, FIGURE-17.1, FIGURE-17.2, FIGURE-17.3
- **Status:** done

Write the cases for the unit tests of the view with its stubs, and for the
end-to-end tests of both screens. Name the existing tests that list the
drawer's controls and get the two new ones.

### T2: Specs and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** low
- **Owns:** `docs/specs/figure-animation/spec.md`, `docs/specs/app-shell/spec.md`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Apply both deltas to the living specs, each new scenario with a **Verified by**
line to `app/src/render/view.test.ts`, `app/e2e/viewpoint.spec.ts` or both. In
the architecture document say in the camera bullet that the view can mirror the
figure and that the screens open mirrored. In `app/README.md` describe the two
new controls and what Rear does, and name `viewpoint.spec.ts` in the layout.

### T3: The view and the controls

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/render/types.ts`, `app/src/render/view.ts`, `app/src/ui/FigureStage.tsx`, `app/src/ui/CameraControls.tsx`, `app/src/ui/screens.css`
- **Covers:** FIGURE-10.2, FIGURE-17.1, FIGURE-17.2, FIGURE-17.3
- **Status:** done

Implement decisions 1 to 6 of `design.md`. Every existing unit test still
passes.

### T4: Unit tests of the view

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** test-unit
- **Complexity:** low
- **Owns:** `app/src/render/view.test.ts`
- **Covers:** FIGURE-17.2
- **Status:** done

Add the unit cases of `test-design.md`.

### T5: End-to-end tests

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/viewpoint.spec.ts`, `app/e2e/bar.spec.ts`, `app/e2e/shell.spec.ts`, `app/e2e/lesson.spec.ts`
- **Covers:** FIGURE-10.2, FIGURE-17.1, FIGURE-17.2, FIGURE-17.3
- **Status:** done

Write `viewpoint.spec.ts` from the end-to-end cases, and add the two new
controls to the lists of the drawer's controls in the existing tests. With
`SHIFU_EVIDENCE=1` it saves screenshots of the mirrored, unmirrored and rear
views to `docs/changes/18-follow-me-view/evidence/`.
