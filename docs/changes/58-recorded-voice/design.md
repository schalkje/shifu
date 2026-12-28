# Design: Recorded voice

Part of the [change folders](../README.md).

- **Issue:** #58, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #58, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** [`test-design.md`](test-design.md), written by T1.
- **Spec delta:** [voice](specs/voice/delta.md).

## Approach

The rules for when a cue is spoken or cut off
([`voice.ts`](../../../app/src/voice/voice.ts), `createVoice`) stay as they are.
They call a synthesiser through a small interface, `VoiceSynthesiser`. A player
of recordings now implements that interface in place of the browser's speech.
A script for developers makes the recordings beforehand and writes a list of
them, which the app and the tests read.

## Decisions

1. **The recordings.** One MP3 (mono, 24 kHz, 48 kbit/s) for each text and voice,
   at `app/public/voice/<voice>/<clip>.mp3`. `<clip>` is a slug of the text and
   the first 8 hex digits of its SHA-256, so a changed text is another clip, and
   lessons with the same text share one. MP3 plays in Safari and Chrome, and in
   both of the browsers the tests use (tried on 2026-12-28). It is about a
   fifteenth of the size of the WAV files.
2. **The list.** `app/src/voice/recordings.json`:
   `{ "voices": [{ "id", "name", "lang" }], "clips": { "<text>": { "file": "<clip>", "seconds": { "<voice id>": 1.9 } } } }`.
   The first voice is the default: `bf_emma` "Emma (UK)" `en-GB`, then `af_heart`
   "Heart (US)" and `am_michael` "Michael (US)", both `en-US`. `seconds` is the
   length of the MP3 file.
3. **The player.** `createRecordedSynthesiser` in `app/src/voice/recorded.ts`
   implements `VoiceSynthesiser`: `getVoices` gives the voices of the list,
   `speak` plays the clip of the utterance's text and voice and fires `onend` when
   it ends, `cancel` stops it at once. A text that is not in the list, a file
   that does not load and a refused `play()` are ignored: the caption is there.
   The audio element, the list and `fetch` are passed in, so unit tests use fakes.
4. **One audio element for the app,** as phones let an element play by itself
   only after a press has started it. A listener added in `main.tsx` starts it
   with a moment of silence (`app/public/silence.wav`) at the first press or key,
   on any screen, so the
   press on Home that opens a lesson counts. When a page is opened by its address,
   the first cues stay silent until the user presses something; the next cue is
   then heard.
5. **Clips are fetched ahead.** When the page opens, and when another voice is
   chosen, the clips of the lesson in that voice are fetched, so that the browser
   can play them from its cache (Chromium does; Playwright's WebKit on Windows
   asks for each again). They are always played from their address. Playing them
   from object URLs was tried: Playwright's WebKit on Windows refuses to, and a
   phone that did the same would be silent. Clips of other voices are not fetched.
6. **Putting the page away.** The session also pauses when the page becomes
   hidden (`visibilitychange`), as well as at `pagehide`. Otherwise a locked phone
   would finish the sentence while the figure stands still. Back on the page, the
   session is paused where it was.
7. **The browser's speech is removed.** `createBrowserVoice` uses the player;
   nothing uses `speechSynthesis`. In a browser without `Audio` there is no voice
   and there are no voice controls. A stored choice of a browser voice is not in
   the list, so Emma is used, by the rule that is there now.
8. **Fit.** `cuesThatDoNotFit(lesson, secondsOf)` compares the longest recording
   of a text, over the three voices, with the cue's time. The estimate of 0.4 s a
   word goes. A cue without a recording is reported as not fitting.
9. **The lessons that ship** are listed in `app/src/lessons/shipped.ts`
   (`SHIPPED_LESSONS`), read by the script and the tests. On `main` that is the
   sample lesson; #22 replaces it with lesson 1.
10. **The script.** `npm --prefix app run voice:record` installs the tools of
    `app/tools/voice/`, which has a `package.json` and lockfile of its own, and
    runs `record.mjs`. It loads `SHIPPED_LESSONS` through the app's own Vite,
    generates the clips that are missing with Kokoro at speed 0.92, trims the
    silence at both ends to 0.05 s, encodes them, writes the list and removes
    clips no lesson uses. `--all` makes every clip again. The app's install and
    CI never run it, and nothing of it is in the build.
11. **Versions.** `kokoro-js` 1.2.1, `wasm-media-encoders` 0.7.0, and the model
    `onnx-community/Kokoro-82M-v1.0-ONNX` at revision
    `1939ad2a8e416c0acfeecc08a694d14ef25f2231`, `q8`, on the CPU.

[ADR 0014](../../adr/0014-recorded-voice.md), written by T2, records decisions 1
and 7 and the choice of Kokoro. For its options and licences:

- **Kokoro, recorded beforehand** (chosen). The model and its voices are
  Apache-2.0. The [model card](https://huggingface.co/hexgrad/Kokoro-82M) says it
  was trained "exclusively on permissive/non-copyrighted audio data", which
  includes under 1 hour of CC BY 3.0 (Koniwa) and under 11 hours of CC BY 4.0
  audio (SIWIS). Read on 2026-12-28. The card sets no terms for the speech it
  makes. `kokoro-js` is Apache-2.0. `wasm-media-encoders` is MIT and wraps LAME,
  which is LGPL; it is a tool and is not shipped.
- **The browser's speech** (today). Free and without files, but the owner found
  it bad on a phone, and it differs per device.
- **Kokoro in the browser.** A model of about 90 MB to download, and slow on a phone.
- **A cloud speech service.** An account, a cost and terms for each provider.
- **A person's recordings.** The best quality, but every changed cue needs a new
  session. The player would play them unchanged, so this stays open.

## Where it lands

- `docs/specs/voice/spec.md`: the delta. `docs/specs/README.md`: the voice row,
  if it names the browser's speech.
- `docs/adr/0014-recorded-voice.md` (new) and its row in `docs/adr/README.md`.
- `docs/architecture/README.md`: the voice folder, the recordings and the script.
- `app/README.md`: the voice on the session page, how to record a lesson, the
  layout.
- `docs/changes/README.md`: this folder in the index.
- Code: `app/src/voice/`, `app/src/lessons/shipped.ts`, `app/src/main.tsx`,
  `app/src/ui/SessionScreen.tsx`, `app/tools/voice/`, `app/public/voice/`,
  `app/package.json`, and the tests.

## Risks

- **Phones.** Only real ones show whether the unlocking of decision 4 works; the
  owner's check (AC7) waits for it before the merge.
- **A tight cue.** "Keep the shoulders relaxed." has 2 s in the sample lesson, and
  takes 1.75 s in Emma's voice before its padding. The fit test guards it.
- **Generated speech can be wrong,** for example a mispronounced word, and no test
  hears it. The owner listens to every clip of a shipped lesson in Emma's voice.
- **Size.** About 20 KB a clip and voice. Only the chosen voice is fetched.
