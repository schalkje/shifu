# Tasks: Voice cues

Part of the [change folder for #21](design.md).

Build starts the tasks Gimli's `tasks.sh` names, several at once when they are
in different streams, and sets each task's status in the commit that completes
it. The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.3.0/docs/changes/README.md#tasksmd).

| Stream | Tasks | Concern |
|---|---|---|
| A | T1, T3, T4, T5, T6 | Test design, code and tests |
| B | T2 | Specs and documents |

### T1: Test design

- **Stream:** A
- **Depends on:** none
- **Kind:** test-design
- **Complexity:** medium
- **Owns:** `docs/changes/21-voice-cues/test-design.md`
- **Covers:** VOICE-1.1, VOICE-1.2, VOICE-2.1, VOICE-2.2, VOICE-3.1, VOICE-3.2, VOICE-4.1, VOICE-5.1
- **Status:** done

Write the cases with exact values, the fake synthesiser the unit and
end-to-end tests use, and the exported names.

### T2: Specs and documents

- **Stream:** B
- **Depends on:** none
- **Kind:** docs
- **Complexity:** medium
- **Owns:** `docs/specs/voice/spec.md`, `docs/specs/README.md`, `docs/architecture/README.md`, `app/README.md`
- **Covers:** none
- **Status:** done

Create the voice spec from its delta, and describe the voice folder, the
controls and the settings.

### T3: The voice

- **Stream:** A
- **Depends on:** T1
- **Kind:** implement
- **Complexity:** medium
- **Owns:** `app/src/voice/types.ts`, `app/src/voice/voice.ts`, `app/src/voice/settings.ts`, `app/src/voice/fit.ts`
- **Covers:** VOICE-1.1, VOICE-1.2, VOICE-2.1, VOICE-2.2, VOICE-3.1, VOICE-3.2, VOICE-4.1, VOICE-5.1
- **Status:** done

Implement decisions 1 to 7 and 9.

### T4: Unit tests

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** test-unit
- **Complexity:** medium
- **Owns:** `app/src/voice/voice.test.ts`, `app/src/voice/settings.test.ts`, `app/src/voice/fit.test.ts`
- **Covers:** VOICE-1.1, VOICE-1.2, VOICE-2.1, VOICE-2.2, VOICE-3.1, VOICE-3.2, VOICE-4.1, VOICE-5.1
- **Status:** done

Write the unit cases of `test-design.md`.

### T5: The session page

- **Stream:** A
- **Depends on:** T1, T3
- **Kind:** implement
- **Complexity:** low
- **Owns:** `app/src/ui/SessionScreen.tsx`, `app/src/ui/LessonControls.tsx`, `app/src/ui/screens.css`
- **Covers:** VOICE-2.2, VOICE-3.1, VOICE-3.2, VOICE-4.1
- **Status:** todo

Connect the voice to the session page and add its controls: decision 8.

### T6: End-to-end tests

- **Stream:** A
- **Depends on:** T1, T5
- **Kind:** test-e2e
- **Complexity:** medium
- **Owns:** `app/e2e/voice.spec.ts`, `app/e2e/lesson.spec.ts`
- **Covers:** VOICE-1.1, VOICE-2.1, VOICE-2.2, VOICE-3.1, VOICE-3.2, VOICE-4.1
- **Status:** todo

Write `voice.spec.ts` with a fake synthesiser in the page, and keep
`lesson.spec.ts` true.
