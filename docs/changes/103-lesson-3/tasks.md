# Tasks: Lesson 3, White crane spreads its wings

Part of the [change folder for #103](design.md).

The trial in the `## Plan` comment on #103 comes before T1. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T10, T11 | Test design, the movement and its tests, the review and the pictures |
| B | T2 | Specs and documents |
| C | T5, T6, T7, T8, T9 | Linking and Flow, the lesson, the voices and their tests |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/103-lesson-3/test-design.md`
- **Covers:** FIGURE-23.1, FIGURE-23.2, FIGURE-23.3, FIGURE-23.4, LESSON-14.1, LESSON-14.7, LESSON-15.2, LESSON-15.4, LESSON-16.1, LESSON-16.2, LESSON-16.3, LESSON-16.4
- **Status:** todo

Write the cases with exact values after the trial's answer, the names the code exports, and which present cases change because there are three lessons.

### T2: Specs and documents

- **Stream:** B
- **Depends on:** T1
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/`, `docs/architecture/README.md`, `app/README.md`, `README.md`
- **Covers:** none
- **Status:** todo

Apply the deltas, with **Verified by** lines, and update the documents "Where it lands" names.

### T3: The movement

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/movements/white-crane.ts`
- **Covers:** FIGURE-23.1, FIGURE-23.2, FIGURE-23.3, FIGURE-23.4
- **Status:** todo

Decisions 1 to 3, from the trial's poses. Look at pictures from the front, the side and the rear.

### T4: Unit tests of the movement

- **Stream:** A
- **Depends on:** T3
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/movements/white-crane.test.ts`
- **Covers:** FIGURE-23.1, FIGURE-23.2, FIGURE-23.3, FIGURE-23.4
- **Status:** todo

Implement the cases of the test design.

### T5: Linking and the lead

- **Stream:** C
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/animation/link.ts`, `app/src/animation/link.test.ts`, `app/src/lessons/types.ts`, `app/src/lessons/flow.ts`
- **Covers:** LESSON-14.7, LESSON-15.4
- **Status:** todo

Decisions 4 and 5, with the unit tests of linking. Flows of lessons without a lead stay exactly as they are.

### T6: The lesson

- **Stream:** C
- **Depends on:** T3, T5
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/lessons/lesson-3.ts`, `app/src/lessons/lesson-3.md`, `app/src/lessons/path.ts`, `app/src/ui/App.tsx`
- **Covers:** LESSON-16.1, LESSON-16.2, LESSON-16.3, LESSON-16.4
- **Status:** todo

Decisions 4, 6 and 7 and the script, with the page of references.

### T7: The voices

- **Stream:** C
- **Depends on:** T6
- **Kind:** implement
- **Complexity:** low
- **Owns:** `app/public/`, `app/src/voice/recordings.json`, `app/src/lessons/lesson-3.ts`, `app/src/lessons/lesson-3.md`, `docs/changes/103-lesson-3/design.md`
- **Covers:** none
- **Status:** todo

Record the cues in every voice, and shorten a text that is too long, in the lesson, the page and the script.

### T8: Unit tests of the lesson and the Flow

- **Stream:** C
- **Depends on:** T4, T7
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/lessons/`, `app/src/voice/`, `app/src/progress/`, `app/src/render/hands.test.ts`
- **Covers:** LESSON-14.1, LESSON-14.7, LESSON-15.2, LESSON-16.1, LESSON-16.2
- **Status:** todo

Implement the cases of the test design, and put the present cases right that count two lessons.

### T9: End-to-end tests

- **Stream:** C
- **Depends on:** T8
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/`, `app/playwright.config.ts`
- **Covers:** LESSON-16.3, LESSON-16.4
- **Status:** todo

Implement the cases of the test design.

### T10: Final review

- **Stream:** A
- **Depends on:** T2, T9
- **Kind:** review
- **Complexity:** high
- **Owns:** none
- **Covers:** none
- **Status:** todo

Reads the whole change against the specs, the deltas, the design and the references. Compares each delta with its living spec, scenario by scenario.

### T11: Pictures

- **Stream:** A
- **Depends on:** T10
- **Kind:** test-e2e
- **Complexity:** low
- **Owns:** `docs/changes/103-lesson-3/evidence/`
- **Covers:** FIGURE-23.2, FIGURE-23.3
- **Status:** todo

Save pictures of holding the ball and of the last pose, from the front and the side, in both themes, on the code with the review's fixes.
