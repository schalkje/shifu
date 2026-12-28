# Design: Lesson 1, Wuji to Qi Shi

Part of the [change folders](../README.md).

- **Issue:** #22, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #22, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** [`test-design.md`](test-design.md).
- **Spec deltas:** [figure-animation](specs/figure-animation/delta.md),
  [lessons](specs/lessons/delta.md), [app-shell](specs/app-shell/delta.md) and
  [progress](specs/progress/delta.md).

## Approach

The movement gets its real opening, feet together and a step to the left, with
the foot keys of [ADR 0013](../../adr/0013-steps-as-foot-keys.md). A new lesson
in the format of [ADR 0011](../../adr/0011-lessons-as-data.md) teaches it, and
Home opens that lesson. No engine, session, voice or format code changes, and no
new ADR is needed.

The first version of the lesson explained each part while the figure stood
still. The owner tried it on a phone on 2026-12-28 and found it not usable
([findings](https://github.com/schalkje/shifu/pull/56#issuecomment-8151556151)).
Decision 5 and the script below are the second version. It uses the recorded
voice of [change 58](../58-recorded-voice/design.md) and the progress bar and
turns of [change 59](../59-lesson-screen/design.md).

Today's movement and sample lesson stay as test fixtures: many engine tests and
the recorded poses of FIGURE-18.7 are fixed on their values.

A prototype of the movement below, run on 2026-12-28 at 1 ms samples, stayed
within every joint limit, moved no joint more than 0.4 mm per ms, slid the right
foot 0 mm, went no lower than the ground, and bent the knees at least 9 degrees.
A step back between two rounds takes 2.2 s.

## Decisions

1. **The movement lasts 16 s**, in five phases. `WUJI_QISHI_PHASES` is
   `{ start: 0, step: 2, stepped: 6, peak: 10, lowered: 14, end: 16 }`:
   - 0 to 2 s: Wuji. Feet together, arms hanging, knees soft.
   - 2 to 6 s: the pelvis moves over the right foot (until 3.5 s), the left
     foot steps out (3.5 to 5 s), the pelvis moves to the middle (until 6 s).
   - 6 to 10 s: the arms rise to shoulder height, palms down.
   - 10 to 14 s: the arms lower to the front of the abdomen, the knees bend.
   - 14 to 16 s: still.
2. **Where the feet stand.** The final stance is centred on the camera's
   target: the right ankle stays at x = -0.20 m, the left one goes from -0.10 to
   +0.20 m. That is 0.40 m apart, the width of the shoulder bar. Heading 0 and
   z = 0 throughout. The step lifts the foot 0.05 m.
3. **Root keys**, x and y in metres: 0 s (-0.15, -0.02), 2 s the same, 3.5 s
   (-0.20, -0.035), 5 s (-0.18, -0.035), 6 s (0, -0.02), 10 s the same, 14 s
   (0, -0.07), 16 s the same. Arms: `HANGING` until 6 s, `RAISED` at 10 s as
   today, and a new `LOWERED` whose palms face the ground (the palm direction's
   y at most -0.9) with the hands 0.90 to 1.05 m high. Build may tune the arm
   angles within the test design's bounds.
4. **Fixtures.** Today's movement moves to `movements/test-planted.ts` as
   `TEST_PLANTED`, unchanged but for its names, and its tests with it.
   `sample-lesson.ts` keeps the sample lesson, on `TEST_PLANTED`. The engine
   tests that use today's movement import the fixture instead. The recorded
   poses are not written again.
5. **Lesson 1** is `lessons/lesson-1.ts`, `LESSON_1`, id `lesson-1`, title
   `Commencing form`: five rounds, each a `demonstrate` segment from 2 to 14 s of
   the movement, once. That leaves out the movement's still start and end. Rounds
   1 to 3 play at speed 0.5 and take 24 s, rounds 4 and 5 at speed 1 and take
   12 s. With the four steps back of 2.2 s the lesson takes 104.8 s. Measured on
   2026-12-28, in every 0.2 s of it some joint moves at least 0.39 mm, so the
   figure is never still.
6. **References** are in `app/src/lessons/lesson-1.md`, beside the lesson: one
   row for each phase of the movement and each cue, with the reference it
   follows, or "none" and why.
7. **Addresses.** `#/lesson/1` plays lesson 1. The movement player moves to
   `#/movement/1` and is called the Movement screen; `LessonScreen.tsx` becomes
   `MovementScreen.tsx`. `PathLesson` gets `movement: string | null`, the
   player's address. Home shows a "Study the movement" link at a completed
   lesson that has one.
8. **`SessionScreen` takes the lesson** and its number as props, and records the
   completion under that number.
9. **`#/session` exists only in development.** The end-to-end tests of the
   session and the voice play the 49 s sample lesson on a stepped clock, and run
   against the development server. `App.tsx` has the route behind
   `import.meta.env.DEV`, so the build leaves the route, the sample lesson and
   `TEST_PLANTED` out, and the address leads to Home there.

10. **Each round turns the figure once**, from 5 to 12 s of the movement, while
    the arms move: 45 degrees in round 1, 35 in rounds 2 and 3, 20 in rounds 4
    and 5.
11. **`shipped.ts` lists lesson 1 and the sample lesson.** It is the list of
    lessons whose cues are recorded, and the end-to-end tests play the sample
    lesson's clips. So a build holds those clips too, about 220 kB that no page
    asks for.

## The script

Every round has a cue at 2 s (the step), 6 s (the arms start to rise) and 10 s
(the arms start to lower), in movement time. All are spoken. The second is
marked breathe in and the third breathe out, in round 1 too, where the words are
the health note.

References: **W** Tai Chi Wuji, **E** Eastcare, **G** Garofalo, **C** CUHK,
**H** Harvard Health; the links are in the issue. "None" is Shifu's own wording,
which describes the figure or the session.

| Round | At | Text | Follows |
|---|---|---|---|
| 1 | 2 | Welcome. This is how the form begins. Watch it once. | None |
| | 6 | Keep your knees soft, and stop if anything hurts. | E (knees bent slightly); stopping is Shifu's own caution |
| | 10 | If you have a health condition, ask your care team first. | H |
| 2 | 2 | Now move with the figure. Shift your weight to the right, and step out with the left foot. | W, E, G |
| | 6 | Breathe in, and let your arms float up to shoulder height. | G, C (breath); W, E, G |
| | 10 | Breathe out, let your arms sink, and softly bend your knees. | G, C (breath); W, E, G |
| 3 | 2 | Again. Weight on the right leg, and the left foot steps to shoulder width. | W, G |
| | 6 | Breathe in as your arms rise, with your shoulders relaxed. | G, C (breath); E, C |
| | 10 | Breathe out as your palms press down, with your back upright. | G, C (breath); W, G; E, C |
| 4 | 2 | A little faster. Step left. | W, E, G |
| | 6 | Breathe in, arms float up. | G, C (breath); E |
| | 10 | Breathe out, and sink down. | G, C (breath); W, E, G |
| 5 | 2 | Once more. | None |
| | 6 | Breathe in. | G, C |
| | 10 | Breathe out. Well done. | G, C |

## Where it lands

- `docs/specs/figure-animation/spec.md`, `docs/specs/lessons/spec.md`,
  `docs/specs/app-shell/spec.md`, `docs/specs/progress/spec.md`: the deltas, and
  "Lesson screen" becomes "Movement screen" wherever the player is meant.
- `docs/architecture/README.md`: the routes, the movements and lessons layers.
- `app/README.md`: the lesson, the Movement screen, the development-only sample
  session, the layout.
- `app/src/lessons/lesson-1.md` (new): the references. `README.md` lists it in
  its documentation map.
- `docs/changes/README.md`: this folder in the index.
- Code: `app/src/movements/`, `app/src/lessons/`, `app/src/ui/`, and the tests.

## Risks

- **The teaching is wrong.** The references are web pages, none of them an
  official text. The owner checks each cue before the merge (AC11), and
  `lesson-1.md` makes that a list to go through.
- **A recording is mispronounced.** No test hears it; the owner's phone check
  covers it.
- **A cue in the health note is missed** as the figure moves while it is spoken.
  The caption shows it too, and it comes back each time the lesson is played.
- **Tests that lose their subject.** Moving today's movement to a fixture could
  leave the shipped one less tested. The test design lists the same guarantees
  for the new movement.
- **The sample session in the build.** The Evidence stage checks that the built
  files hold none of its code. Its cue texts are there, in the list of the
  recordings (decision 11).
