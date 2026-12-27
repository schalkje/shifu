# Tasks: Home, lesson path and progress

Part of the [change folder for #23](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.3.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T5, T6 | Test design, code and end-to-end tests |
| B | T2 | Specs and documents |
| C | T4 | Unit tests |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/23-home-progress/test-design.md`
- **Covers:** PROGRESS-1.1, PROGRESS-1.2, PROGRESS-2.1, PROGRESS-2.2, PROGRESS-3.1, PROGRESS-3.2, PROGRESS-4.1, PROGRESS-4.2, PROGRESS-4.3, PROGRESS-4.4, SHELL-1.3, SHELL-9.1, SHELL-9.2, SHELL-9.3
- **Status:** done

Write the cases with exact values, the fake storage and clock the unit tests
share, and which existing end-to-end tests of Home change.

### T2: Specs and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/progress/spec.md`, `docs/specs/README.md`, `docs/specs/app-shell/spec.md`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Create the progress spec from its delta, apply the app-shell delta, and
describe the progress folder, what is stored and how to clear it.

### T3: Path, rules, store and recorder

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/lessons/path.ts`, `app/src/progress/types.ts`, `app/src/progress/progress.ts`, `app/src/progress/store.ts`, `app/src/progress/recorder.ts`, `app/src/progress/app-progress.ts`
- **Covers:** PROGRESS-1.1, PROGRESS-1.2, PROGRESS-2.1, PROGRESS-3.1, PROGRESS-3.2, PROGRESS-4.2, PROGRESS-4.3, PROGRESS-4.4, SHELL-9.1
- **Status:** done

Implement decisions 1 to 6 and 11.

### T4: Unit tests

- **Stream:** C
- **Depends on:** T1, T3
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/lessons/path.test.ts`, `app/src/progress/progress.test.ts`, `app/src/progress/store.test.ts`, `app/src/progress/recorder.test.ts`
- **Covers:** PROGRESS-1.1, PROGRESS-1.2, PROGRESS-2.1, PROGRESS-3.1, PROGRESS-3.2, PROGRESS-4.2, PROGRESS-4.3, PROGRESS-4.4, SHELL-9.1
- **Status:** todo

Write the unit cases of `test-design.md`.

### T5: Home and the playing screens

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/ui/HomeScreen.tsx`, `app/src/ui/LessonScreen.tsx`, `app/src/ui/SessionScreen.tsx`, `app/src/ui/FigureStage.tsx`, `app/src/ui/screens.css`
- **Covers:** PROGRESS-1.1, PROGRESS-1.2, PROGRESS-2.1, PROGRESS-2.2, SHELL-1.3, SHELL-9.1, SHELL-9.2, SHELL-9.3
- **Status:** todo

Implement decisions 7 to 10.

### T6: End-to-end tests

- **Stream:** A
- **Depends on:** T1, T5
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/home.spec.ts`, `app/e2e/shell.spec.ts`, `app/e2e/bar.spec.ts`, `app/e2e/theme.spec.ts`
- **Covers:** PROGRESS-1.1, PROGRESS-1.2, PROGRESS-2.1, PROGRESS-2.2, PROGRESS-4.1, PROGRESS-4.2, SHELL-1.3, SHELL-9.1, SHELL-9.2, SHELL-9.3
- **Status:** todo

Write `home.spec.ts` and update the tests of Home. With `SHIFU_EVIDENCE=1` it
saves screenshots of Home at the three sizes, in both themes, to
`docs/changes/23-home-progress/evidence/`.
