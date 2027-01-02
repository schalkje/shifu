# Design: Lesson 3, White crane spreads its wings

Part of the [change folders](../README.md).

- **Issue:** #103, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #103, with the trial, the Tests table and the
  risk assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** `test-design.md`, written by T1.
- **Spec deltas:** [figure animation](specs/figure-animation/delta.md),
  [lessons](specs/lessons/delta.md) and [app shell](specs/app-shell/delta.md).

## Approach

The movement is data on the present stepping engine, and lesson 3 is data on the
present lesson format, like lesson 2. Two things are new. A round on its own begins
with one bow step of lesson 2, which a round of the main Flow must not repeat. And the
form ends with a foot on its ball, where linking asks for flat feet.

## References

Read on 2027-01-02. B is a book with a page for each phase, in Chinese, as A is.

- **A:** [a quick-start book of the 24 forms](http://www.wushupeixunban.com/span24shitaijiquankuaisurumenbuqiurenspan_149715.html).
- **B:** a step-by-step book: [half step](http://www.wushupeixunban.com/p_160218.html),
  [ball and right turn](http://www.wushupeixunban.com/p_160221.html),
  [left foot](http://www.wushupeixunban.com/p_160222.html),
  [last pose](http://www.wushupeixunban.com/p_160224.html).
- **D:** [Jiangsu University handout](https://tyb.ujs.edu.cn/__local/3/A4/53/281FA01D8F84D61805F00D66551_00ED73F3_1BE39C.pdf).
- **T:** [Total Tai Chi](https://totaltaichi.com/tai-chi-forms/white-crane-tai-chi/), on this movement alone, not on the 24 forms.

They agree on the half step of the right foot, the ball with the left hand on top, the
weight on the right leg, the left foot in front on its toes, the right hand in front of
the right forehead and the left one at the left hip, palm down. They differ on the
turn to the right (D has none; A calls leaving it out the typical mistake) and on the
right palm: left and back (A, B), or inward (D). None gives the angles of the waist and
the knees, the length of the half step or the duration.

## Decisions

1. **The movement is the lead and the form, linked.** `white-crane.ts` has the form
   alone, which starts in the last pose of Part the Wild Horse's Mane. The movement of
   the lesson is `linkMovements` of the first bow step of `PART_MANE` and the form. That
   bow step starts with the feet side by side and ends in the same pose as the third
   one, so the form follows both.
2. **Time.** 20 s at speed 1. The times are those of the linked movement:

   | Phase | From | What happens |
   |---|---|---|
   | Stillness | 0 | The last pose of Wuji to Qi Shi |
   | Lead | 1 | One bow step of the left foot, as in lesson 2 |
   | Hold the ball | 9 | The weight goes wholly onto the left leg; the right foot comes up half a step and lands on its ball; the left hand turns palm down at chest height, the right one comes under it, palm up |
   | Sit back | 11.5 | The right foot comes down flat and takes the weight; the waist turns a little to the right and the right hand starts to rise, the left one with it |
   | Open | 14 | The waist turns back to the front, the left foot comes to its place on its ball, the right hand rises to the forehead and the left one sinks to the hip |
   | Settle | 18 | The last pose; the arms finish slowly |
   | Stillness | 19 | |

   The trial may change the times of the form.
3. **The poses.** At least 85 % of the weight on the right leg, read from where the
   pelvis is between the two feet: 0 % above the left foot's ball, 100 % above the
   middle of the right foot. The right foot is turned out about 45 degrees, as it stands
   in the bow stance. The trunk stays upright and the height of the pelvis changes
   little. Both palms are relaxed but for the left one at the end, which is settled, as
   the lower palm is in lesson 2.
4. **`FlowPart` gets an optional `lead`.** It is the time from which the movement
   plays when a round of a Flow starts with this lesson; without it, `from`. Cues and
   turns before `from` are used only then. Lesson 3 has `lead` 1, `from` 9 and `to` 19. The
   main Flow starts with lesson 1, so its rounds never have the lead twice.
5. **The last part of a linked movement may end with a foot on its ball or heel,
   at rest.** The foot stays as it is there. A join still needs flat feet: how lesson 4
   goes on from the ball is for that lesson. The return to the start of the next round is
   the transition that exists, which already steps from a foot on its ball.
6. **The lesson** has six rounds, below: two slow, four at full speed. Only the form's
   side is taught; the mirrored rounds are in the Flow.
7. **The breath** goes in as the hands come to the ball and out from when the right
   hand rises (B), also in the lead, as in lesson 2.
8. **The voices** are recorded with `app/tools/voice/record.mjs`. A cue that does not
   end before the next begins is made shorter, never faster.

## The script

"At" is movement time in seconds. Every cue is spoken. The texts may change until they
fit their time; a changed text is changed here, in the lesson and in `lesson-3.md`.

| Round | Part | Speed | Turn | At | Text | Breath | Follows |
|---|---|---|---|---|---|---|---|
| 1 | 1 to 19 | 0.5 | 35 | 1 | Welcome back. One step of the wild horse's mane leads into the white crane. | - | None: welcome |
| | | | | 9 | The back foot comes up half a step, and the hands hold a ball. | - | A, B |
| | | | | 14 | One hand rises, the other sinks. Stop if anything hurts. | - | A, B; stopping is Shifu's own caution |
| 2 | 1 to 19 | 0.5 | 0 | 1 | Now with the figure. Breathe in, and hold the ball. | in | As in lesson 2 |
| | | | | 5.5 | Breathe out, left hand opens. | out | As in lesson 2 |
| | | | | 9 | Breathe in. Right foot half a step closer, left hand on top of the ball. | in | A, B |
| | | | | 11.5 | Breathe out. Sit back on the right leg, and turn a little to the right. | out | A, B |
| | | | | 14 | Turn to the front. The right hand rises to the forehead, the left sinks to the hip. | - | A, B |
| 3 | 1 to 19 | 1 | -35 | 1 | A little faster. Breathe in. | in | As in lesson 2 |
| | | | | 5.5 | Breathe out, and part the hands. | out | As in lesson 2 |
| | | | | 9 | In, half a step. | in | A, B |
| | | | | 11.5 | Out, sit back. | out | A, B |
| | | | | 14 | And open, left toes light. | - | A, B |
| 4 | 1 to 19 | 1 | 0 | 1 | Again. Breathe in. | in | As in lesson 2 |
| | | | | 5.5 | Breathe out, left hand opens. | out | As in lesson 2 |
| | | | | 9 | In, and hold the ball. | in | A, B |
| | | | | 11.5 | Out, sit back. | out | A, B |
| | | | | 14 | The waist turns, and the arms follow. | - | A, B |
| 5 | 1 to 19 | 1 | 20 | | As round 4, with "Keep your back upright." at 14 | | B |
| 6 | 1 to 19 | 1 | -20 | | As round 4, with "Once more. Breathe in." at 1 and "And open. Well done." at 14 | | A, B |

In Flow the cues are, at 1 and 5.5, those of lesson 2; at 9 "In, and hold the ball."; at
11.5 "Breathe out, and sit back."; at 14 "Right hand up, left hand down.", mirrored "Left
hand up, right hand down.". The camera turns once in the lead and once in the form.

## Where it lands

- `app/src/movements/white-crane.ts` (new) with `white-crane.test.ts`: the movement.
- `app/src/animation/link.ts` with its tests: decision 5.
- `app/src/lessons/types.ts`, `flow.ts` and their tests: decision 4.
- `app/src/lessons/lesson-3.ts` and `lesson-3.md` (new) with `lesson-3.test.ts`;
  `path.ts`. `shipped.ts` follows the path by itself.
- `app/src/ui/App.tsx`: the routes of the lesson and the movement.
- `app/src/render/hands.test.ts`: the case's name for lesson 3; it measures the movement
  by itself.
- `app/public/voice/` and `app/src/voice/recordings.json`: the recordings.
- `app/e2e/`: a new `lesson-3.spec.ts`, the present cases that say that lesson 3 has no
  content, and `app/playwright.config.ts`, which lists the specs WebKit runs.
- `docs/specs/figure-animation/spec.md`, `docs/specs/lessons/spec.md` and
  `docs/specs/app-shell/spec.md`: the deltas.
- `app/README.md`, `README.md` and `docs/architecture/README.md` where they name the
  lessons, the movements or their files.

No ADR: content on present formats, with two small extensions of them, recorded here.

## Risks

- A wrong posture would be taught to beginners. The trial comes first, and the owner
  checks the page of references before the merge.
- The raised right hand comes near the head. `hands.test.ts` does not measure the head,
  so the movement's own test does.
- The main Flow gets 10 s longer per round, 1 minute in all.
- The end-to-end tests get longer. `lesson-3.spec.ts` covers only what lesson 2's does.
