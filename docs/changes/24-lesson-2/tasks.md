# Tasks: Lesson 2, Part the Wild Horse's Mane

Part of the [change folder for #24](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.4.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T9, T10 | Test design, the movement and its tests, the review and the pictures |
| B | T2 | Specs and documents |
| C | T5, T6, T7, T8 | The lesson, the screens, the voices and their tests |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/24-lesson-2/test-design.md`
- **Covers:** FIGURE-21.1, FIGURE-21.2, FIGURE-21.3, FIGURE-21.4, LESSON-13.1, LESSON-13.2, LESSON-13.3, LESSON-13.4
- **Status:** done

Write the cases with exact values, the names the code exports, the length of the
session, and which present cases change.

### T2: Specs and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/`, `docs/architecture/README.md`, `app/README.md`, `README.md`
- **Covers:** none
- **Status:** done

Apply the deltas, with **Verified by** lines, and update the documents "Where
it lands" names.

### T3: The movement

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/movements/part-mane.ts`
- **Covers:** FIGURE-21.1, FIGURE-21.2, FIGURE-21.3, FIGURE-21.4
- **Status:** done

Decisions 1 to 3. Look at pictures from the front, the side and the rear.

### T4: Unit tests of the movement

- **Stream:** A
- **Depends on:** T3
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/movements/part-mane.test.ts`
- **Covers:** FIGURE-21.1, FIGURE-21.2, FIGURE-21.3, FIGURE-21.4
- **Status:** done

Implement the cases of the test design.

### T5: The lesson and the screens

- **Stream:** C
- **Depends on:** T3
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/lessons/lesson-2.ts`, `app/src/lessons/lesson-2.md`, `app/src/lessons/path.ts`, `app/src/lessons/shipped.ts`, `app/src/ui/App.tsx`, `app/src/ui/MovementScreen.tsx`, `app/src/ui/SessionScreen.tsx`, `app/src/ui/FigureStage.tsx`
- **Covers:** LESSON-13.1, LESSON-13.2, LESSON-13.3, LESSON-13.4
- **Status:** done

Decisions 4, 5 and 7 and the script.

### T6: The voices

- **Stream:** C
- **Depends on:** T5
- **Kind:** implement
- **Complexity:** low
- **Owns:** `app/public/`, `app/src/voice/recordings.json`
- **Covers:** none
- **Status:** todo

Record the cues in every voice, and shorten a text that is too long, in the
lesson, the page and the script.

### T7: Unit tests of the lesson

- **Stream:** C
- **Depends on:** T6
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/lessons/lesson-2.test.ts`, `app/src/lessons/path.test.ts`, `app/src/voice/recordings.test.ts`
- **Covers:** LESSON-13.1, LESSON-13.2
- **Status:** todo

Implement the cases of the test design.

### T8: End-to-end tests

- **Stream:** C
- **Depends on:** T7
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/`, `app/playwright.config.ts`
- **Covers:** LESSON-13.3, LESSON-13.4
- **Status:** todo

Implement the cases of the test design, after `main` has the camera of #53.

### T9: Final review

- **Stream:** A
- **Depends on:** T2, T4, T8
- **Kind:** review
- **Complexity:** high
- **Owns:** none
- **Covers:** none
- **Status:** todo

Reads the whole change against the specs, the design and the references.

### T10: Pictures

- **Stream:** A
- **Depends on:** T9
- **Kind:** test-e2e
- **Complexity:** low
- **Owns:** `docs/changes/24-lesson-2/evidence/`
- **Covers:** FIGURE-21.2, FIGURE-21.3
- **Status:** todo

Save pictures of holding the ball and of the bow stance, both sides, from the
front and the side, on the code with the review's fixes.
