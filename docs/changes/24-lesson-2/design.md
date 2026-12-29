# Design: Lesson 2, Part the Wild Horse's Mane

Part of the [change folders](../README.md).

- **Issue:** #24, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #24, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** `test-design.md`, written by T1.
- **Spec deltas:** [figure animation](specs/figure-animation/delta.md),
  [lessons](specs/lessons/delta.md) and
  [app shell](specs/app-shell/delta.md).

## Approach

The movement is data on the present stepping engine, like Wuji to Qi Shi, and
lesson 2 is data on the present lesson format, like lesson 1. The app gets one
more lesson page and a Movement screen that is given its movement. The engine and
the view do not change; the camera that follows the figure comes from #53.

## References

W, E, G and C are those of [`lesson-1.md`](../../../app/src/lessons/lesson-1.md).
What they say of this movement, read on 2026-12-29:

- **G:** left, right, left in a straight line. The ball: the upper hand palm down
  at chest height, the lower one palm up at the abdomen, the stepping foot drawn
  in, breathing in. Then a step diagonally forward, the front hand out with the
  palm up to about chest height, the other palm down at the hip, breathing out.
  A bow stance with 60 % of the weight in front, the front knee bent, the head
  upright. Between two: the weight goes back, the front foot turns out on its
  heel, the back foot comes beside it.
- **W:** the ball as the foot is drawn in; the heel lands first, then the weight
  settles into the bow stance; the front hand no higher than the shoulder, the
  other at the hip.
- **E:** three bow steps, left first; the front hand at shoulder height, the other
  pressed down to the hip; the feet 20 to 30 cm apart sideways, the back foot at
  45 degrees, the knee in line with the foot; in while holding, out while
  parting; an upright body.
- **C:** the heel first when going forward, the foot touches before the weight
  moves, the arms follow the waist, the shoulders are relaxed.

They differ on the breath: G and E breathe in at the ball and out at the parting;
C calls opening an in-breath, but also breathes out during a movement. The lesson
follows G and E.

## Decisions

1. **The walk.** The figure starts in the last pose of Wuji to Qi Shi, feet at
   x = 0.2 and -0.2, and walks towards +z. The left foot lands at x = 0.05 and the
   right one at x = -0.2, so the heels are 0.25 m apart sideways (E); a foot that
   turns out does so on its heel. Each
   foot lands 0.6 to 0.7 m in front of the other, the same length each time, as
   long as the legs and the depth of the stance allow. The back foot is turned
   out 45 degrees; the front foot points to +z.
2. **Time.** 26 s at speed 1: still from 0 to 1 s, three bow steps of 8 s from 1, 9
   and 17 s, still from 25 to 26 s. In a bow step that begins at t:

   | Phase | From | What happens |
   |---|---|---|
   | Sit back | t | The weight goes to the back foot; the front foot turns out 45 degrees on its heel. In the first, the weight goes left while the right foot turns out: Shifu's own choice, as no reference has it |
   | Hold the ball | t + 1.5 | The weight goes over the foot that turned; the other is drawn in beside it, its ball touching the ground; the hands come to the ball |
   | Step | t + 3 | The free foot steps out and lands on its heel |
   | Part | t + 4.5 | The foot comes down flat, the weight goes forward, the hands part |
   | Settle | t + 7 | The bow stance; the arms and the pelvis finish slowly, without a stop before the next step |

3. **The poses.** The pelvis turns with the arms (C), by at most what the joint
   limits give, the trunk stays upright, and the head looks ahead, over the front
   hand. The front hand ends between chest and shoulder height with the palm up
   and inwards; the other palm down beside the hip. The right side is the mirror
   image of the left. The keyed angles are found by calculation and then looked
   at from the front, the side and the rear.
4. **The Movement screen gets its movement as a property.** `#/movement/2` shows
   the same screen with the new movement. Nothing else in it changes.
5. **The lesson** has six rounds, below. A round begins where the last one ended
   where it can; else the figure steps back (FIGURE-19), as the session already
   does. It says once that the student should stop if anything hurts; the longer
   health note is in lesson 1, which comes first.
6. **The voices** are recorded with `app/tools/voice/record.mjs`, as in lesson 1.
   A cue that does not end before the next begins is made shorter, never faster.

