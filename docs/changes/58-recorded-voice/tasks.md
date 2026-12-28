# Tasks: Recorded voice

Part of the [change folder for #58](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.3.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T5, T6 | Test design, the script, the player and the tests |
| B | T2 | Spec, ADR and documents |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/58-recorded-voice/test-design.md`
- **Covers:** VOICE-1.1, VOICE-2.3, VOICE-3.2, VOICE-4.1, VOICE-5.1, VOICE-5.2
- **Status:** done

Write the cases with exact values, the fake audio element of the unit tests and
of the end-to-end tests, the exported names and types of `recorded.ts`, and which
present cases of the voice stay, change or go.

### T2: Spec, ADR and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/voice/spec.md`, `docs/specs/README.md`, `docs/adr/0014-recorded-voice.md`, `docs/adr/README.md`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Apply the delta to the voice spec, write ADR 0014 from the design, and update the
documents "Where it lands" names.

### T3: The script and the recordings

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/tools/voice/`, `app/public/voice/`, `app/src/voice/recordings.json`, `app/src/lessons/shipped.ts`, `app/package.json`
- **Covers:** VOICE-5.2
- **Status:** done

Write `record.mjs` with its package and lockfile, the list of shipped lessons and
the `voice:record` script (decisions 1, 2, 9, 10 and 11), and run it for the
sample lesson. Running it again changes no file.

### T4: The player

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** implement
- **Complexity:** high
- **Owns:** `app/src/voice/recorded.ts`, `app/src/voice/voice.ts`, `app/src/voice/types.ts`, `app/src/voice/fit.ts`, `app/src/voice/fit.test.ts`, `app/src/voice/voice.test.ts`, `app/src/main.tsx`, `app/public/silence.wav`, `app/src/ui/SessionScreen.tsx`, `app/src/ui/LessonControls.tsx`
- **Covers:** VOICE-1.1, VOICE-2.3, VOICE-3.2, VOICE-4.1, VOICE-5.1
- **Status:** done

Play the recordings in place of the browser's speech (decisions 3 to 8). Change
the present unit tests only where the test design says their case changes, so
that the type check passes.

### T5: Unit tests

- **Stream:** A
- **Depends on:** T4
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/voice/recorded.test.ts`, `app/src/voice/recordings.test.ts`, `app/src/voice/fit.test.ts`, `app/src/voice/voice.test.ts`
- **Covers:** VOICE-1.1, VOICE-3.2, VOICE-4.1, VOICE-5.1, VOICE-5.2
- **Status:** todo

Implement the unit cases of the test design, and the trial break.

### T6: End-to-end tests

- **Stream:** A
- **Depends on:** T4, T5
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/`, `app/playwright.config.ts`, `docs/changes/58-recorded-voice/evidence/`
- **Covers:** VOICE-1.1, VOICE-2.1, VOICE-2.2, VOICE-2.3, VOICE-3.1, VOICE-3.2, VOICE-4.1
- **Status:** todo

Move the voice's end-to-end tests from the fake synthesiser to a fake audio
element, run them in Chromium and WebKit, and play one real recording in both.
Tests of other screens that took the browser's speech away do so for audio.
