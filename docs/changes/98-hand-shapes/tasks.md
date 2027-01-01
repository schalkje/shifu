# Tasks: Hand shapes

Part of the [change folder for #98](design.md).

The trial in the `## Plan` comment on #98 comes before T1. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T5 to T9 | Test design, pose data, movements, tests, review and evidence |
| B | T2 | ADR, spec and documents |
| C | T4 | Drawing the hands |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** high
- **Owns:** `docs/changes/98-hand-shapes/test-design.md`
- **Covers:** FIGURE-8.3, FIGURE-21.5, FIGURE-22.1, FIGURE-22.2, FIGURE-22.3, FIGURE-22.4, FIGURE-22.5, FIGURE-22.6
- **Status:** done

Write the cases with exact values after the trial's answer: the exported names and types, each shape's angles and how the shapes are told apart, the palm at each moment of both movements, a case for each function decision 5 names, and which present cases change because of the new wrist angles.

### T2: ADR, spec and documents

- **Stream:** B
- **Depends on:** T1
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/figure-animation/spec.md`, `docs/adr/`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Write ADR 0016 with status Accepted, apply the delta, and update the documents "Where it lands" names, except the lesson notes (T5).

### T3: Shapes in keyframes and poses

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/skeleton/`, `app/src/animation/`
- **Covers:** FIGURE-22.4, FIGURE-22.5, FIGURE-22.6
- **Status:** done

Decisions 2, 3 and 5: the types, evaluation, clamping, the solver, blends, transitions, linking and mirroring. A movement without shapes gives exactly the poses it gives now.

### T4: Draw the hands

- **Stream:** C
- **Depends on:** T3
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/render/`, `app/src/ui/`
- **Covers:** FIGURE-22.1, FIGURE-22.2, FIGURE-22.3
- **Status:** todo

Decisions 4, 6 and 8, from what the trial settled. `dispose` still releases every geometry (FIGURE-15.3).

### T5: The palms of the two movements

- **Stream:** A
- **Depends on:** T3
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/movements/`, `app/src/lessons/lesson-1.md`, `app/src/lessons/lesson-2.md`
- **Covers:** FIGURE-8.3, FIGURE-21.5
- **Status:** done

The shapes and the settled palm's wrist angles (decision 7), within the joint limits, and the notes of both lessons with the reference each palm follows.

### T6: Unit tests

- **Stream:** A
- **Depends on:** T4, T5
- **Kind:** test-unit
- **Complexity:** high
- **Owns:** `app/src/`
- **Covers:** FIGURE-8.3, FIGURE-21.5, FIGURE-22.1, FIGURE-22.2, FIGURE-22.3, FIGURE-22.4, FIGURE-22.5, FIGURE-22.6
- **Status:** todo

The unit cases of the test design. Present tests change only where the test design says so. Each file finishes within about a minute.

### T7: End-to-end tests

- **Stream:** A
- **Depends on:** T6
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/`, `app/playwright.config.ts`
- **Covers:** FIGURE-22.1, FIGURE-22.3
- **Status:** todo

The development page `#/hands` shows every shape in both themes, with pictures on request, and the present end-to-end tests pass with the new hands. In Chromium and WebKit.

### T8: Final review

- **Stream:** A
- **Depends on:** T2, T7
- **Kind:** review
- **Complexity:** high
- **Owns:** none
- **Covers:** none
- **Status:** todo

Reads the whole change against the spec, the design and the issue. Build commits the fixes of its findings with this task.

### T9: Gather the evidence

- **Stream:** A
- **Depends on:** T8
- **Kind:** test-e2e
- **Complexity:** low
- **Owns:** `docs/changes/98-hand-shapes/evidence/`
- **Covers:** FIGURE-8.3, FIGURE-21.5, FIGURE-22.1, FIGURE-22.3
- **Status:** todo

Pictures from the reviewed code: every shape from the front, side and rear, light and dark, at 390 x 844 and 1440 x 900, and the main poses of both movements before (on `main`) and after.