7. **The canvas says what it shows.** Its label for screen readers, "Stick+ figure
   performing Wuji to Qi Shi", was fixed. It now ends with the name of the
   movement on the screen, which leaves it the same in lesson 1.

## The script

"At" is movement time in seconds. Every cue is spoken. A changed text is changed
here, in the lesson and in `lesson-2.md`.

| Round | Part | Speed | Turn | At | Text | Breath | Follows |
|---|---|---|---|---|---|---|---|
| 1 | 1 to 9 | 0.5 | 35 | 1 | Welcome back. Watch how the hands part the wild horse's mane. | - | None: welcome |
| | | | | 4 | The left heel lands first. | - | W, C |
| | | | | 5.5 | The hands part as the weight moves forward. Stop if anything hurts. | - | G; stopping is Shifu's own caution |
| 2 | 1 to 9 | 0.5 | 0 | 1 | Now with the figure. Breathe in, right toes out, left foot in, and hold a ball. | in | G, W, E; the right toes first are Shifu's own, see Sit back |
| | | | | 4 | Step out, left heel first. | - | W, C |
| | | | | 5.5 | Breathe out. The left hand opens upward, and the right hand sinks to the hip. | out | G, E, W |
| 3 | 9 to 17 | 0.5 | -35 | 9 | Now the right side. Breathe in, sit back, left toes out, and hold the ball. | in | G, E |
| | | | | 12 | Step out, right heel first. | - | W, C |
| | | | | 13.5 | Breathe out. The right hand opens, and the left hand sinks to the hip. | out | G, E, W |
| 4 | 9 to 17 | 0.5 | 0 | 9 | Again. Breathe in, the left hand on top of the ball, the right foot in. | in | G, W, E |
| | | | | 12 | The heel, then the whole foot. | - | W, C |
| | | | | 13.5 | Breathe out, turn from the waist, and keep your back upright. | out | G, E; C |
| 5 | 1 to 25 | 1 | 20 | 1 | Now as in the form, left side first. Breathe in. | in | G, E |
| | | | | 5.5 | Breathe out, and part the hands. | out | G, E |
| | | | | 9 | Breathe in, and hold the ball. | in | G, E |
| | | | | 13.5 | Breathe out, to the right. | out | G, E |
| | | | | 17 | Breathe in, left side again. | in | G, E |
| | | | | 21.5 | Breathe out, shoulders relaxed. | out | G, E; C |
| 6 | 1 to 25 | 1 | -20 | 1 | Once more. Breathe in. | in | G, E |
| | | | | 5.5 | Breathe out, left hand opens. | out | G, E |
| | | | | 9 | In, and hold the ball. | in | G, E |
| | | | | 13.5 | Out, right hand opens. | out | G, E |
| | | | | 17 | And in. | in | G, E |
| | | | | 21.5 | And out. Well done. | out | G, E |

## Where it lands

- `app/src/movements/part-mane.ts` (new) with `part-mane.test.ts`: the movement.
- `app/src/lessons/lesson-2.ts` and `lesson-2.md` (new) with `lesson-2.test.ts`;
  `path.ts` and `shipped.ts`.
- `app/src/ui/App.tsx`, `MovementScreen.tsx`, `SessionScreen.tsx` and
  `FigureStage.tsx`: the routes, the property and the label.
- `app/public/`: the recordings, where lesson 1 has them.
- `app/e2e/`: a new `lesson-2.spec.ts`, and the present cases that say that
  `#/lesson/2` and `#/movement/2` do not exist.
- `docs/specs/figure-animation/spec.md` and `docs/specs/lessons/spec.md`: the
  deltas; `docs/specs/app-shell/spec.md`, which says which lessons have content.
- `app/README.md`, `README.md` and `docs/architecture/README.md` where they name
  the lessons, the movements or their files.

No ADR: content on present formats.

## Risks

- The figure is simple: the palms and the turn of the waist read less clearly than
  on a person. Pictures from three sides go to the owner with the references.
- Lesson 2 steps back four times, up to about 2 m. T1 gives the session's length
  as the engine reports it; if stepping back takes more than a quarter of the
  lesson, round 6 goes.
- The camera must follow the walk: the end-to-end test of the figure in view needs
  #53 on `main` first.
