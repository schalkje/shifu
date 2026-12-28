# Tasks: Lesson 1, Wuji to Qi Shi

Part of the [change folder for #22](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.3.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T5, T6, T7, T9, T11 | Test design, code and end-to-end tests |
| B | T2, T8 | Specs and documents |
| C | T4, T10 | Unit tests |

T1 to T6 built the first version. T7 to T11 make the second one, after the
owner's check, on top of #58 and #59.

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/22-lesson-1/test-design.md`
- **Covers:** FIGURE-4.1, FIGURE-5.3, FIGURE-6.2, FIGURE-7.1, FIGURE-7.2, FIGURE-7.3, FIGURE-8.1, FIGURE-8.2, FIGURE-16.2, FIGURE-18.7, LESSON-9.1, LESSON-12.1, LESSON-12.2, LESSON-12.3, LESSON-12.4, SHELL-1.1, SHELL-1.3, SHELL-9.4
- **Status:** done

Write the cases with exact values, and which existing tests move to the fixture,
change address or change expected value.

### T2: Specs and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/figure-animation/spec.md`, `docs/specs/lessons/spec.md`, `docs/specs/app-shell/spec.md`, `docs/specs/progress/spec.md`, `docs/architecture/README.md`, `app/README.md`, `app/src/lessons/lesson-1.md`, `README.md`
- **Covers:** none
- **Status:** done

Apply the four deltas with their "Verified by" lines, write the references of
decision 6 from the script's table, and update the documents "Where it lands"
names.

### T3: Movement, fixtures and lesson

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/movements/wuji-qishi.ts`, `app/src/movements/wuji-qishi.test.ts`, `app/src/movements/test-planted.ts`, `app/src/movements/test-planted.test.ts`, `app/src/lessons/lesson-1.ts`, `app/src/lessons/sample-lesson.ts`, `app/src/lessons/path.ts`, `app/src/lessons/session.test.ts`, `app/src/animation/blend.test.ts`, `app/src/animation/playback.test.ts`, `app/src/animation/transition.test.ts`, `app/src/animation/unchanged.test.ts`, `app/src/render/view.test.ts`
- **Covers:** FIGURE-4.1, FIGURE-5.3, FIGURE-6.2, FIGURE-7.1, FIGURE-7.2, FIGURE-7.3, FIGURE-8.1, FIGURE-8.2, FIGURE-16.2, FIGURE-18.7, LESSON-12.1, LESSON-12.2, LESSON-12.3, LESSON-12.4
- **Status:** done

Implement decisions 1 to 5 and the path's `movement` of decision 7. Move today's
movement and its tests to the fixture and point the engine tests at it. T4
writes the new movement's own test file.

### T4: Unit tests

- **Stream:** C
- **Depends on:** T1, T2, T3
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/movements/wuji-qishi.test.ts`, `app/src/lessons/lesson-1.test.ts`, `app/src/lessons/path.test.ts`, `app/src/voice/fit.test.ts`
- **Covers:** FIGURE-4.1, FIGURE-5.3, FIGURE-6.2, FIGURE-7.2, FIGURE-7.3, FIGURE-8.1, FIGURE-8.2, LESSON-12.1, LESSON-12.2, LESSON-12.3, LESSON-12.4
- **Status:** done

Write the unit cases of `test-design.md`.

### T5: Screens

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/ui/App.tsx`, `app/src/ui/HomeScreen.tsx`, `app/src/ui/SessionScreen.tsx`, `app/src/ui/LessonScreen.tsx`, `app/src/ui/MovementScreen.tsx`, `app/src/ui/CameraControls.tsx`, `app/src/ui/ControlBar.tsx`, `app/src/ui/LessonControls.tsx`, `app/src/ui/MoreDrawer.tsx`, `app/src/ui/screens.css`
- **Covers:** LESSON-9.1, SHELL-1.1, SHELL-1.3, SHELL-9.4
- **Status:** done

Implement decisions 7 to 9.

### T6: End-to-end tests

- **Stream:** A
- **Depends on:** T1, T5
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/`, `docs/changes/22-lesson-1/evidence/`
- **Covers:** LESSON-9.1, SHELL-1.1, SHELL-1.3, SHELL-9.4
- **Status:** done

Move the player's tests to `#/movement/1` and its 16 s, and write the cases of
lesson 1 and the link on Home. With `SHIFU_EVIDENCE=1` save screenshots of the
movement's five phases and of Home before and after completion to
`docs/changes/22-lesson-1/evidence/`.

### T7: Test design of the second version

- **Stream:** A
- **Depends on:** T1
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/22-lesson-1/test-design.md`
- **Covers:** LESSON-9.1, LESSON-12.1, LESSON-12.2, LESSON-12.3, LESSON-12.4, LESSON-12.5, VOICE-5.1, VOICE-5.2
- **Status:** done

Replace the cases of the first script by those of decisions 5, 10 and 11 and the
script, and say which end-to-end cases change on the lesson page as it is now.

### T8: Specs and documents of the second version

- **Stream:** B
- **Depends on:** T2
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/lessons/spec.md`, `docs/architecture/README.md`, `app/README.md`, `app/src/lessons/lesson-1.md`, `README.md`
- **Covers:** none
- **Status:** done

Apply the lessons delta as it is now, and write the references of the new script.

### T9: The script and its recordings

- **Stream:** A
- **Depends on:** T3, T7
- **Kind:** implement
- **Complexity:** low
- **Owns:** `app/src/lessons/lesson-1.ts`, `app/src/lessons/shipped.ts`, `app/src/voice/recordings.json`, `app/public/voice/`
- **Covers:** LESSON-12.1, LESSON-12.2, LESSON-12.3, LESSON-12.4, LESSON-12.5, VOICE-5.1, VOICE-5.2
- **Status:** done

Implement decisions 5, 10 and 11, and record the new cues with
`npm --prefix app run voice:record`.

### T10: Unit tests of the second version

- **Stream:** C
- **Depends on:** T7, T8, T9
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/lessons/lesson-1.test.ts`, `app/src/voice/fit.test.ts`, `app/src/voice/recordings.test.ts`
- **Covers:** LESSON-12.1, LESSON-12.2, LESSON-12.3, LESSON-12.4, LESSON-12.5
- **Status:** done

Write the unit cases of the new test design.

### T11: End-to-end tests of the second version

- **Stream:** A
- **Depends on:** T9, T10
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/`, `app/playwright.config.ts`, `docs/changes/22-lesson-1/evidence/`
- **Covers:** LESSON-9.1, SHELL-1.1, SHELL-1.3, SHELL-9.4
- **Status:** done

Bring lesson 1's cases to the new script and the lesson page of #59, in Chromium
and WebKit, and take the pictures of the lesson again.

### T12: Room for the captions on a phone

- **Stream:** A
- **Depends on:** T11
- **Kind:** implement
- **Complexity:** low
- **Owns:** `app/src/ui/screens.css`, `app/e2e/lesson-1.spec.ts`, `docs/specs/lessons/spec.md`, `docs/changes/22-lesson-1/`
- **Covers:** LESSON-9.4
- **Status:** done

From the review: two captions of lesson 1 take three lines at 390 px wide and ran
under the buttons. The caption gets the room of its longest cue, with a test.
