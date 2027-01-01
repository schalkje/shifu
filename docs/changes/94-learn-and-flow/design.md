# Design: Learn and Flow

Part of the [change folders](../README.md).

- **Issue:** [#94](https://github.com/schalkje/shifu/issues/94), the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #94, with the trial, the Tests table and the risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** [lessons](specs/lessons/delta.md), [app-shell](specs/app-shell/delta.md), [progress](specs/progress/delta.md).

## Approach

A Flow is an ordinary `Lesson`, built from the lessons it covers instead of
written by hand. So the session, the voice, the progress bar, the controls and
the recorder play it as they play a lesson today. Three things are new:

1. Two pure functions on movements: `linkMovements` puts parts of movements
   after each other, and `mirrorMovement` swaps left and right.
2. A segment may name its own movement, because the taught and the mirrored
   form are two movements in one session. The session already walks the figure
   between any two poses (ADR 0013), also from one movement to the other.
3. `flowLesson` builds the segments: settle, the rounds with a breath between
   them, and the close.

Home and the routes start it. What counts as learned comes from the stored
progress, which does not change.

### Measured on 2027-01-01, on the shipped movements

| What | Result |
|---|---|
| Last pose of Commencing form (14 s) and first of Part the wild horse's mane (1 s) | The same |
| Mirrored round against the round, every 0.05 s, all 22 joints | No difference |
| Fastest joint in the trial's Flows, every 4 ms | 1.4 mm in 1 ms; the limit is 2 |
| Return after a round of lesson 1 | 2.2 s, 1 step |
| Return after a round of lesson 2 alone | 10.2 s, 6 steps |
| Return after a round of both | 10.2 s, 6 steps |

The trial was tried by the owner on 2027-01-01 and settled the times below (the
`## Build: trial` comment on #94). Measured in the trial, one pair and three pairs take
60.4 and 117.2 s for lesson 1, 108.4 and 277.2 s for lesson 2 alone, and 132.4 and
349.2 s for the main Flow with both.

## Decisions

1. **A Flow is a lesson made by a function.** The alternative, a second kind of
   session, would copy pause, Back, Next, cues and progress.
   [ADR 0015](../../adr/0015-flow-built-from-lessons.md) records decisions 1 to 4,
   because every later movement has to fit them.
2. **Each lesson says which part of its movement the form uses**, with its cues:
   `flow: { from, to, rest, cues, turns }` on `Lesson`. Lesson 1 gives 2 to 14 s, lesson 2
   1 to 25 s, so the stillness at the ends is left out. `from` and `to` are times
   of keyframes. `rest` is how long the figure stands still before the next round when a
   round ends with this form: none after lesson 1, 8 s after lesson 2 (the owner's
   answer to the trial).
3. **Linking.** The next part is shifted in time, and moved over the ground to
   where the last one ended. The pose at the join has to be the same, or
   `linkMovements` throws a `RangeError`; a channel only one part keys is 0 at the
   join. The two keyframes at the join become one, so the movement goes on without
   a stop. Around the join the angles then differ a little from the lesson's own:
   at most 8.5 degrees in the 4 s before it and 6.4 in the 3 s after it, measured.
   Every foot gets a key at the join. Without one a foot starts the next part's turn
   during the part before: in the trial the right foot rolled on its heel all through
   Commencing form.
4. **Mirroring is derived, never written by hand.** Joint names swap sides, root
   x and the y and z angles change sign, and so do the x and heading of the foot
   keys. The mirror plane goes halfway between the feet at the start, so a
   mirrored round starts on the same spot as the round as taught. After lesson 1 the foot
   that stepped out comes back, instead of the other one following it (the owner's answer
   to the trial).
5. **The segments.** `hold` 12 s, one slow breath; then each round as a `demonstrate` at
   speed 1, with a `hold` of the last form's `rest` in the start pose before every round
   but the first, left out when `rest` is 0; then a `hold` of 20 s in the start pose. The session adds the
   return by itself.
6. **A segment may have a `label`** for the progress bar: "Settle", "Round 2 of 6",
   "Close". The breath before a round has that round's label. Without labels the
   bar counts segments, as now.
7. **Each form says how the camera shows it** (asked by the owner). The camera turns
   to make the movement clear, so the turns are data of the lesson, in its `flow`:
   when, to which side and how far, as many as the form needs. There is no general
   angle in the code, and every later lesson brings its own turns, with the reason in
   its reference file (`lesson-<n>.md`). To begin with, from the angles Learn uses to
   show each movement:

   | Form | Movement time | Angle | Shows |
   |---|---|---|---|
   | Commencing form | 5 to 12 s | 45° | the arms rising and sinking, from the side |
   | Part the wild horse's mane, first step | 2 to 8 s | 35° | the left hand opening over the left step |
   | second step | 10 to 16 s | -35° | the right hand opening over the right step |
   | third step | 18 to 24 s | 35° | the left side again |

   In a mirrored round the code turns the other way, so the same side of the movement
   is seen. The user's own view still goes first, and reduced motion stops the turning
   (LESSON-11). The owner kept these turns after the trial. Learn keeps its own turns.
8. **The words name left and right** (asked by the owner). A cue that names a side
   has a second text for the mirrored round, written out beside it. Swapping the
   words by code would also change a "right" that means something else. Both texts
   are recorded in every voice. Flow reuses recorded cues where they fit; the others
   are recorded with `voice:record`.
9. **Addresses.** `#/flow` is the main Flow, `#/flow/<n>?times=<1 to 3>` the Flow
   of one lesson. Another or no `times` is 3. `#/flow` with nothing learned, and
   `#/flow/<n>` of a lesson without content, go to Home.
10. **Only Learn completes.** `SessionScreen` gets the lesson number to record, or
    `null` for a Flow.
11. **The number of times is chosen on Home**, in a list beside the lesson's Flow
    link, and is not stored.

## Where it lands

- `docs/specs/lessons/spec.md`, `docs/specs/app-shell/spec.md`,
  `docs/specs/progress/spec.md`: the deltas; `docs/specs/README.md`: the lessons
  row if its text no longer fits.
- `docs/adr/0015-flow-built-from-lessons.md` (new), and its row in
  `docs/adr/README.md`; ADR 0011 stays as it is, and the new one names it.
- `app/src/lessons/lesson-1.md` and `lesson-2.md`: what each turn in Flow shows.
- `docs/architecture/README.md`: the movements and lessons layers, and the routes.
- `app/README.md`: Learn and Flow for the user, and the source map.
- `app/src/animation/`: `link.ts` and `mirror.ts` (new), which name no movement.
- `app/src/lessons/`: `types.ts`, `validate.ts`, `session.ts`,
  `lesson-progress.ts`, `lesson-1.ts`, `lesson-2.ts`, `flow.ts` (new), `path.ts`,
  `shipped.ts`.
- `app/src/progress/progress.ts`: the lessons learned in a row from lesson 1.
- `app/src/ui/`: `App.tsx`, `HomeScreen.tsx`, `SessionScreen.tsx`, `screens.css`.
- `app/src/voice/recordings.json` and `app/public/voice/`: the new clips.

## Risks

- **The join looks wrong.** The owner found it right in the trial; the tests check joints,
  limits and feet through it.
- **Learn changes by accident.** The lessons' segments stay as they are, and a test
  compares them with their present values.
- **A later lesson does not fit.** `linkMovements` refuses it, and a test links all
  shipped lessons. A form that turns to face another way needs a rotation too;
  the ADR names that as later work.
- **The shortest Flow falls under 60 s.** One pair of lesson 1 takes 60.4 s, so a later
  change of a time there can cost the day in the streak; a test guards it (PROGRESS-1.3).
- **A side is named wrongly or without sound.** A test checks that every cue that
  names a side has a mirrored text with the sides swapped, and that both are recorded.
- **The tests get slow.** A whole Flow is sampled every 10 ms, and every 1 ms only
  around the joins and returns.
