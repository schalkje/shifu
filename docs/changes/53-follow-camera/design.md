# Design: Camera that follows a travelling figure

Part of the [change folders](../README.md).

- **Issue:** #53, the proposal: goal, scope and acceptance criteria.
- **Plan:** the `## Plan` comment on #53, with the Tests table and the risk
  assessment.
- **Tasks:** [`tasks.md`](tasks.md).
- **Test design:** `test-design.md`, written by T1.
- **Spec delta:** [figure animation](specs/figure-animation/delta.md).

## Approach

The view follows the figure by itself. `setPose` already gets where every joint
is in the world, so the view reads the pelvis there and, when the figure has
walked on, moves the point the camera looks at, the camera and the ground. The
screens, the session and the movements do not change.

## Decisions

1. **A lead of 0.25 m.** The camera's target keeps its height, and stays where it
   is over the ground while the pelvis is within 0.25 m of it. When the pelvis is
   further away, the target moves straight towards it until the distance is
   0.25 m again. So the figure stays in the picture, a shift of weight stays
   visible, and lesson 1, whose pelvis moves 0.2 m, looks as before. The target
   never moves further than the pelvis did.
2. **No motion of its own.** The target follows from the pose given and the
   target before it; nothing goes on after the figure stops. So a scrub is one
   frame and an idle view draws nothing (FIGURE-15). After a scrub there and back
   the target can stand up to 0.25 m from where it was, which is within the lead.
3. **Mirrored, the target is mirrored too.** Mirroring reflects the figure in the
   plane x = 0 of the world. The view keeps the target in the figure's own,
   unmirrored world and reflects its x when it places the camera, so Mirror shows
   the mirror image of the same picture at the same angle. The ground's
   lines keep their places in the world; away from the start the ground goes
   along to the other side (decision 5).
4. **The angle is the user's.** Following changes the target and the camera's
   position together and keeps the azimuth, so it calls no `onAzimuthChange`, and
   the slider, a drag, the presets and the turning of a lesson work as before.
   The key light only has a direction, so it stays as it is.
5. **The ground goes along in whole squares.** The plane and the grid are centred
   on the multiple of 0.5 m nearest to the target, in x and in z, so the lines
   stay at the same places in the world, and the user sees the figure walk past
   them.
6. **The ground fades out.** The grid's lines blend into the background colour
   with the depth seen from the camera, with Three.js's linear `Fog` on the grid
   alone, and are gone before the nearest far edge of the ground, so neither the
   edge nor a step of the ground is seen. The figure takes no fog. `setColors`
   gives the fog the new background. Where the lines begin to fade and where they
   end is set in the task, by the pictures, so that the ground near the figure
   looks as before; the ground gets larger if a wide screen needs it.

## Where it lands

- `app/src/render/view.ts`, and `app/src/render/types.ts` for the comments on
  `setPose` and `setMirrored`: decisions 1 to 6.
- `app/src/render/view.test.ts`: the unit tests.
- `docs/specs/figure-animation/spec.md`: the delta: FIGURE-20, and FIGURE-17,
  which now says that mirroring keeps the camera's angle.
- `docs/architecture/README.md`, Rendering: the camera follows, and the ground
  goes along and fades.
- `app/README.md`, if it describes the camera as standing still.

No ADR: the decisions stay inside the view and are cheap to change.

## Risks

- The fog changes the picture of every screen a little. The present tests of the
  colours and the density stay green, and the pictures show it before and after.
- `OrbitControls` works from its own target. It gets the new one before the
  camera is placed, as the view does now for the azimuth, and a test drags while
  the figure is away from its start.
- A figure 0.25 m from the target that stretches an arm the same way reaches
  further from it than the framed 0.95 m. Arms forward along the walk stay in the
  picture, which the tests check at both sizes. Arms stretched sideways while
  walking sideways can leave a phone's picture. No movement does that, and room
  for it would make every walking figure smaller.
