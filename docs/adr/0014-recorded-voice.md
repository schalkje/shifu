# 0014. The voice is recorded beforehand, with Kokoro

Part of the [architecture decision records](README.md).

- **Status:** Accepted
- **Date:** 2026-12-28
- **Issue:** [#58](https://github.com/schalkje/shifu/issues/58)

## Context

The app speaks the cues of a session
([voice spec](../specs/voice/spec.md)). It did so with the browser's speech,
which is free and needs no files, but the owner found it bad on a phone, and it
differs per device. [Change 58](../changes/58-recorded-voice/design.md) designs
the replacement.

## Decision

Record the spoken cues beforehand with **Kokoro**, ship the recordings with the
app, and play them in place of the browser's speech.

- **The recordings.** One MP3 (mono, 24 kHz, 48 kbit/s) for each text and voice,
  at `app/public/voice/<voice>/<clip>.mp3`. `<clip>` is a slug of the text and
  the first 8 hex digits of its SHA-256, so a changed text is another clip, and
  lessons with the same text share one. MP3 plays in Safari and Chrome, and in
  both of the browsers the tests use (tried on 2026-12-28). It is about a
  fifteenth of the size of the WAV files.
- **The browser's speech is removed.** Nothing uses `speechSynthesis`.
- **Versions.** `kokoro-js` 1.2.1, `wasm-media-encoders` 0.7.0, and the model
  `onnx-community/Kokoro-82M-v1.0-ONNX` at revision
  `1939ad2a8e416c0acfeecc08a694d14ef25f2231`, `q8`, on the CPU. The voices come with
  `kokoro-js`, so its version pins them. `@huggingface/transformers` 3.8.1, which
  `kokoro-js` uses, is pinned too, as the script sets the revision through it.
- **Licences.** Kokoro's model and voices are Apache-2.0. The
  [model card](https://huggingface.co/hexgrad/Kokoro-82M) says it was trained
  "exclusively on permissive/non-copyrighted audio data", which includes under
  1 hour of CC BY 3.0 (Koniwa) and under 11 hours of CC BY 4.0 audio (SIWIS).
  Read on 2026-12-28. The card sets no terms for the speech it makes.
  `kokoro-js` is Apache-2.0. `wasm-media-encoders` is MIT and wraps LAME, which
  is LGPL; it is a tool and is not shipped.

## Considered options

- **Kokoro, recorded beforehand.** Chosen.
- **The browser's speech.** Free and without files, but the owner found it bad
  on a phone, and it differs per device. Rejected.
- **Kokoro in the browser.** A model of about 90 MB to download, and slow on a
  phone. Rejected.
- **A cloud speech service.** An account, a cost and terms for each provider.
  Rejected.
- **A person's recordings.** The best quality, but every changed cue needs a new
  session. Not chosen now. The player would play them unchanged, so this stays
  open.

## Consequences

- A changed cue needs a new recording before it can ship
  ([VOICE-5.2](../specs/voice/spec.md#scenario-voice-52-every-spoken-cue-is-recorded)).
  How to record is in the [app's README](../../app/README.md#recording-a-lesson).
- The files add to the repository's size, about 20 KB a clip and voice. Only the
  chosen voice is fetched.
- Generated speech can be wrong, for example a mispronounced word, and no test
  hears it. A person listens to it: the owner listens to every clip of a shipped
  lesson in Emma's voice.
- Phones let an audio element play by itself only after a press has started it,
  so a page opened by its address is silent until the user presses something.
- The script's packages are not part of the app, its install or CI. On 2026-12-28
  `npm audit` reported four high findings in them (`sharp` and `tar`), for `sharp`
  without a fix. They touch only the computer of whoever records, and the script
  reads no files but its own model.
