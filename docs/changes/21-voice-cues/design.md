# Design: Voice cues

Part of the [change folders](../README.md).

- **Issue:** #21, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #21, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** [`test-design.md`](test-design.md).
- **Spec delta:** [voice](specs/voice/delta.md), a new capability.

## Approach

A new folder `app/src/voice/` listens to the session and speaks its cues
through the browser's speech synthesiser. The session does not know about it.
The session page gets a Mute button and a voice choice.

## Decisions

1. **The voice follows the session; it never drives it.** `createVoice` in
   `voice/voice.ts` subscribes to the session and reads its snapshot. Nothing in
   the lessons layer changes. The synthesiser, the settings' storage and the way
   to make an utterance are passed in, so unit tests use a fake.
2. **When it speaks.** A cue is spoken when the session is `playing`, the cue's
   `speak` is true, and its `activation` is one the voice has not finished; a
   cue that runs on is not started twice. The
   text is the caption's. Before each cue it calls `cancel()`, so speech never
   queues up and never falls behind the movement. A cue with `speak` false
   does not cut off the one before it.
3. **When it stops.** `cancel()` when the session is not `playing`, when the
   segment changes or starts again (Back), when the cue on screen clears, on
   Mute and on `dispose()`. When the page is put away (`pagehide`: a reload, a
   closed tab) the session page pauses the session, as no cleanup runs then and
   some browsers would finish the sentence.
4. **Pause without `pause()`.** The synthesiser's own `pause()` is not used,
   as browsers differ in what it does. When a pause cuts a cue off and the
   session resumes with the same activation, that cue is spoken again from its
   start. One that was finished is not. The same holds for unmuting, and
   for voices that arrive late. Only the cue on screen is ever spoken.
5. **Voices.** Those whose `lang` is English (`en`, `en-*`, `en_*`), local ones first, then by
   name. The list is read at the start and at `voiceschanged`, since browsers
   may fill it late. The chosen voice is remembered by its `voiceURI`; without a
   choice, or when that voice is gone, it is the default English voice, or else
   the first. Every utterance has `lang` `en` or the voice's own, and rate 1.
6. **Unavailable.** Without `speechSynthesis` in the browser, or while there is
   no English voice, there are no voice controls and nothing is spoken. An
   utterance's `error`, or a call that throws, is ignored: the caption is
   there. After `not-allowed` the next cue tries again, so sound starts once
   the browser allows it.
7. **Settings.** `{ version: 1, muted: boolean, voiceURI: string | null }` in
   `localStorage` under `shifu.voice`. Unreadable or failing storage gives the
   defaults, not muted and no choice, without an error; a newer version is not
   written over.
8. **Controls.** On the session page, before the camera controls: a button
   "Mute" with `aria-pressed`, and a select "Voice" only when there are at
   least two English voices.
9. **Cues that fit.** `voice/fit.ts` estimates how long a text takes: 0.4 s per
   word and 0.3 s for the cue. `cuesThatDoNotFit(lesson)` compares that with the
   time until the next spoken cue, or the end of the segment or repetition, at
   the segment's speed. A test runs it on every lesson the app ships. It is a
   check for authors, not a rule of `validateLesson`: a voice's real speed is
   not known.

No ADR: the issue sets the Web Speech API, and nothing outside `voice/` and the
session page depends on it.

## Where it lands

- `docs/specs/voice/spec.md` (new) and its row in `docs/specs/README.md`.
- `docs/architecture/README.md`: the voice folder and its place in the layers.
- `docs/changes/README.md`: the index row of this folder.
- `app/README.md`: the voice on the session page, its settings, and the layout.
- `app/src/voice/`, `app/src/ui/SessionScreen.tsx`,
  `app/src/ui/LessonControls.tsx`.

## Risks

- Voices differ per device in quality, speed and offline use. The captions
  carry every word, and #22 checks real phones.
- A browser may refuse speech until the user has pressed something. Nothing
  links to `#/session` yet, and it plays when it opens, so after opening the
  address or a reload the first cue may stay silent. The caption shows it, and
  the next cue tries again. From #22 a press on Home opens the lesson.
- Voices that arrive late make the voice controls appear after the page has
  opened.
- Some browsers do not report `end`. The voice then only treats a finished cue
  as cut off, and may say it again after a pause.
