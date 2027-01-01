# Tasks: Learn and Flow

Part of the [change folder for #94](design.md).

The trial came before T1; its answer is in the `## Build: trial` comment on #94 and in
the design. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3 to T10 | Test design, code, recordings, tests, review and evidence |
| B | T2 | ADR, specs and documents |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** high
- **Owns:** `docs/changes/94-learn-and-flow/test-design.md`
- **Covers:** LESSON-1.4, LESSON-10.3, LESSON-14.1, LESSON-14.2, LESSON-14.3, LESSON-14.4, LESSON-14.5, LESSON-14.6, LESSON-15.1, LESSON-15.2, LESSON-15.3, SHELL-9.1, SHELL-9.2, SHELL-9.5, SHELL-9.6, PROGRESS-1.3, PROGRESS-2.3
- **Status:** done

Write the cases with exact values, the exported names and types, the words and times of the Flow's cues after the trial's answer, and which present cases change (Home's links, the count of shipped lessons).

### T2: ADR, specs and documents

- **Stream:** B
- **Depends on:** T1
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/`, `docs/adr/`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** todo

Write ADR 0015 with status Accepted, apply the three deltas, and update the documents "Where it lands" names.

### T3: Link and mirror

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/animation/`
- **Covers:** LESSON-15.1, LESSON-15.2
- **Status:** todo

`linkMovements` and `mirrorMovement` (decisions 3 and 4), pure and naming no movement.

### T4: Flow as a lesson

- **Stream:** A
- **Depends on:** T3
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/lessons/`
- **Covers:** LESSON-1.4, LESSON-10.3, LESSON-14.1, LESSON-14.2, LESSON-14.3, LESSON-14.4, LESSON-14.5, LESSON-14.6, LESSON-15.1, LESSON-15.2, LESSON-15.3
- **Status:** todo

A segment's own movement and label in the types, the validator, the session and the progress; the `flow` part of lessons 1 and 2; `flowLesson` (decisions 1, 2, 5 to 8); the Flows in `shipped.ts`.

### T5: Record the new cues

- **Stream:** A
- **Depends on:** T4
- **Kind:** implement
- **Complexity:** low
- **Owns:** `app/src/voice/recordings.json`, `app/public/voice/`
- **Covers:** none
- **Status:** todo

Run `npm --prefix app run voice:record`. It downloads the Kokoro model the first time. No existing clip may change.

### T6: Home, routes and completion

- **Stream:** A
- **Depends on:** T4, T5
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/ui/`, `app/src/progress/`
- **Covers:** SHELL-9.1, SHELL-9.2, SHELL-9.5, SHELL-9.6, PROGRESS-1.3, PROGRESS-2.3, LESSON-14.3
- **Status:** todo

Decisions 9 to 11.

### T7: Unit tests

- **Stream:** A
- **Depends on:** T5, T6
- **Kind:** test-unit
- **Complexity:** high
- **Owns:** `app/src/animation/`, `app/src/lessons/`, `app/src/progress/`, `app/src/voice/`
- **Covers:** LESSON-1.4, LESSON-10.3, LESSON-14.1, LESSON-14.2, LESSON-14.3, LESSON-14.4, LESSON-14.5, LESSON-14.6, LESSON-15.1, LESSON-15.2, LESSON-15.3, PROGRESS-1.3, PROGRESS-2.3
- **Status:** todo

The unit cases of the test design, and a test that Learn of lessons 1 and 2 is unchanged. Each file finishes within about a minute.

### T8: End-to-end tests

- **Stream:** A
- **Depends on:** T6, T7
- **Kind:** test-e2e
- **Complexity:** high
- **Owns:** `app/e2e/`, `app/playwright.config.ts`
- **Covers:** SHELL-9.1, SHELL-9.2, SHELL-9.5, SHELL-9.6, PROGRESS-1.3, PROGRESS-2.3, LESSON-10.3, LESSON-14.3
- **Status:** todo

Home with no, one and both lessons completed, starting each mode, and the controls in Flow, in Chromium and WebKit. Captions of the Flows stay clear at the sizes of LESSON-9.4. On the controlled clock, as `home.spec.ts` does.

### T9: Final review

- **Stream:** A
- **Depends on:** T2, T8
- **Kind:** review
- **Complexity:** high
- **Owns:** none
- **Covers:** none
- **Status:** todo

Reads the whole change against the specs, the design and the issue. Build commits the fixes of its findings with this task.

### T10: Gather the evidence

- **Stream:** A
- **Depends on:** T9
- **Kind:** test-e2e
- **Complexity:** low
- **Owns:** `docs/changes/94-learn-and-flow/evidence/`
- **Covers:** SHELL-9.1, SHELL-9.2, SHELL-9.5, SHELL-9.6
- **Status:** todo

Pictures of Home with no, one and both lessons completed, and of the lesson page in Flow, on a phone and a laptop, from the reviewed code.
