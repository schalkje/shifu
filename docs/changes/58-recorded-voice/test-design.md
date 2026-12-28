# Test design: Recorded voice

Part of the [change folder for #58](design.md).

The cases the tests of this change must cover, and what T3 to T6 must agree on.
The form and the older case letters are those of the
[test design of #21](../21-voice-cues/test-design.md). What that design says
and this one does not replace still holds: the rules of when `speak` and
`cancel` are called, the settings, the page's controls, the lesson times, the
texts A to I and the log notation (`c`, `s(X)`, `-`).

## Shared fixtures and conventions

### The recordings and the list (T3)

- `recordings.json` has the type `Recordings` (below). `voices`, in order:
  `bf_emma` "Emma (UK)" `en-GB`, `af_heart` "Heart (US)" `en-US`, `am_michael`
  "Michael (US)" `en-US`.
- `clips` has one entry for each spoken text of the shipped lessons, and no
  other. A text in several places has one entry. Today: A, C, D, E, F, G, H, I.
- `file` has no folder and no extension: `<slug>-<hash>`.
  - Slug: `text.toLowerCase()`; each run of characters outside `a-z0-9` becomes
    `-`; `-` at both ends removed; cut to 40 characters; a `-` at the end
    removed again; if nothing is left, `cue`.
  - Hash: the first 8 lowercase hex digits of the SHA-256 of the text's UTF-8
    bytes.
  - Example: `Breathe in, arms up.` has the slug `breathe-in-arms-up`.
- `seconds` has one number above 0 for each voice id: the length of that MP3,
  to 3 decimals. At 48 kbit/s it is within 0.1 of the file's bytes / 6000.
- `app/public/voice/` holds `<voice id>/<file>.mp3` and nothing else.
- The written JSON passes `format:check`.

`app/src/lessons/shipped.ts`:

```ts
export const SHIPPED_LESSONS: readonly Lesson<StickPlusJointName>[]; // today [SAMPLE_LESSON]
```

### Exported names (T4)

Added to `voice/types.ts`; the types there now stay as they are.

```ts
export interface Recordings {
  readonly voices: readonly { readonly id: string; readonly name: string; readonly lang: string }[];
  readonly clips: Readonly<
    Record<string, { readonly file: string; readonly seconds: Readonly<Record<string, number>> }>
  >;
}
/** The parts of an `HTMLAudioElement` that are used. */
export interface AudioElement {
  src: string;
  readonly paused: boolean;
  readonly ended: boolean;
  onended: ((event: never) => void) | null;
  onerror: ((event: never) => void) | null;
  play(): Promise<void>;
  pause(): void;
}
```

`voice/recorded.ts` (all options are required):

```ts
export type FetchClip = (
  url: string,
  init: { signal: AbortSignal },
) => Promise<{ readonly ok: boolean; blob(): Promise<Blob> }>;
export interface RecordedOptions {
  readonly recordings: Recordings;
  readonly audio: AudioElement;
  readonly texts: readonly string[]; // to fetch ahead
  readonly baseUrl: string; // ends with '/'
  readonly fetch: FetchClip;
  readonly createObjectURL: (blob: Blob) => string;
  readonly revokeObjectURL: (url: string) => void;
}
export interface RecordedSynthesiser extends VoiceSynthesiser {
  fetchAhead(voiceId: string): void;
  dispose(): void;
}
export function createRecordedSynthesiser(options: RecordedOptions): RecordedSynthesiser;

/** The app's one element, `new Audio()` at the first call; `null` without `Audio`. */
export function appAudio(): AudioElement | null;
export interface UnlockOptions {
  readonly target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  readonly audio: AudioElement;
  readonly createObjectURL: (blob: Blob) => string;
}
/** Returns a function that removes the listeners. */
export function unlockOnFirstPress(options: UnlockOptions): () => void;
/** The texts of the cues with `speak` true, in order of first appearance, each once. */
export function spokenTexts<J extends string>(lesson: Lesson<J>): readonly string[];
```

`voice/fit.ts` (`estimateSpeechSeconds` goes; `CueThatDoesNotFit` stays):

```ts
export type SecondsOf = (text: string) => number | undefined;
export function longestRecording(recordings: Recordings): SecondsOf;
export function cuesThatDoNotFit<J extends string>(
  lesson: Lesson<J>,
  secondsOf: SecondsOf,
): readonly CueThatDoesNotFit[];
```

- `longestRecording` gives the largest length over `recordings.voices`, and
  `undefined` when the text has no clip or a voice has no length.
- A spoken cue with `secondsOf(text) === undefined` is reported with
  `needed: Number.POSITIVE_INFINITY`. The rest of the rule (time available,
  tolerance 1e-9, order) stays.

`voice/voice.ts`: `createVoice` does not change.
`createBrowserVoice(session: VoiceSession, texts: readonly string[]): Voice`,
and `SessionScreen` passes `spokenTexts(SAMPLE_LESSON)`.

- Without `appAudio()`, the synthesiser is `null`.
- With it: a player on `appAudio()`, `import.meta.env.BASE_URL`, the global
  `fetch` (wrapped, not passed unbound) and `URL`. Utterances are plain objects
  (`voice: null`, `lang: ''`, `rate: 1`, `onend: null`).
- `fetchAhead(snapshot.voiceURI)` at creation, also when muted, and on every
  change of the voice's snapshot.
- Its `dispose` disposes the voice, then the player.

### The player (T4)

- **`getVoices`**: the list's voices in order, as `{ voiceURI: id, name, lang,
  localService: true, default: <first only> }`. `addEventListener` and
  `removeEventListener` do nothing.
- **Address** of a clip: `<baseUrl>voice/<voice id>/<file>.mp3`.
- **A clip is current** from its `speak` until it ends, fails, is cancelled or
  is replaced. **Drop** means: forget it and set `onended` and `onerror` to
  `null`. Drop comes before any `pause()`.
- **`speak(u)`**, all in the same call, with nothing awaited (the press must
  cover `play()`, and the cue's time is that of the call):
  1. If a clip is current: drop it, `pause()`.
  2. Without a clip for `u.text` (own property), or without a length for
     `u.voice.voiceURI`, or with `u.voice` null: stop here.
  3. `src` = the object URL held for the address, else the address; set
     `onended` and `onerror`; `play()`.
- **`cancel()`**: drop, then `pause()`, always, also with nothing current.
- **`onended`** counts only if its clip is still current, `audio.ended` is true
  and `audio.src` reads as it did after it was set. Then drop, and call
  `u.onend` with the event. So a late event of an older clip and the end of
  the silence finish no cue.
- **Failure** of the current clip (`onerror`; `play()` rejects for any reason,
  `AbortError` included; `play()` throws): drop, `pause()`, no `onend`, no
  retry. A rejection or event of a clip that is no longer current does nothing,
  so an interrupted `play()` never pauses the next clip.
- `speak` never throws, and every `play()` promise has a handler.
- **`fetchAhead(id)`**:
  - An id not in the list, or the same id as the last call: nothing.
  - Else: abort the unfinished fetches of the last call, then fetch each of
    `texts` that has a clip and no held URL, each address once, with that
    call's signal.
  - For an `ok` response: `response.blob()`, and `createObjectURL` of **that
    blob**, unless the signal is aborted by then (checked after `blob()`).
  - A rejected or not-`ok` fetch is ignored.
  - Held URLs stay until `dispose`, also for a voice no longer chosen.
- **`dispose()`**: if a clip is current, drop it and `pause()` (else no call on
  the element). Abort the fetches and revoke each held URL once. Afterwards
  `speak`, `cancel`, `fetchAhead` and `dispose` do nothing.

### Unlocking (T4)

- `main.tsx` calls it once when `appAudio()` is not null, with `window`.
- Listens to `click` and `keydown` in the capture phase. Not `pointerdown`: a
  touch gives no permission to play on it.
- A `keydown` with `key` `Escape` does nothing.
- If `audio.paused` is false, the press does nothing: a clip is playing.
- Else `src` = the silence and `play()`. The silence is a WAV made in code
  (no `data:` URI, no file): mono, 8 kHz, 8-bit PCM, 400 samples of value 128,
  444 bytes, type `audio/wav`. Its object URL is made once, at the first use,
  and never revoked.
- When that `play()` resolves, both listeners are removed. When it rejects or
  throws, the next press tries again. Unlocking sets no `onended`.
- A cue spoken in the same press replaces the silence. A `cancel()` in the same
  press may pause it; that is harmless.

### The page (T4)

`SessionScreen` pauses the session at `pagehide`, and at `visibilitychange`
when `document.visibilityState === 'hidden'`. Nothing resumes it. Both
listeners are removed when the screen is left.

### Unit tests (T5)

- `// @vitest-environment node`; each test name starts with its scenario ID.
  Player and unlock cases are in `recorded.test.ts`.
- **Fake element** (`AudioElement`), with one log of `src <value>`, `play` and
  `pause`. It starts paused, not ended.
  - Setting `src` pauses it, clears `ended` and rejects a pending `play()` with
    an error named `AbortError`. `pause()` pauses it and does the same.
  - `play()` unpauses it and returns a pending promise.
  - The test drives it: `start()` resolves the promise; `finish()` sets paused
    and ended, then calls `onended`; `fail()` calls `onerror`; `refuse(name)`
    sets paused and rejects the promise. A switch makes `play()` throw, after
    it is logged.
- **Fake fetch:** records `{ url, signal }` and stays pending. The test answers
  with `ok` true or false, or rejects. It does not react to the signal itself,
  so a test can answer after an abort.
- **Fake object URLs:** `blob:1`, `blob:2`, ... in order of creation; revoked
  URLs are recorded.
- "Wait", and after every answer, rejection, `start()` or `refuse()`: `await` a
  `setTimeout` of 0.
- **List** (made up): the three voices above; `One.` with file `one-00000001`
  and seconds 1, 1.2, 1.1 (Emma, Heart, Michael); `Two.` with `two-00000002`
  and 2, 2, 2. `baseUrl` is `/app/`; `texts` is `One.`, `Two.`, `One.`,
  `Gone.`.
- E1 and E2 are Emma's addresses of `One.` and `Two.`
  (`/app/voice/bf_emma/one-00000001.mp3`); M1 and M2 are Michael's.
- "speak One" means an utterance with `One.`, Emma's voice from `getVoices` and
  a spy as `onend`.

### e2e (T6)

- `voice.spec.ts` keeps its own `openSession`, `step`, `stepTo` and literals.
- **Fake `Audio`**, installed by `addInitScript` before `goto`. It reads the
  clips as `{ <file>: <text> }`, built in the spec from `recordings.json` with
  `readFileSync`. Cue texts stay literals.
  - `window.Audio` is a class as the unit fake, but `play()` resolves at once
    and nothing rejects. Options: `playThrows`; `refuseFirst` (the first
    `play()` of a clip rejects with `NotAllowedError` and leaves it paused). A
    `play()` that throws or rejects is logged first.
  - It wraps `fetch`, `Response.prototype.blob` and `URL.createObjectURL` and
    `revokeObjectURL` (all still do their real work), so that an object URL of
    a clip leads back to its `/voice/<voice>/<file>.mp3`.
  - `window.__audio`: `calls`; `fetched` (clip paths asked for); `made` and
    `revoked` (object URLs of clips); `instances` (elements made); `end()`
    (finishes the element's clip); `fail()` (its `onerror`).
- **A call** is `{ type, at, text?, voice?, blob? }`: `play()` of a clip is
  `speak` (`voice` from the path, `blob`: whether `src` was an object URL),
  `play()` of anything else is `unlock`, every `pause()` is `cancel`. `at` is
  `.lesson`'s `data-time`, or `null`.
- The notation leaves `unlock` out, so the present `c` and `s(X)` logs stay.
  A **raw** log keeps it.
- "No audio": an init script defines `window.Audio` as `undefined`.
- "Hide": define `document.visibilityState` and `document.hidden` as `hidden`
  and `true`, then dispatch `visibilitychange` on `document`. "Show" is the
  reverse.
- **Real element** (cases 1.1 s and t only): no fake. An init script replaces
  `window.Audio` with a function that returns a real element and records its
  `playing`, `ended` and `error` events with `src` and `duration`. A clip is an
  event with `duration` above 0.5; the silence is shorter.
- `voice.spec.ts` runs in Chromium and WebKit: `app/playwright.config.ts` adds
  it to `APP_SHELL` (see Outside the Owns lists).
- `lesson.spec.ts`: the `beforeEach` of `lesson page` removes `Audio` in place
  of the two speech globals. With `Audio` there are now always three voices, so
  Mute and Voice would change the layout that is tested, and clips would be
  fetched and played. No expected result changes. The other spec files that
  open `#/session` (home, theme, viewpoint) took no speech away and stay; if
  one fails because of the voice controls, remove `Audio` there too and report
  it.
- Evidence pictures go to `docs/changes/58-recorded-voice/evidence/`, from
  Chromium only; the names stay.

### Outside the Owns lists (for Build)

- `app/playwright.config.ts` is in no task's Owns. T6 needs it for WebKit.
- If a real recording is longer than its cue's time (case 5.1 a), no task owns
  `sample-lesson.ts`, where it would be fixed.

### Trial break (T5)

In `recordings.test.ts`, add for one run a lesson with the spoken cue
`Not recorded.` to the lessons compared. Case VOICE-5.2 b must fail with
`Not recorded.: not in the list` among its problems. Remove it and report the
failure.

## Cases

### VOICE-1.1: Each cue once

Implemented by: T5 (a to d present; f to p), in `voice.test.ts` and
`recorded.test.ts`; T6 (e, q to t), in `voice.spec.ts`.

a to d stay unchanged.

| Case | Kind | Given | Expected |
|---|---|---|---|
| e (changed) | normal | e2e: open, `stepTo(49)` | The 14 texts of case b in order; a `c` right before each; each `at` in `[t - 0.25, t]` (A: `0.00`); each voice `bf_emma`. No `lang` or `rate` |
| f | normal | speak One; then `finish()` | Log `src E1`, `play`; `onend` not yet called; then called once, no further log |
| g | edge | speak One, keep its `onended` as h; `cancel()`; speak Two; call h; call `audio.onended` while `ended` is false; then `finish()` | Neither h nor the early call ends anything; One's `onend` never; Two's once |
| h | edge | speak One; `cancel()`; `finish()`; `cancel()` | Log after speak: `pause`, then `pause`; `onended` and `onerror` null; no `onend` |
| i | edge | speak One; speak Two without `cancel`; wait | Log `src E1`, `play`, `pause`, `src E2`, `play`, and no more; One's `onend` never |
| j | edge | speak One; set `audio.src` to `x`; `finish()` | `onend` not called |
| k | normal | `fetchAhead('bf_emma')`; speak One; answer E2, then E1; `cancel()`; speak One; `fetchAhead('bf_emma')` | Fetched E1, E2 only, signals not aborted; first `src E1`, then `src blob:2`; no third fetch |
| l | edge | `fetchAhead('bf_emma')`, answer E1; speak One; `dispose()`; answer E2; then `speak`, `cancel`, `fetchAhead('af_heart')`, `dispose`. In another run `dispose()` with nothing current | At `dispose`: log `pause`, revoked `blob:1`, E2's signal aborted. Then no URL made, no log, no fetch, no second revoke. Other run: no log |
| m | normal | Unlock on an `EventTarget`; `click`; `start()`; `finish()`; `click` | Nothing before the first click; then `src blob:1`, `play`; the blob is `audio/wav`, 444 bytes, starts `RIFF`, has `WAVE` at byte 8; the second click does nothing |
| n | edge | Unlock; `keydown` with `key` `Escape`; `keydown` with `key` `a` | No call; then `src blob:1`, `play` |
| o | edge | speak One; `click`. In another run `click`, then speak One, wait, `finish()` | The click adds no call, One plays on. Other run: log `src blob:1`, `play`, `src E1`, `play`; One's `onend` once |
| p | failure | `click`; `refuse('NotAllowedError')`; wait; `click`; then call the remover, `finish()`, `click`. In another run `play()` throws | `src blob:1`, `play` twice, one URL made; after removal nothing. Other run: no uncaught error |
| q | normal | e2e: open; wait for 8 `made`; `stepTo(5)` | `fetched` as a set is Emma's 8 addresses, no other voice; C's `speak` has `blob` true |
| r | normal | e2e: open `#/`; click the link `Start lesson 1`; click the link `Home`. Then a new page at `#/session`, to 1 s; click Pause; click Play | Raw log on Home and lesson: `unlock` once, after the first click. Session: no `unlock` before a press; Pause: `c`; Play: `unlock`, `c`, `s(A)`. `instances` 1 |
| s | normal | e2e, real element, both browsers: init script rejects `fetch` of clips; open; clear the record; click Exit, click Play, `step` 2; wait up to 10 s; click Pause, click Play; wait 1 s | A clip event `ended`, `src` holds `/voice/bf_emma/` and ends `.mp3`; no `error` for a clip; no new clip `playing` after the last Play (the cue was finished) |
| t | normal | The same without rejecting `fetch`; click Exit only after 8 clip requests have finished | The same, with `src` of the `ended` clip starting `blob:` |

Exit and Play give the cue a new activation, so it is spoken even if the
browser already played it to its end on opening.

If t fails in one browser and s passes, T6 reports it and does not weaken it.

### VOICE-2.3: Putting the page away

Implemented by: T6, in `voice.spec.ts`. Each case starts at 7 s with the log
taken.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Dispatch `pagehide` on `window`; `step` 4; click Play (the former 2.2 o) | `c`, `data-state` `paused`; `-`; `c s(C)` |
| b | normal | Hide; `step` 4 | `c`; `paused`; `data-time` the same after the steps; `-` |
| c | edge | Click Pause; take; hide | `-`, still `paused` |
| d | edge | Hide; take; show; `step` 4; then click Play | `-`, `paused`, same `data-time`; then `c s(C)`, `playing` |
| e | edge | Hide, then dispatch `pagehide` | One `c` in all, `paused` |
| f | edge | Show while playing | `-`, `playing` |

### VOICE-3.2: Choosing a voice

Implemented by: T5 (a to g present; k to m); T6 (h, j, n, o).

a to g stay unchanged. i (one English voice gives no choice) goes: the list
always has three.

| Case | Kind | Given | Expected |
|---|---|---|---|
| h (changed) | normal | e2e: open; at 1 select `am_michael`; `stepTo(5)`; reload, open | Options `Emma (UK)`, `Heart (US)`, `Michael (US)` with the three ids, `bf_emma` selected; no call on selecting; C with voice `am_michael`; after the reload `am_michael` selected and A spoken with it |
| j (changed) | normal | e2e: focus Exit; Tab, Tab | `Mute`, then `Voice`, both before `Rotation`. The one-voice half goes. If WebKit's Tab skips buttons, skip it there and report |
| k | normal | `getVoices()`; add and remove a listener | The three voices in order with `localService` true, only Emma `default`; no throw |
| l | normal | speak `One.` with the third voice | Log `src M1`, `play` |
| m | edge | `fetchAhead('bf_emma')`, answer E1; `fetchAhead('am_michael')`; answer E2, M1; `fetchAhead('bf_emma')`; speak One | E2's signal aborted and no URL for it; M1, M2 fetched; `blob:2` for M1; at the third call M2 aborted and only E2 fetched again; `src blob:1` |
| n | normal | e2e: open; wait for 8 `made`; select `am_michael` | 8 more `fetched`, Michael's; none of `af_heart`; `-` |
| o | edge | e2e: stored `{"version":1,"muted":false,"voiceURI":"urn:ben"}`; open | `bf_emma` selected, A with `bf_emma`; the stored item unchanged |

### VOICE-4.1: No speech

Implemented by: T5 (a to g present; m to q); T6 (h, k, l, r).

a and c to g stay unchanged. i (no English voice) and j (voices arrive late) go.

| Case | Kind | Given | Expected |
|---|---|---|---|
| b (changed) | edge | `createBrowserVoice(session, [A])` in `node`; named "where there is no audio" | As before: no voices, `voiceURI` null, no throw |
| h (changed) | failure | e2e: "no audio"; `stepTo(7)` | No `Mute`, no `Voice`; captions A at 1 and C at 7; `playing`; no page error |
| k (changed) | failure | e2e: `playThrows`; `stepTo(7)` | Captions as in h; `Mute` shown; log without `c` is `s(A)`, `s(C)`; no page error |
| l (changed) | failure | e2e: `refuseFirst`; `stepTo(5)` | `s(C)` made; no page error, no error text or alert |
| m | failure | speak `Gone.`; speak with a voice `nobody`; speak with voice null | No log, no throw, no `onend` |
| n | failure | speak One; `refuse('NotAllowedError')`; wait; speak Two. Again with `NotSupportedError` | After the refusal one `pause`, no `onend`; then `src E2`, `play` |
| o | failure | speak One; `fail()`; `finish()`; wait | One `pause` only; handlers null; no `onend` |
| p | failure | `play()` throws; speak One | No throw; `src E1`, `play`, `pause`; no `onend` |
| q | failure | `fetchAhead('bf_emma')`; answer E1 not `ok`; reject E2; speak One | No URL made, no unhandled rejection; `src E1` |
| r | failure | e2e: `page.route('**/voice/*/*.mp3')` aborts; open; `__audio.fail()`; `stepTo(5)` | `s(C)` with `blob` false; caption C; no page error |

### VOICE-5.1: The shipped lessons

Implemented by: T4 (changes a, b, d to h), T5 (i to k), in `fit.test.ts`.

c (the estimate of a word) goes. `secondsOf` is a made-up map in all cases but a.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a (changed) | normal | Each of `SHIPPED_LESSONS`, `longestRecording` of `recordings.json` | `[]` |
| b (changed) | failure | The present fixture; lengths: old first text 3.1, C 2.7, D 1.9, `Hold here and breathe softly.` 2.3, `Now move along with the figure.` 2.7, G 1.9, H 1.9, I 1.1 | The same three rows as now |
| d (changed) | edge | `explain`, `Stand still.` (1.1) at 0, `duration` 1.1; then 1.09 | `[]`; one entry, `needed` 1.1, `available` 1.09 |
| e (changed) | edge | `demonstrate` 0 to 2, `Raise and lower the arms.` (2.3) at 0, speed 0.5; then 1 | `[]`; one entry, `available` 2 |
| f (changed) | edge | As now; C 2.7, `Stand still.` 1.1; next spoken cue at 3, then 2 | `[]`; one entry, `cue` 0, `available` 2 |
| g (changed) | edge | A silent cue in 1 s; `secondsOf` always `undefined` | `[]` |
| h (changed) | edge | `practise`, `repeat` 2, movement 12 s, `Stand still.` (1.1) at 11 | One entry, `available` 1 |
| i | failure | `explain`, `duration` 10, `Not recorded.` at 0; `secondsOf` gives `undefined` | `[{segment:0, cue:0, text:'Not recorded.', needed:Infinity, available:10}]` |
| j | normal | `longestRecording` of the made-up list of the unit tests: `One.`, `Two.`, `Gone.`, `constructor` | 1.2, 2, `undefined`, `undefined` |
| k | failure | A clip with lengths for Emma and Heart only | `undefined` |

### VOICE-5.2: Every spoken cue is recorded

Implemented by: T5, in `recordings.test.ts`. It reads the real
`recordings.json`, `SHIPPED_LESSONS` and `app/public/voice/` (by a path from
the test file). It takes the spoken texts from the cues itself, not with
`spokenTexts`, and asserts there is at least one.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `voices` | Exactly the three entries above, in order |
| b | normal | Each spoken text | A list of problems that is `[]`: `<text>: not in the list`; a `file` that is not slug and hash; `seconds` without exactly the three ids, each above 0 |
| c | failure | Each text and voice | The file exists, has more than 0 bytes, starts with `ID3` or an MPEG frame sync (`0xFF`, then `byte & 0xE0 === 0xE0`), and `abs(bytes / 6000 - seconds) <= 0.1` |
| d | edge | The keys of `clips`; all files under `public/voice/`, recursively | The keys are the spoken texts and no more; the files are exactly the 3 per text (today 24) |

## Present cases of the other voice scenarios

| Cases | What happens |
|---|---|
| Unit VOICE-1.2 a to d, 2.1 a to h, 2.2 a to i, 3.1 a to h (`voice.test.ts`); 3.1 i to l (`settings.test.ts`) | Stay unchanged (T4, T5) |
| e2e 2.1 i, 2.2 j, k, l, n, 3.1 m, n, o | Stay, with the fake `Audio`; same expected logs |
| e2e 2.2 m | Changes (no `setVoices`): wait for 8 `made`, to 7, take, click Home, `step` 4. Log `c`; `revoked` is `made` |
| e2e 2.2 o | Goes: it is VOICE-2.3 a |

`Verified by` for the spec (T2): VOICE-2.3 `voice.spec.ts`; VOICE-5.2
`recordings.test.ts`; VOICE-1.1, 3.2 and 4.1 also `recorded.test.ts`.
