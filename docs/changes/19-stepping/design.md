# Design: Stepping in the engine

Part of the [change folders](../README.md).

- **Issue:** #19, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #19, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Spec deltas:** [figure-animation](specs/figure-animation/delta.md),
  [lessons](specs/lessons/delta.md).

## Approach

A movement gets a second kind of constraint, `steps`, beside today's `plant`.
It says for one foot what it does over time: stand flat, roll or turn on the
heel or the ball, or move through the air to a new place. The engine works out
where the ankle is at any time and lets the existing two-bone solver set the
leg. `plant` and its code stay as they are, so movements without steps do not
change.

A lesson session goes from one pose to another through a *transition*. Where
the feet stand still, that is today's 1 s blend. Where they stand elsewhere,
the figure walks there, one foot at a time.

A throwaway prototype on the Stick+ skeleton, on 2026-12-27, tried this with a
side step, a heel landing, a turn on the heel, a heel lift, and ways back of
0.2, 0.8 and 2.5 m. No joint moved more than 1.2 mm per ms, nothing went below
the ground, and the leg angles of the ways back stayed within their limits
with the values of decision 6.

## Decisions

1. **A new `steps` constraint, next to `plant`** (ADR 0013). It has the leg's
   `chain`, the foot's `sole` (heel and ball in the ankle's frame), a `start`
   (`x`, `z`, `heading`) and `keys` in time order. A key says what the foot
   does until its `time`:
   - `flat`: it stands still;
   - `heel` or `ball`: that point stays still while `heading` and `pitch`
     change to the key's values;
   - `air`: it moves to `to` (`x`, `z`) with the key's `heading` and `pitch`,
     rising `lift` metres on the way.

   Metres and degrees; a positive heading turns the toes to +x, a positive
   pitch lifts them. `to` is where the ankle is when the foot is flat there. A
   foot that lands with its toes up lands on its heel, and rolls flat about it.
2. **A foot is at rest at every key.** Between two keys its place, heading and
   pitch ease with `3u^2 - 2u^3`, and the lift is `16u^2(1 - u)^2` times
   `lift`. So its speed is zero wherever the contact changes, and positions
   and velocities are continuous without special handling at a handover.
3. **The knee follows the foot.** The leg bends towards the foot's heading,
   which keeps the ankle's turn small.
4. **The weight shift is the movement's own root keys,** as today. The engine
   does not move the pelvis by itself in a movement.
5. **Wrong step keys are refused.** Keys out of order or outside the movement,
   a flat foot with a pitch, a heel contact with the toes down or a ball
   contact with the toes up give a `RangeError` that names the key.
6. **A transition walks.** `planTransition` takes two poses and gives a
   duration and the pose at each moment. It reads each foot's place from the
   poses, so it also starts in the middle of a step or of another transition.
   - A foot in the air is set down first; otherwise the foot with the longest
     way goes first, and the feet take turns.
   - A foot's way is split into equal steps of at most 0.4 m.
   - For each step the pelvis first moves over the standing ankle in 0.6 s,
     then the other foot moves in 1 s, lifted 5 cm. Last, the pelvis goes to
     its end place in 0.6 s.
   - The pelvis lowers just enough that no ankle is more than 0.82 m from its
     hip (0.84 m is a straight leg).
   - On a way of more than 0.3 m the heel lifts 20 degrees before the foot
     leaves the ground.
   - The rest of the body eases to its end pose over the whole transition.
7. **Without a step, nothing changes.** When no foot differs, a transition is
   the 1 s blend of [ADR 0011](../../adr/0011-lessons-as-data.md). For a
   movement with `plant` constraints it calls `blendPoses` itself.
8. **The heel gets one home.** `skeleton/stickplus.ts` exports the heel and
   ball points; `render/figure.ts` takes its heel length from there. The heel
   is a point, not a new joint, so the skeleton's bones do not change.
9. **The test movement** (`movements/test-steps.ts`) starts with the feet
   together, steps left to shoulder width, steps forward with the left foot,
   heel first, turns it out on the heel, then lifts the right heel, turns on
   the ball and steps through. No shipped module imports it.

## Where it lands

This section is the plan's Documentation entry.

- `docs/specs/figure-animation/spec.md`: FIGURE-5 and FIGURE-16 reworded,
  FIGURE-18 and FIGURE-19 added (T2).
- `docs/specs/lessons/spec.md`: LESSON-4 changed (T2).
- `docs/adr/0013-steps-as-foot-keys.md` (new) and its row in
  `docs/adr/README.md`: decisions 1, 2, 6 and 7. The status of ADR 0011 says
  that 0013 replaces its blends where the feet stand elsewhere (T11).
- `docs/architecture/README.md`: the animation layer, and the session's part in
  a frame (T11).
- `app/README.md`: only if its layout names the files of the animation layer
  (T11).
- `docs/changes/README.md`: the index row for this folder (Plan).

## Risks

- **A long way back takes long.** At these values a side step back takes 2.2 s,
  0.8 m about 7 s and 2.5 m about 23 s. #24 must choose how often its movement
  repeats with that in mind.
- **A leg that comes close to straight** makes the knee move fast. The reach
  limit guards the transitions; the test movement is sampled for it, and #22
  and #24 have to sample theirs.
- **A pose no step can reach within the limits.** The limits are tested on the
  ways listed in the test design, not proven for every pair of poses.
- **Today's movements change by accident.** Their poses are recorded from the
  code before the change and compared (T3).
- **The drawn shoe reaches 2 cm past the toe joint,** so its tip can dip a few
  millimetres below the ground when the heel lifts. The pictures show whether
  that is visible.
