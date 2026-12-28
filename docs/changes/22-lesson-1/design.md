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
   `Commencing form`, with the script below. Fewer words in the last rounds is a
   second practise segment. It is planned to last about 5 minutes.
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

## The script

Cue times are movement time in `demonstrate` and `practise`, and seconds since
the segment began elsewhere. Every cue is spoken unless marked silent.

References: **W** Tai Chi Wuji, **E** Eastcare, **G** Garofalo, **C** CUHK,
**H** Harvard Health; the links are in the issue. "None" is Shifu's own wording,
which describes the figure or the session.

| # | Segment | Cues: time, text (breath) | Follows |
|---|---|---|---|
| 0 | explain, 0 s, 24 s | 0 Welcome. You will learn how the form begins. | None |
| | | 4 Keep your knees soft, never locked. | E (knees bent slightly) |
| | | 8 If anything hurts, stop and rest. | None: Shifu's caution |
| | | 12 If you have a health condition, ask your care team first. | H |
| | | 18 Stand where you can see the whole figure. | None |
| 1 | explain, 0 s, 30 s | 0 Stand with your feet together. | W, E |
| | | 4 Let your arms hang at your sides. | W, E |
| | | 8 Keep your body upright and relaxed. | W, E |
| | | 12 Imagine your head is gently held from above. | W |
| | | 17 Tuck your chin in slightly. | W, C |
| | | 21 Breathe naturally, through your nose. | W, C, G |
| | | 25 This quiet standing is called Wuji. (silent) | W |
| 2 | hold, 0 s, 14 s | 0 Stand like this with the figure. | None |
| | | 5 Let your shoulders relax. | E, C |
| | | 9 Let your breath come and go. | W, C |
| 3 | explain, 2 s, 14 s | 0 Next, the left foot steps out. | W, E, G |
| | | 4 First, move your weight onto your right leg. | G |
| | | 9 Then step left, as wide as your shoulders. | W, G |
| 4 | demonstrate, 2 to 6 s, 0.5x, 2 times | 2 Weight onto the right leg. | G |
| | | 3.5 Breathe out, and step left. (out) | G |
| | | 5 Weight in the middle. | None |
| 5 | hold, 6 s, 10 s | 0 Your feet are now shoulder-width apart. | W, G |
| | | 5 Stand steady, without swaying. | W |
| 6 | explain, 6 s, 18 s | 0 Now the arms rise in front of you. | W |
| | | 4 Lift them slowly to shoulder height, palms down. | W, E, G |
| | | 9 Let them float up. Do not use force. | E |
| | | 14 Keep your shoulders down. | W, C |
| 7 | demonstrate, 6 to 10 s, 0.5x, 2 times | 6 Breathe in as the arms rise. (in) | G, C |
| | | 8.5 Shoulders stay down. | W, C |
| 8 | hold, 10 s, 8 s | 0 Arms at shoulder height, elbows a little bent. | W, C |
| | | 4.5 Breathe naturally. | W, C |
| 9 | explain, 10 s, 18 s | 0 Now the arms sink and the knees bend. | W, E, G |
| | | 5 Press your palms down to your belly. | W, G |
| | | 9 Bend your knees only a little. | E |
| | | 13 Keep your back upright. | E, C |
| 10 | demonstrate, 10 to 14 s, 0.5x, 2 times | 10 Breathe out as the arms sink. (out) | G, C |
| | | 12.5 Knees bend, back upright. | W, E, C |
| 11 | hold, 14 s, 12 s | 0 Stay here, with your knees soft. | E |
| | | 4 Palms face down, in front of your belly. | W, G |
| | | 8 Breathe naturally. | W, C |
| 12 | explain, 0 s, 10 s | 0 Now the whole movement, four times. | None |
| | | 5 Move with the figure. | None |
| 13 | practise, 2 times | 0 Stand quietly. | W |
| | | 2 Breathe out and step left. (out) | G |
| | | 6 Breathe in, arms rise. (in) | G, C |
| | | 10 Breathe out, arms sink. (out) | G, C |
| | | 14 Knees stay soft. | E |
| 14 | explain, 0 s, 6 s | 0 Twice more, with fewer words from me. | None |
| 15 | practise, 2 times | 6 Breathe in. (in) | G, C |
| | | 10 Breathe out. (out) | G, C |
| 16 | hold, 16 s, 12 s | 0 Well done. That is how the form begins. | None |
| | | 5 Practise it again whenever you like. | None |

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
- **Speech runs longer than estimated** on a real phone, and the next cue cuts
  it off. The cues have at least the estimated time, and most have spare; the
  owner's phone check covers it.
- **Tests that lose their subject.** Moving today's movement to a fixture could
  leave the shipped one less tested. The test design lists the same guarantees
  for the new movement.
- **The sample session in the build.** The Evidence stage checks that the built
  files hold none of its text.
