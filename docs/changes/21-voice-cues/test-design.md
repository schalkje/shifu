# Test design: Voice cues

Part of the [change folder for #21](design.md).

The cases the tests of this change must cover, and what T3 to T6 must agree on:
exported names, when the synthesiser is called, the fakes and the accessible
names. T4 writes the unit tests (Vitest, `node`), T6 the e2e tests
(Playwright).

Three cues of the sample lesson did not fit their time. Their texts were
shortened in this change, and their times kept, so case VOICE-5.1 a holds. The
old texts live on in case VOICE-5.1 b.

## Shared fixtures and conventions

### Exported names (T3)

`app/src/voice/types.ts`:

```ts
export interface VoiceInfo {
  readonly voiceURI: string;
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
  readonly default: boolean;
}
export interface VoiceUtterance {
  readonly text: string;
  voice: VoiceInfo | null;
  lang: string;
  rate: number;
  onend: ((event: never) => void) | null; // `never`: a real utterance stays assignable
}
export interface VoiceSynthesiser {
  getVoices(): readonly VoiceInfo[];
  speak(utterance: VoiceUtterance): void;
  cancel(): void;
  addEventListener(type: 'voiceschanged', listener: () => void): void;
  removeEventListener(type: 'voiceschanged', listener: () => void): void;
}
export interface VoiceSession {
  subscribe(listener: () => void): () => void;
  getSnapshot(): Pick<SessionSnapshot, 'state' | 'segment' | 'segmentTime' | 'cue'>;
}
export interface VoiceSettings {
  readonly muted: boolean;
  readonly voiceURI: string | null;
}
export interface SettingsStore {
  load(): VoiceSettings;
  save(settings: VoiceSettings): void;
}
export type VoiceStorage = Pick<Storage, 'getItem' | 'setItem'>;
export interface VoiceChoice {
  readonly voiceURI: string;
  readonly name: string;
}
export interface VoiceSnapshot {
  readonly muted: boolean;
  /** The English voices, sorted; empty without speech. */
  readonly voices: readonly VoiceChoice[];
  /** The voice in use; `null` only when `voices` is empty. */
  readonly voiceURI: string | null;
}
export interface Voice {
  subscribe(listener: () => void): () => void;
  getSnapshot(): VoiceSnapshot;
  setMuted(muted: boolean): void;
  chooseVoice(voiceURI: string): void;
  dispose(): void;
}
export interface VoiceOptions {
  readonly session: VoiceSession;
  readonly synthesiser: VoiceSynthesiser | null;
  /** Called only when there is a synthesiser. */
  readonly createUtterance: (text: string) => VoiceUtterance;
  readonly settings: SettingsStore;
}
```

`voice.ts`:

```ts
export function createVoice(options: VoiceOptions): Voice;
export function createBrowserVoice(session: VoiceSession): Voice; // what the page calls
```

`settings.ts`:

```ts
export const SETTINGS_KEY = 'shifu.voice';
export const DEFAULT_SETTINGS: VoiceSettings; // { muted: false, voiceURI: null }
export function createSettingsStore(getStorage?: () => VoiceStorage | null): SettingsStore;
```

`fit.ts`:

```ts
export interface CueThatDoesNotFit {
  readonly segment: number; // index in lesson.segments
  readonly cue: number; // index in the segment's cues
  readonly text: string;
  readonly needed: number; // seconds
  readonly available: number; // seconds
}
export function estimateSpeechSeconds(text: string): number;
export function cuesThatDoNotFit<J extends string>(lesson: Lesson<J>): readonly CueThatDoesNotFit[];
```

- No browser global is touched at import.
- `createBrowserVoice` passes `globalThis.speechSynthesis`, or `null` when it
  or `SpeechSynthesisUtterance` is missing or `undefined`, and
  `createSettingsStore()`. The default `getStorage` reads
  `globalThis.localStorage`, inside the store's `try`.
- `subscribe` and `getSnapshot` work unbound (no `this`). The snapshot is
  frozen, and the same object until `muted`, `voiceURI` or the voices (URIs and
  names, in order) change; listeners are called once for each such change.

### The voices

- English: `lang` matches `/^en([-_]|$)/i`.
- Order: `localService` first, then `name.localeCompare(other, 'en')`, then
  `voiceURI`. A repeated `voiceURI` is listed once.
- In use: the stored `voiceURI` if listed; else the first listed with
  `default`; else the first.
- `chooseVoice` of a listed URI stores it; any other URI does nothing. A stored
  voice that is gone stays stored.
- An utterance has `text` = the cue's text, `voice` = the object `getVoices`
  returned (a real utterance takes no copy), `lang` = that voice's `lang`,
  `rate` 1.

### When `speak` and `cancel` are called (T3)

The voice syncs at creation, on each session notification, on `setMuted` and on
`voiceschanged` (after reading the list again). With the session snapshot `s`
and what the voice saw at its last sync (`before`; at creation: not able, no
cue, `s`'s segment and segment time):

```text
able  = s.state is 'playing', not muted, at least one English voice
moved = s.segment differs, or s.segmentTime < before.segmentTime - 1e-6,
        or s.cue is null and before had a cue
due   = able and s.cue.speak and s.cue.activation is not `finished`
        and (before was not able, or the activation differs from before's)
stop  = before was able and (not able, or moved)

if due or stop: drop `current`, then cancel()      // once
if due:         make the utterance, keep it as `current`, speak()
```

- **Finished** means: the `end` event of `current` arrived. Then `finished` is
  that utterance's activation and `current` is dropped. An `end` of any other
  utterance does nothing. `current` is dropped **before** `cancel()`, since a
  browser may fire `end` inside it. So a cut-off cue is never finished.
- **Errors.** `error` events of every kind are ignored (no `onerror` is
  needed): the cue is not finished and is not retried while nothing changes.
  The next cue, or a pause and resume, or mute and unmute, tries again.
- **Throws** from `getVoices` (treated as no voices), `createUtterance`,
  `speak` or `cancel` are caught. A throwing `cancel` does not stop the `speak`.
- **Unmute** during a cue speaks it from its start unless it had finished, also
  when it started while muted: it is the caption on screen, the same rule as
  resume, and the press lets a browser that refused speech allow it. The next
  cue still cuts it off.
- **Voices arriving late** speak the current cue by the same rule.
- **Choosing a voice** calls neither; the next utterance uses it.
- Only the cue on screen is ever spoken: a cue cut off by a pause under a later
  silent cue is not said again.
- **`dispose`** unsubscribes from the session and `voiceschanged`, drops
  `current` and calls `cancel()` once. Afterwards nothing calls the
  synthesiser or the listeners, and a second `dispose`, `setMuted` and
  `chooseVoice` do nothing.
- **Without a synthesiser** there are no voices and no calls.

### Settings

- Stored as JSON `{"version":1,"muted":<boolean>,"voiceURI":<string|null>}`
  under `shifu.voice`. Extra fields are ignored.
- Anything else is unreadable and gives `DEFAULT_SETTINGS`; the next `save`
  writes over it. A numeric `version` above 1 is newer: defaults, and `save`
  leaves the item as it is.
- No storage, or a throw from `getStorage`, `getItem` or `setItem`: defaults,
  no error; the change still holds while the screen is open.
- The voice loads once at creation and saves only when `setMuted` or
  `chooseVoice` changes what is stored.

### Lesson times and notation

Texts are literals, as in `lesson.spec.ts`: A "Raise and lower the arms.", B "Watch the figure first." (silent), C "Breathe in as the arms rise.",
D "Keep the shoulders relaxed.", E "Breathe softly.", F "Follow the figure.", G "Breathe in, arms up.", H "Breathe out, arms down.",
I "Stand still.".

Session seconds: A 0, B 1.5, C 5, D 10, C 14, D 19, E 21.5, F 24, G 26, H 30,
I 34, F 37, G 39, H 43, I 47. A new segment starts at 3, 21 and 23; completed
at 49. In the blends 12 to 13 and 36 to 37 the cue stays on screen.

In the tables `c` is a `cancel()` and `s(X)` a `speak` of text X; a log lists
the calls since the step before it, and `-` is none. "At t" means advanced to
t seconds.

### Unit tests (T4)

- Files start with `// @vitest-environment node`; each test name starts with
  its scenario ID.
- A real `createSession(SAMPLE_LESSON, STICK_PLUS_SKELETON)`, advanced in
  steps of `advance(250)`. The hand-driven `VoiceSession` is only for 2.2 h.
- The fake synthesiser, written in `voice.test.ts`: one log of `'cancel'` and
  `'speak <text>'`; the utterances it was given; `setVoices(list)`, which fires
  `voiceschanged`; a count of listeners; switches that make a method throw.
  `cancel` fires no event: a test fires `onend` or `onerror` itself. A fake
  utterance starts with `voice` null, `lang` `''`, `rate` 0.
- Settings: the real `createSettingsStore` over a `Map`-backed storage.
- Voices, given to the fake in the order AARON, DAAN, BEN, ANNA. Sorted English:
  Anna, Ben, Aaron. The default is Ben.

| Name | `voiceURI` | `name` | `lang` | `localService` | `default` |
|---|---|---|---|---|---|
| ANNA | `urn:anna` | Anna | `en-GB` | true | false |
| BEN | `urn:ben` | Ben | `en-US` | true | true |
| AARON | `urn:aaron` | Aaron | `en_AU` | false | false |
| DAAN | `urn:daan` | Daan | `nl-NL` | true | false |

"Ready" below: a voice created on a new session with these voices, then
`play()`; its log is `c s(A)`.

### The page (T5)

- On `#/session`, in `.controls`, after Exit and before the camera controls:
  `<button type="button" aria-pressed="true|false">Mute</button>` (the name
  never changes), then, with two voices or more, a `select` labelled `Voice`
  (combobox "Voice"). Options: value `voiceURI`, text `name`, in the snapshot's
  order; selected: the voice in use.
- With no voices, neither is rendered. No new `role="status"`: the caption
  stays the only one.
- One voice per open screen, disposed when the screen is left (safe under
  StrictMode's double effects). It may be created before or after
  `session.play()`: the sync at creation covers both.

### e2e (T6)

- `voice.spec.ts` holds its own fake and its own `openSession`, `step` and
  `stepTo` (as in `lesson.spec.ts`: `installClock`, `goto('/#/session')`, one
  step of 250 ms). It imports no other spec file.
- The fake is installed with `page.addInitScript` before `goto`, with the
  voices as its argument (default: the four above). It defines
  `window.speechSynthesis` and `window.SpeechSynthesisUtterance` with
  `Object.defineProperty` (`configurable`), as the unit fake behaves, and
  `window.__speech` with `calls`, `setVoices`, `end()` (the last utterance's
  `onend`) and `fail(error)` (its `onerror`, if any). An option makes `speak`
  throw.
- A call is `{ type, at, text?, voiceURI?, lang?, rate? }`; `at` is the
  `.lesson` element's `data-time` at that moment, or `null`. React has not yet
  rendered the frame that makes the call, so a cue that starts at t has `at` in
  `[t - 0.25, t]`.
- "No speech": an init script defines both globals as `undefined`.
- No case relies on the browser's own voices: every test of `voice.spec.ts`
  installs the fake or "no speech".
- `lesson.spec.ts` changes in one way: a `test.beforeEach` in `lesson page`
  installs "no speech", so that the machine's voices change neither its layout
  nor its sound. No expected result, button list or heading changes.
- No case counts the camera controls or the buttons of the page (#18, #23).

### Trial break

T4 removes the `finished` condition of `due` in `voice.ts`. Case VOICE-2.1 b
must fail, with `c s(C)` where `-` is expected. T4 reverts it and reports the
failure.

## Cases

### VOICE-1.1: Each cue once

Implemented by: T4 (a to d), in `voice.test.ts`; T6 (e), in `voice.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Create on a new session; then `play()` | `-`; then `c s(A)`. The utterance: BEN's object, `en-US`, rate 1 |
| b | normal | Ready, run to 49, no `end` fired | By time: 0 `c s(A)`; 3 `c`; 5 `c s(C)`; 10 `c s(D)`; 14 `c s(C)`; 19 `c s(D)`; 21 `c`; 21.5 `c s(E)`; 23 `c`; 24 `c s(F)`; 26 `c s(G)`; 30 `c s(H)`; 34 `c s(I)`; 37 `c s(F)`; 39 `c s(G)`; 43 `c s(H)`; 47 `c s(I)`; 49 `c`. So 14 `speak`, no B |
| c | edge | `play()` first, then create | `c s(A)` |
| d | edge | Ready, at 49; `play()` again | `c s(A)` |
| e | normal | e2e: open, `stepTo(49)` | The 14 texts of b in order, none is B; a `cancel` right before each; each `at` in `[t - 0.25, t]` (A: `0.00`); each `urn:ben`, `en-US`, rate 1 |

### VOICE-1.2: Speech never falls behind

Implemented by: T4, in `voice.test.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Ready, at 5, no `end`; at 10 | `c s(D)`: C is cancelled before D |
| b | edge | Ready; at 1.5 and 2.75, A not ended | `-`: the silent B cuts nothing off |
| c | normal | Two sessions, one with a voice that never gets `end`; both advanced alike to 49, comparing at every step | Equal snapshots |
| d | failure | As c, with `speak` and `cancel` throwing | Equal snapshots; no `advance` throws |

### VOICE-2.1: Pause and resume

Implemented by: T4 (a to h), in `voice.test.ts`; T6 (i), in `voice.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Ready, at 7 (C not ended): `pause()`, `play()`; then both again | `c`, `c s(C)`; `c`, `c s(C)` |
| b | normal | Ready, at 7, `end`: `pause()`, `play()` | `c`; `-` |
| c | edge | At 7: `pause()`, then the old utterance's `onend`, `play()` | `c`, `-`, `c s(C)` |
| d | edge | The fake's `cancel` calls the last utterance's `onend` itself; at 7: `pause()`, `play()` | `c s(C)` on resume |
| e | edge | At 10 (D spoken), then C's late `onend`, `pause()`, `play()` | `c s(D)` on resume |
| f | edge | At 2 (B on screen, A not ended): `pause()`, `play()` | `c`; `-` |
| g | edge | At 12.5 (blend, D shown): `pause()`, `play()`; in another run `end` before the pause | `c`, `c s(D)`; `c`, `-` |
| h | failure | At 7: `fail` with `canceled`, `interrupted`, `not-allowed`, `synthesis-failed`, each in its own run; at 9.75; then `pause()`, `play()` | No throw; `-` up to 9.75; then `c`, `c s(C)` |
| i | normal | e2e: at 7 click Pause, `step` 4, click Play; then `end()`, Pause, Play | `c`, `-`, `c s(C)`; then `c`, `-` |

### VOICE-2.2: Moving on and leaving

Implemented by: T4 (a to i), in `voice.test.ts`; T6 (j to o), in
`voice.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Ready, at 7: `next()`; at 8.5 | `c`; `c s(E)` |
| b | normal | Ready, at 7: `back()`; at 9 | `c`; `c s(C)` |
| c | normal | Ready, at 7: `pause()`, `next()`, `play()`; at 8.5 | `c`, `-`, `-`; `c s(E)` |
| d | normal | The same with `back()`; at 9 | `c`, `-`, `-`; `c s(C)` |
| e | normal | Ready, at 7: `exit()`, then `play()` | `c`; `c s(A)` |
| f | edge | At 7: `pause()`, `exit()` | `c`, `-` |
| g | edge | Ready, at 7: `next()` three times | `c` each time; no `speak`; state `completed` |
| h | edge | Hand-driven session: playing, segment 0, `segmentTime` 5, spoken cue, activation 1; then `segmentTime` 0, silent cue, activation 2 | `c s(…)`; then `c` |
| i | normal | Ready, at 7: `dispose()`; then `end`, `setVoices([ANNA])`, `setMuted(true)`, advance to 15, `dispose()` | `c`, then `-`; no `voiceschanged` listener left |
| j | normal | e2e: at 7 click Next; `step` 8 | `c`; `c s(E)` |
| k | normal | e2e: at 7 click Back; `step` 8 | `c`; `c s(C)` |
| l | normal | e2e: at 7 click Exit; `step` 4; click Play, `step` 2 | `c`; `-`; `c s(A)` |
| m | normal | e2e: at 7 click the link `Home` and wait for the Home screen; then `setVoices` with ANNA, `step` 4 | `c`; `-` |
| n | normal | e2e: `stepTo(49)` | The last call is `c`, its `at` in `[48.75, 49]` |
| o | edge | e2e: at 7 dispatch `pagehide` on `window`; `step` 4; click Play | `c`, and `data-state` `paused`; `-`; `c s(C)` |

### VOICE-3.1: Mute

Implemented by: T4 (a to h in `voice.test.ts`, i to l in `settings.test.ts`);
T6 (m to o), in `voice.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Ready, at 6: `setMuted(true)`; at 20 | `c`; `-`. Snapshot `muted` true, stored `{version:1, muted:true, voiceURI:null}`, one notification; the session's cue is D |
| b | normal | At 6 mute; at 7 unmute. In another run, unmute at 11 | `c s(C)`; `c s(D)` |
| c | edge | At 6 `end`, mute, unmute | `c`, `-` |
| d | edge | Mute at 1, unmute at 2 (silent B). In another run, mute and unmute at 3.5 (no cue) | `c`, `-` in each |
| e | edge | At 7: `pause()`, mute, unmute, `play()`; in another run `play()` while muted, then unmute | `c`, `-`, `-`, `c s(C)`; `c`, `-`, `-`, `c s(C)` |
| f | edge | Stored `muted: true`; create, `play()`, run to 49 | No call at all; snapshot `muted` true |
| g | edge | `setMuted(false)` when not muted | No call, no save, no notification, same snapshot object |
| h | edge | Stored choice `urn:gone`; `setMuted(true)` | Stored `voiceURI` still `urn:gone` |
| i | normal | `load` on an empty storage; `save({muted:true, voiceURI:'urn:ben'})`, `load` from a new store | The defaults; the item parses to `{version:1, muted:true, voiceURI:'urn:ben'}`; the values back |
| j | failure | The item `x`, `null`, `[]`, `{}`; `{"version":1,"muted":"yes","voiceURI":null}`; `{"version":1,"muted":true}`; `{"version":1,"muted":true,"voiceURI":5}`; `{"version":0,"muted":true,"voiceURI":null}` | The defaults each; a `save` then writes version 1 |
| k | edge | The item `{"version":2,"muted":true,"voiceURI":"urn:x"}` | `load` gives the defaults; after `save` the item is the same string |
| l | failure | `getStorage` returns `null`; it throws; `getItem` throws; `setItem` throws | `load` gives the defaults, `save` does not throw |
| m | normal | e2e: at 1 click Mute, `stepTo(15)` | `aria-pressed` `true`; `c`, then `-`; the captions are C at 7 and C at 15 |
| n | normal | e2e: then `reload`, open as before, `stepTo(5)`; click Mute | Pressed after the reload and no call at all; then `false` and `c s(C)` |
| o | edge | e2e: at 1 click Mute twice | `c`, then `c s(A)`; stored `muted` false |

### VOICE-3.2: Choosing a voice

Implemented by: T4, in `voice.test.ts` (a to g); T6 (h to j), in
`voice.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The four voices | `voices` Anna, Ben, Aaron (URI and name); `voiceURI` `urn:ben` |
| b | normal | Ready, at 6: `chooseVoice('urn:aaron')`; at 10; then `pause()`, `play()` | `-`; D with AARON and `en_AU`; D again with AARON. Stored `urn:aaron` |
| c | normal | A new voice on the same storage | `voiceURI` `urn:aaron`, and A is spoken with it |
| d | edge | Stored `urn:aaron`; voices without AARON; then with it again | In use `urn:ben`, stored `urn:aaron`; then `urn:aaron` |
| e | edge | No voice has `default`; voices `en`, `EN-gb`, `eng`, `fr-FR`, `''`, `de-en` | Only `en` and `EN-gb` listed; in use the first of the order |
| f | failure | `chooseVoice('urn:daan')`, `chooseVoice('nope')` | Nothing stored, no notification, same snapshot |
| g | edge | `voiceschanged` with the same list, during C | `-`, same snapshot object, no notification |
| h | normal | e2e: open; at 1 select `urn:aaron`; `stepTo(5)`; reload, open | Options Anna, Ben, Aaron, `urn:ben` selected; no call on selecting; C with `urn:aaron`, `en_AU`; after the reload `urn:aaron` selected and A spoken with it |
| i | edge | e2e: voices BEN and DAAN | `Mute`, no combobox `Voice`; A spoken with `urn:ben` |
| j | normal | e2e: focus Exit; Tab, Tab. Again with BEN only: Tab | `Mute`, then `Voice`; with BEN only, `Mute`. `Mute` and `Voice` come before the slider `Rotation` in the document |

### VOICE-4.1: No speech

Implemented by: T4 (a to g), in `voice.test.ts`; T6 (h to l), in
`voice.spec.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | failure | `synthesiser: null`; `play()`, run to 49, `setMuted`, `chooseVoice`, `dispose` | No throw; `createUtterance` never called; `voices` `[]`, `voiceURI` `null` |
| b | edge | `createBrowserVoice` in `node` | The same snapshot, no throw |
| c | failure | Only DAAN; run to 49, then `dispose` | No `speak`; no `cancel` before `dispose`; `voices` `[]` |
| d | edge | No voices at creation; `play()`; at 1 `setVoices` (the four) | `-`; then `c s(A)`, one notification |
| e | edge | The same at 2 (silent B); in another run while paused at 1, then `play()` | `-`; `-`, then `c s(A)` |
| f | edge | Ready, at 7: `setVoices([])`; `setVoices` (the four) | `c`; `c s(C)` |
| g | failure | `speak` throws, `cancel` throws, `createUtterance` throws, `getVoices` throws, each in its own run, through to 10 | No throw. `speak` throwing: `s(C)` and `s(D)` are still tried. `cancel` throwing: every `speak` still made. The other two: no `speak` |
| h | failure | e2e: "no speech"; `stepTo(7)` | No `Mute`, no `Voice`; captions A at 1 and C at 7; `data-state` `playing`; no page error |
| i | failure | e2e: voices DAAN only; `stepTo(7)` | The same, and no `speak` call |
| j | edge | e2e: no voices; at 1 `setVoices` (the four) | No controls before; then `Mute` and `Voice`, and `c s(A)` |
| k | failure | e2e: `speak` throws; `stepTo(7)` | Captions as in h; `Mute` shown; no page error |
| l | failure | e2e: `fail('not-allowed')` right after opening; `stepTo(5)` | `s(C)` made; no page error, no error text on the page |

### VOICE-5.1: The shipped lessons

Implemented by: T4, in `fit.test.ts`.

- **Estimate:** `(3 + 4 * words) / 10` seconds, that is 0.3 s and 0.4 s a word.
  A word is a whitespace-separated token with a letter or a digit
  (`/[\p{L}\p{N}]/u`).
- **Time available:** from the cue's `at` to the next cue with `speak` true in
  the segment, else to the segment's end (`duration` in `explain` and `hold`,
  `to` in `demonstrate`, the movement's duration in `practise`); divided by the
  speed in `demonstrate`. Blends do not count.
- A cue does not fit when `needed > available + 1e-9`. One entry per cue, not
  per repetition, by segment and cue index.

The sample lesson, with the texts before this change where they did not fit:

| Segment, cue | Text | Words | Needed | Available | Fits |
|---|---|---|---|---|---|
| 0, 0 | A | 5 | 2.3 | 3 | yes |
| before | `We will raise and lower the arms.` | 7 | 3.1 | 3 | **no** |
| 1, 0 | C | 6 | 2.7 | 5 | yes |
| 1, 1 | D | 4 | 1.9 | 2 | yes |
| 2, 0 | E | 2 | 1.1 | 1.5 | yes |
| before | `Hold here and breathe softly.` | 5 | 2.3 | 1.5 | **no** |
| 3, 0 | F | 3 | 1.5 | 2 | yes |
| before | `Now move along with the figure.` | 6 | 2.7 | 2 | **no** |
| 3, 1 | G | 4 | 1.9 | 4 | yes |
| 3, 2 | H | 4 | 1.9 | 4 | yes |
| 3, 3 | I | 2 | 1.1 | 2 | yes |

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | Each lesson the app ships: `SAMPLE_LESSON` | `[]` |
| b | failure | A fixture with the lesson's times, a movement of 12 s, and the three texts from before this change | Exactly the three "no" rows, in order, with their numbers |
| c | normal | `estimateSpeechSeconds` of `''`, `Stand still.`, `Breathe in, arms up.`, two spaces + `two   words —`, `arms-up`, `Hold 5 seconds` | 0.3, 1.1, 1.9, 1.1, 0.7, 1.5 |
| d | edge | `explain`, `Stand still.` at 0, `duration` 1.1; then 1.09 | `[]`; one entry |
| e | edge | `demonstrate` 0 to 2, a 5-word cue at 0, speed 0.5; then speed 1 | `[]`; one entry, `available` 2 |
| f | edge | `explain`, `duration` 10: a 6-word cue at 0, a silent one at 1, a spoken `Stand still.` at 3; then that one at 2 | `[]`; one entry, `available` 2 |
| g | edge | A silent cue of 20 words in a 1 s segment | `[]` |
| h | edge | `practise`, `repeat` 2, movement 12 s, `Stand still.` at 11 | One entry, `available` 1 |
