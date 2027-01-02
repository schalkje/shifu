# Figure animation

Part of the [Shifu specs](../README.md).

- **Prefix:** `FIGURE`
- **Implemented by:** `app/src/math/`, `app/src/skeleton/`,
  `app/src/animation/`, `app/src/movements/`, `app/src/render/`,
  `app/src/ui/`, `app/src/main.tsx`.
- **Decisions:** [ADR 0006](../../adr/0006-web-technology-stack.md),
  [ADR 0008](../../adr/0008-ui-framework-react.md),
  [ADR 0013](../../adr/0013-steps-as-foot-keys.md),
  [ADR 0016](../../adr/0016-hand-shapes-in-poses.md).

Shifu shows an articulated 3D figure, Stick+, performing movements that you
can play, pause, scrub and watch from any side. Movements are data played by
a reusable engine. The Wuji to Qi Shi opening is the first movement.

## Requirements

### Requirement FIGURE-1: Stick+ figure

The app SHALL draw the Stick+ figure on a ground plane. Stick+ is made of
solid body segments of uniform thickness and round joint markers in a
lighter colour than the segments. It has:

- an oval head;
- a neck and a spine;
- shoulder and pelvis bars;
- upper and lower arms, and hands;
- upper and lower legs, and feet.

Its segment lengths are in human proportions.

#### Scenario FIGURE-1.1: The figure is drawn

- **WHEN** the Movement screen opens, in the light or the dark theme
- **THEN** a canvas with role `img` is visible, whose label names the movement shown: at `#/movement/1` "Stick+ figure performing Wuji to Qi Shi"
- **AND** it shows pixels of the theme's segment colour, joint colour and ground grid colour on its background colour

**Verified by:** [`stickplus.spec.ts`](../../../app/e2e/stickplus.spec.ts), [`view.test.ts`](../../../app/src/render/view.test.ts), [front](../../changes/5-stick-plus-figure/evidence/figure-front.png), [side](../../changes/5-stick-plus-figure/evidence/figure-side.png), [rear](../../changes/5-stick-plus-figure/evidence/figure-rear.png)

#### Scenario FIGURE-1.2: Human proportions

- **GIVEN** the Stick+ skeleton at rest, 1.70 m tall
- **WHEN** each segment's length is divided by the height
- **THEN** each of head and neck, upper arm, forearm, hand, thigh, shank and foot is within 15 % of its Drillis and Contini ratio

**Verified by:** [`stickplus.test.ts`](../../../app/src/skeleton/stickplus.test.ts)

### Requirement FIGURE-2: Facing directions

The figure SHALL show which way the head, each palm and each foot faces:

- the head has a face marker;
- each hand's palm side is coloured differently from its back, and its thumb shows
  which hand it is;
- each foot points towards its toe.

The direction vectors in the model follow the rotations of their joints.

#### Scenario FIGURE-2.1: Directions follow joint rotations

- **GIVEN** the skeleton at rest
- **WHEN** the neck is rotated 90 degrees about the vertical axis, a forearm 90 degrees about its own axis, or an ankle 30 degrees about its hinge axis
- **THEN** the face, palm or toe direction vector, respectively, is rotated by the same angle about the same axis, within 1e-6

**Verified by:** [`skeleton.test.ts`](../../../app/src/skeleton/skeleton.test.ts)

#### Scenario FIGURE-2.2: Directions are visible from the presets

- **WHEN** the figure is viewed from the front, side and rear presets
- **THEN** the face marker, the palm side of each hand and the toe of each foot can be told apart in each view

**Verified by:** [`stickplus.spec.ts`](../../../app/e2e/stickplus.spec.ts), [`view.test.ts`](../../../app/src/render/view.test.ts), [front](../../changes/5-stick-plus-figure/evidence/figure-front.png), [side](../../changes/5-stick-plus-figure/evidence/figure-side.png), [rear](../../changes/5-stick-plus-figure/evidence/figure-rear.png), [front peak](../../changes/5-stick-plus-figure/evidence/figure-front-peak.png), [side peak](../../changes/5-stick-plus-figure/evidence/figure-side-peak.png), [rear peak](../../changes/5-stick-plus-figure/evidence/figure-rear-peak.png)

### Requirement FIGURE-3: Hierarchical joints

Each joint SHALL rotate relative to its parent, carrying its descendants.
Left and right limbs SHALL rotate independently.

#### Scenario FIGURE-3.1: A rotation moves only descendants

- **GIVEN** the skeleton at rest
- **WHEN** any one joint is rotated
- **THEN** the world positions of that joint's descendants change, unless they lie on the rotation axis
- **AND** the world positions of every other joint are unchanged

**Verified by:** [`skeleton.test.ts`](../../../app/src/skeleton/skeleton.test.ts)

#### Scenario FIGURE-3.2: Left and right are independent

- **WHEN** the left shoulder is rotated
- **THEN** no joint of the right arm moves

**Verified by:** [`skeleton.test.ts`](../../../app/src/skeleton/skeleton.test.ts)

### Requirement FIGURE-4: Constant bone lengths

Every bone SHALL keep its rest length in every pose.

#### Scenario FIGURE-4.1: Lengths hold through a movement

- **WHEN** the Wuji to Qi Shi movement and the test movement are sampled every 10 ms
- **THEN** in every sample, every bone's length equals its rest length within 1e-6 m

**Verified by:** [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts), [`test-wave.test.ts`](../../../app/src/movements/test-wave.test.ts), [`skeleton.test.ts`](../../../app/src/skeleton/skeleton.test.ts)

### Requirement FIGURE-5: Joint limits

Each joint SHALL have per-axis rotation limits, and an interpolated rotation
outside them SHALL be clamped to the limit. Angles that a plant or a step
solves are not clamped, because clamping would pull the foot off its place;
a movement SHALL keep them within the limits.

#### Scenario FIGURE-5.1: Out-of-range rotations clamp

- **WHEN** a pose asks a joint for an angle beyond its limit on an axis
- **THEN** the joint takes the limit angle on that axis

**Verified by:** [`limits.test.ts`](../../../app/src/skeleton/limits.test.ts), [`evaluate.test.ts`](../../../app/src/animation/evaluate.test.ts)

#### Scenario FIGURE-5.2: In-range rotations are kept

- **WHEN** a pose asks a joint for an angle within its limits
- **THEN** the joint takes exactly that angle

**Verified by:** [`limits.test.ts`](../../../app/src/skeleton/limits.test.ts), [`evaluate.test.ts`](../../../app/src/animation/evaluate.test.ts)

#### Scenario FIGURE-5.3: Planted legs stay within limits

- **WHEN** the Wuji to Qi Shi movement and the planted test movement are sampled every 10 ms
- **THEN** every hip, knee and ankle angle that the steps or the plant constraints solve is within that joint's limits

**Verified by:** [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts), [`test-planted.test.ts`](../../../app/src/movements/test-planted.test.ts), [`test-wave.test.ts`](../../../app/src/movements/test-wave.test.ts)

### Requirement FIGURE-6: Smooth interpolation

Playback SHALL interpolate between keyframes with joint positions and
velocities continuous, without sudden jumps, and without any channel going
beyond the values of the two keys around it.

#### Scenario FIGURE-6.1: Continuous at keyframes

- **WHEN** a movement is evaluated 0.001 ms before and after each inner keyframe
- **THEN** every joint's world position differs by less than 1e-5 m between the two samples
- **AND** every joint's velocity, by finite differences, differs by less than 1 % of the movement's peak joint speed

**Verified by:** [`interpolate.test.ts`](../../../app/src/animation/interpolate.test.ts), [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts)

#### Scenario FIGURE-6.2: No jumps between samples

- **WHEN** the Wuji to Qi Shi movement is sampled every 1 ms at speed 1
- **THEN** no joint moves more than 2 mm between consecutive samples

**Verified by:** [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts)

#### Scenario FIGURE-6.3: No overshoot between keys

- **WHEN** a movement is sampled every 1 ms
- **THEN** every channel between two consecutive keys stays within the range of those two keys' values, within 1e-9
- **AND** a channel whose two consecutive keys are equal keeps that value between them

**Verified by:** [`interpolate.test.ts`](../../../app/src/animation/interpolate.test.ts), [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts), [`test-wave.test.ts`](../../../app/src/movements/test-wave.test.ts)

### Requirement FIGURE-7: Grounded feet

A foot under a plant constraint SHALL keep its ground contact points still,
and no part of the figure SHALL go below the ground plane. The pelvis SHALL
be able to lower while the feet stay planted.

#### Scenario FIGURE-7.1: Planted feet do not slide

- **WHEN** the planted test movement is sampled every 10 ms
- **THEN** each ankle and toe stays within 1 mm of its position at time 0

**Verified by:** [`test-planted.test.ts`](../../../app/src/movements/test-planted.test.ts), [`ik.test.ts`](../../../app/src/skeleton/ik.test.ts)

#### Scenario FIGURE-7.2: Nothing below the ground

- **WHEN** the Wuji to Qi Shi movement is sampled every 10 ms
- **THEN** no joint is lower than y = -1e-6 m

**Verified by:** [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts)

#### Scenario FIGURE-7.3: The body lowers with bent knees

- **WHEN** the end of the knee bend is compared with time 0
- **THEN** the pelvis is lower and both knees are bent further

**Verified by:** [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts)

### Requirement FIGURE-8: Wuji to Qi Shi demonstration

The app SHALL include a movement from Wuji to Qi Shi, the opening of Yang 24, in
five phases:

1. neutral standing with the feet together and relaxed arms;
2. a step of the left foot out to shoulder width;
3. both arms rising in front of the body to shoulder height, palms down;
4. both arms lowering to the front of the abdomen while the knees bend;
5. a relaxed, stable finish.

#### Scenario FIGURE-8.1: The phases happen in order

- **WHEN** the movement is evaluated at its phase boundaries
- **THEN** at time 0 and at the end of the step both hands are beside the body, below the hips
- **AND** at the peak both hands are in front of the chest with the wrists within 5 cm of shoulder height, palms down
- **AND** at the end of the lowering both hands are in front of the abdomen, palms down, and both knees are bent at least 10 degrees more than at the peak
- **AND** at the end the knees are still bent as much and every joint's velocity is zero

**Verified by:** [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts)

#### Scenario FIGURE-8.2: The step to shoulder width

- **WHEN** the movement is sampled every 1 ms
- **THEN** at time 0 the feet stand flat side by side, their ankles 0.10 m apart
- **AND** the left foot is lifted once, and lands with the ankles as far apart as the shoulders, within 1 cm
- **AND** the right foot stays within 1 mm of its place throughout, and the left one from its landing to the end

**Verified by:** [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts)

#### Scenario FIGURE-8.3: The palms of Commencing form

- **WHEN** Wuji to Qi Shi plays
- **THEN** both palms are relaxed while the arms hang and rise, and the raised hands hang a little from the wrists
- **AND** both are settled, with the wrist bent, when the arms have pressed down and in the lowered pose
- **AND** no part of a hand comes closer than 2 cm to a leg, the trunk or the other arm

**Verified by:** [`wuji-qishi.test.ts`](../../../app/src/movements/wuji-qishi.test.ts), [`hands.test.ts`](../../../app/src/render/hands.test.ts)

### Requirement FIGURE-9: Playback controls

The Movement screen SHALL let the user play, pause, resume and restart the
movement from its control bar. Its drawer SHALL offer speeds of 0.25x, 0.5x,
1x and 2x and a scrubbable timeline. The shown pose always matches the
playback time.

#### Scenario FIGURE-9.1: Play advances time

- **WHEN** the user presses Play
- **THEN** the time readout increases and the figure moves

**Verified by:** [`playback.spec.ts`](../../../app/e2e/playback.spec.ts), [`playback.test.ts`](../../../app/src/animation/playback.test.ts)

#### Scenario FIGURE-9.2: Pause and resume

- **GIVEN** the movement is playing
- **WHEN** the user presses Pause
- **THEN** the time readout and the figure stay still
- **AND** pressing Play again continues from the paused time

**Verified by:** [`playback.spec.ts`](../../../app/e2e/playback.spec.ts), [`playback.test.ts`](../../../app/src/animation/playback.test.ts)

#### Scenario FIGURE-9.3: Restart

- **WHEN** the user presses Restart
- **THEN** playback time returns to 0 and the movement plays

**Verified by:** [`playback.spec.ts`](../../../app/e2e/playback.spec.ts), [`playback.test.ts`](../../../app/src/animation/playback.test.ts)

#### Scenario FIGURE-9.4: Speed

- **GIVEN** speed 0.5x is selected
- **WHEN** one second of real time passes while playing
- **THEN** playback time advances 0.5 s, within one frame

**Verified by:** [`playback.test.ts`](../../../app/src/animation/playback.test.ts), [`playback.spec.ts`](../../../app/e2e/playback.spec.ts)

#### Scenario FIGURE-9.5: Scrub

- **WHEN** the user moves the timeline to time t
- **THEN** the time readout shows t and the figure shows the pose at t
- **AND** two scrubs to the same t draw the same image

**Verified by:** [`playback.spec.ts`](../../../app/e2e/playback.spec.ts)

#### Scenario FIGURE-9.6: End of the movement

- **WHEN** playback reaches the movement's duration
- **THEN** playback stops at the final pose, and Play restarts it from 0

**Verified by:** [`playback.test.ts`](../../../app/src/animation/playback.test.ts), [`playback.spec.ts`](../../../app/e2e/playback.spec.ts)

### Requirement FIGURE-10: Camera

The user SHALL be able to orbit the camera through 360 degrees horizontally,
by dragging the canvas or with the rotation slider, and jump to the front, side
and rear presets, also during playback. The camera SHALL NOT change the
figure's pose or orientation.

#### Scenario FIGURE-10.1: Horizontal orbit

- **WHEN** the user drags on the canvas or moves the rotation slider through its range
- **THEN** the camera circles the figure through 360 degrees at a fixed height, looking at it

**Verified by:** [`camera.spec.ts`](../../../app/e2e/camera.spec.ts), [`view.test.ts`](../../../app/src/render/view.test.ts)

#### Scenario FIGURE-10.2: Presets

- **WHEN** the user presses Front, Side or Rear
- **THEN** the camera looks at the figure from azimuth 0, 90 or 180 degrees
- **AND** Front and Side leave the mirroring as it is

**Verified by:** [`camera.spec.ts`](../../../app/e2e/camera.spec.ts), [`view.test.ts`](../../../app/src/render/view.test.ts), [`viewpoint.spec.ts`](../../../app/e2e/viewpoint.spec.ts)

#### Scenario FIGURE-10.3: The camera leaves the figure alone

- **GIVEN** the movement is playing
- **WHEN** the camera orbits or changes preset
- **THEN** the playback time keeps advancing
- **AND** the pose evaluated for that time is the same as without the camera change

**Verified by:** [`camera.spec.ts`](../../../app/e2e/camera.spec.ts), [`view.test.ts`](../../../app/src/render/view.test.ts)

#### Scenario FIGURE-10.4: Something covers the lower edge

- **GIVEN** a part of the canvas at its lower edge is covered, such as by the caption
- **WHEN** the view is told which share of the height that is
- **THEN** the figure stands as it would on a canvas without that part
- **AND** the ground is still drawn down to the lower edge of the canvas

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts)

### Requirement FIGURE-11: Frame-rate independence

The pose at playback time t SHALL depend only on t, not on the frame steps
that reached it.

#### Scenario FIGURE-11.1: Same pose at any frame rate

- **WHEN** playback is advanced to the same time t in steps of 1000/30, 1000/60 and 1000/144 ms
- **THEN** the poses at t are identical, within 1e-9

**Verified by:** [`playback.test.ts`](../../../app/src/animation/playback.test.ts), [`evaluate.test.ts`](../../../app/src/animation/evaluate.test.ts)

### Requirement FIGURE-12: Display density

The figure SHALL look the same on standard and high-DPI displays, and SHALL
stay sharp when the pixel ratio changes.

#### Scenario FIGURE-12.1: Same width in CSS pixels

- **WHEN** the same paused frame is drawn at device pixel ratio 1 and 2 with the same CSS size
- **THEN** a shank segment's width, measured in CSS pixels, differs by at most 1 px

**Verified by:** [`density.spec.ts`](../../../app/e2e/density.spec.ts)

#### Scenario FIGURE-12.2: Pixel ratio change without resize

- **WHEN** the device pixel ratio changes and the canvas's CSS size does not
- **THEN** the drawing buffer is resized to the new ratio and a frame is drawn

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts)

### Requirement FIGURE-13: Reusable engine

The animation engine SHALL play any movement definition. It SHALL contain
no movement-specific behaviour.

#### Scenario FIGURE-13.1: A second movement plays

- **WHEN** a test movement unrelated to Tai Chi (an arm wave with one foot planted) is played
- **THEN** it plays, scrubs and stops at its end like Wuji to Qi Shi, with no change to engine code

**Verified by:** [`test-wave.test.ts`](../../../app/src/movements/test-wave.test.ts), [`playback.test.ts`](../../../app/src/animation/playback.test.ts), [`evaluate.test.ts`](../../../app/src/animation/evaluate.test.ts)

### Requirement FIGURE-14: Rendering-independent model

The math, skeleton, animation, movement and lesson layers SHALL import neither
React, Three.js nor DOM APIs.

#### Scenario FIGURE-14.1: Layers stay pure

- **WHEN** the sources under `app/src/math/`, `app/src/skeleton/`, `app/src/animation/`, `app/src/movements/` and `app/src/lessons/` are checked
- **THEN** none imports `react` or `three` or uses `window`, `document` or `HTMLElement`
- **AND** each imports only lower layers
- **AND** their tests pass in Vitest's `node` environment

**Verified by:** [`layers.test.ts`](../../../app/src/layers.test.ts)

### Requirement FIGURE-15: Render loop lifecycle

The view SHALL draw frames continuously only while something moves or a
lesson session plays. When disposed, it SHALL release everything it holds.

#### Scenario FIGURE-15.1: Idle draws nothing

- **GIVEN** playback or the lesson session is not playing and the camera is still
- **WHEN** one second passes
- **THEN** no frame is drawn

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts), [`playback.spec.ts`](../../../app/e2e/playback.spec.ts), [`lesson.spec.ts`](../../../app/e2e/lesson.spec.ts)

#### Scenario FIGURE-15.2: Changes draw one frame

- **GIVEN** the view is idle
- **WHEN** a scrub, a preset, a resize or a theme change happens
- **THEN** exactly one frame is drawn

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts), [`playback.spec.ts`](../../../app/e2e/playback.spec.ts)

#### Scenario FIGURE-15.3: Dispose releases resources

- **WHEN** the view is disposed
- **THEN** no further frame is scheduled
- **AND** every geometry, material and the controls are disposed, its event listeners and observers are removed, and the renderer is disposed and its context released

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts)

### Requirement FIGURE-16: Pose blending

The engine SHALL blend smoothly between any two poses of a movement whose feet
stand in the same places, keeping bone lengths, joint limits and planted feet.

#### Scenario FIGURE-16.1: A blend starts and ends exactly

- **WHEN** a blend between two poses is evaluated at its start and at its end
- **THEN** it gives the first and the second pose

**Verified by:** [`blend.test.ts`](../../../app/src/animation/blend.test.ts)

#### Scenario FIGURE-16.2: A blend keeps the figure's guarantees

- **WHEN** a blend between two poses of the planted test movement or the arm-wave test movement is sampled at 1000 even steps
- **THEN** every bone keeps its rest length within 1e-6 m
- **AND** every planted ankle stays within 1e-6 m of its target
- **AND** every joint angle stays within its limits

**Verified by:** [`blend.test.ts`](../../../app/src/animation/blend.test.ts)

### Requirement FIGURE-17: Follow-me view

The app SHALL open every screen with the figure in the follow-me view: the
figure faces the user and is mirrored, so the user can copy it as their own
mirror image. The user SHALL be able to turn the mirroring on and off, follow
the figure from behind, and go back to the follow-me view. Mirroring SHALL NOT
change the movement, the pose or the camera's angle.

#### Scenario FIGURE-17.1: A screen opens in the follow-me view

- **WHEN** the Movement screen or a lesson opens
- **THEN** the camera is at azimuth 0 and the figure is mirrored: its left hand is on the user's left
- **AND** "Mirror" shows that it is on

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts), [`viewpoint.spec.ts`](../../../app/e2e/viewpoint.spec.ts)

#### Scenario FIGURE-17.2: Mirror on and off

- **WHEN** the user presses "Mirror", at any azimuth
- **THEN** the figure is drawn as its mirror image, left to right, or no longer so
- **AND** the azimuth, the playback time and the pose stay the same
- **AND** one frame is drawn

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts), [`viewpoint.spec.ts`](../../../app/e2e/viewpoint.spec.ts)

#### Scenario FIGURE-17.3: From behind and back

- **WHEN** the user presses "Rear"
- **THEN** the figure is seen from behind and not mirrored, with its left hand on the user's left
- **AND** pressing "Follow me" gives the follow-me view again

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts), [`viewpoint.spec.ts`](../../../app/e2e/viewpoint.spec.ts)

### Requirement FIGURE-18: Stepping

A movement SHALL be able to step: a foot stands on the ground for a time,
moves through the air, and stands in another place and direction. On the
ground a foot SHALL stand flat, or roll or turn on its heel or its ball, and
SHALL NOT slide.

#### Scenario FIGURE-18.1: The point on the ground stays still

- **WHEN** the stepping test movement is sampled every 10 ms
- **THEN** while a foot stands flat, its ankle, heel and toe stay within 1 mm of their place
- **AND** while it stands on its heel, the heel does, and while it stands on its ball, the toe does

**Verified by:** [`test-steps.test.ts`](../../../app/src/movements/test-steps.test.ts)

#### Scenario FIGURE-18.2: A step reaches its place

- **WHEN** the stepping test movement, and a movement in which the right foot steps sideways, are evaluated at the end of each step
- **THEN** the foot stands at the place and in the direction the movement gives, for a step sideways and forward, with the left and the right foot

**Verified by:** [`test-steps.test.ts`](../../../app/src/movements/test-steps.test.ts), [`steps.test.ts`](../../../app/src/animation/steps.test.ts)

#### Scenario FIGURE-18.3: No jump where the contact changes

- **WHEN** the stepping test movement is evaluated 0.001 ms before and after each moment a foot's contact changes, and sampled every 1 ms
- **THEN** every joint's position and velocity are continuous within the limits of FIGURE-6.1
- **AND** no joint moves more than 2 mm between consecutive samples

**Verified by:** [`test-steps.test.ts`](../../../app/src/movements/test-steps.test.ts)

#### Scenario FIGURE-18.4: A step keeps the figure's guarantees

- **WHEN** the stepping test movement is sampled every 10 ms
- **THEN** every bone keeps its rest length within 1e-6 m and every angle stays within its joint's limits
- **AND** no joint and no heel is lower than y = -1e-6 m

**Verified by:** [`test-steps.test.ts`](../../../app/src/movements/test-steps.test.ts)

#### Scenario FIGURE-18.5: The weight is on the standing foot

- **WHEN** a foot of the stepping test movement leaves the ground, and until it lands
- **THEN** the other foot is on the ground, and the pelvis is within 0.10 m, measured over the ground, of the line from that foot's heel to its toe

**Verified by:** [`test-steps.test.ts`](../../../app/src/movements/test-steps.test.ts)

#### Scenario FIGURE-18.6: Wrong steps are refused

- **WHEN** a movement's steps are out of order, outside the movement, or give a foot a contact its pitch does not allow
- **THEN** evaluating it fails with an error that names the step

**Verified by:** [`steps.test.ts`](../../../app/src/animation/steps.test.ts)

#### Scenario FIGURE-18.7: Movements without steps are unchanged

- **WHEN** the planted test movement, the arm-wave test movement and blends between their poses are compared with poses recorded before stepping existed
- **THEN** every root component and angle is the same within 1e-9

**Verified by:** [`unchanged.test.ts`](../../../app/src/animation/unchanged.test.ts)

### Requirement FIGURE-19: Stepping between poses

The engine SHALL go from any pose of a movement to another whose feet stand
elsewhere by stepping, one foot at a time, and SHALL report beforehand how
long that takes. The joint limits are kept on the ways of FIGURE-19.2; from the
middle of a step or a turned stance an ankle can pass its limit on the way.

#### Scenario FIGURE-19.1: One foot at a time

- **WHEN** the figure goes between two poses 0.2, 0.8 and 2.5 m apart, sampled every 10 ms
- **THEN** at every moment at least one foot stands still within 1 mm
- **AND** it starts in the first pose and ends in the second

**Verified by:** [`transition.test.ts`](../../../app/src/animation/transition.test.ts)

#### Scenario FIGURE-19.2: The way keeps the figure's guarantees

- **WHEN** the same ways are sampled every 1 ms
- **THEN** no joint moves more than 2 mm between consecutive samples
- **AND** every bone keeps its rest length within 1e-6 m, every angle stays within its joint's limits, and no joint and no heel is lower than y = -1e-6 m

**Verified by:** [`transition.test.ts`](../../../app/src/animation/transition.test.ts)

#### Scenario FIGURE-19.3: From the middle of a step

- **WHEN** the first pose has a foot in the air
- **THEN** that foot is set down before the other one leaves the ground

**Verified by:** [`transition.test.ts`](../../../app/src/animation/transition.test.ts)

#### Scenario FIGURE-19.4: No squat from a long stance

- **WHEN** the figure goes from a bow stance, its feet 0.6 m apart, to a parallel stance or another bow stance behind it
- **THEN** the pelvis is never more than 0.16 m below its rest height
- **AND** while a foot is in the air, the pelvis is within 0.2 m, over the ground, of its place above the standing ankle

**Verified by:** [`transition.test.ts`](../../../app/src/animation/transition.test.ts)

#### Scenario FIGURE-19.5: No squat from the middle of a step

- **GIVEN** the feet are more than 0.62 m apart, one of them on its toes and the pelvis nearer to the other
- **WHEN** both feet have to step
- **THEN** the foot on its toes steps first
- **AND** Next or Back at any moment of a round of lesson 1 or 2 never takes the pelvis more than 0.17 m below its rest height

**Verified by:** [`press-mid-step.test.ts`](../../../app/src/lessons/press-mid-step.test.ts)

### Requirement FIGURE-20: The view follows the figure

The view SHALL stay with a figure that walks, without changing its pose or the
camera's angle, and SHALL show ground wherever the figure stands.

#### Scenario FIGURE-20.1: The camera goes along

- **WHEN** the figure walks 2.5 m in any direction, seen from any angle, mirrored or not
- **THEN** the pelvis is never more than 0.25 m, over the ground, from the point the camera looks at
- **AND** between two samples 1 ms apart that point never moves further than the pelvis
- **AND** the camera's angle and height stay the same

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts)

#### Scenario FIGURE-20.2: In its place

- **WHEN** Wuji to Qi Shi or lesson 1 plays
- **THEN** the point the camera looks at does not move

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts)

#### Scenario FIGURE-20.3: The view's controls away from the start

- **GIVEN** the figure stands 2.5 m from where it started
- **WHEN** the user drags, moves the rotation slider, or presses Front, Side, Rear, Mirror or Follow me
- **THEN** the angle and the mirroring are those the same control gives at the start
- **AND** the figure is in view

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts)

#### Scenario FIGURE-20.4: The ground goes along

- **WHEN** the figure stands 2.5 m from where it started
- **THEN** the ground reaches as far around it as at the start, and its lines are where they were in the world, every 0.5 m
- **AND** no edge of the ground is seen at 390 × 844 and 1440 × 900 CSS px

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts)

#### Scenario FIGURE-20.5: One frame

- **GIVEN** the view is idle
- **WHEN** a scrub puts the figure 2.5 m away
- **THEN** exactly one frame is drawn, with the figure in view
- **AND** no frame follows

**Verified by:** [`view.test.ts`](../../../app/src/render/view.test.ts)

### Requirement FIGURE-21: Part the Wild Horse's Mane

The app SHALL include the movement Part the Wild Horse's Mane: from the end of
Wuji to Qi Shi, three bow steps forward, left, right and left.

#### Scenario FIGURE-21.1: The walk

- **WHEN** the movement plays from start to end
- **THEN** it starts in the last pose of Wuji to Qi Shi
- **AND** the left, the right and the left foot step forward in turn, each landing on its heel, and the pelvis ends 1.5 to 2.5 m further

**Verified by:** [`part-mane.test.ts`](../../../app/src/movements/part-mane.test.ts)

#### Scenario FIGURE-21.2: Holding the ball

- **WHEN** a foot is about to step
- **THEN** it is beside the standing foot
- **AND** the hand on the side of the standing foot is at chest height, palm down, above the other at the abdomen, palm up

**Verified by:** [`part-mane.test.ts`](../../../app/src/movements/part-mane.test.ts)

#### Scenario FIGURE-21.3: The bow stance

- **WHEN** a step ends
- **THEN** the front knee is bent and above the front foot, the back foot is turned out 30 to 60 degrees, and the feet are 0.15 to 0.35 m apart sideways
- **AND** the front hand is between chest and shoulder height with the palm up or inwards, and the other is beside the hip, palm down

**Verified by:** [`part-mane.test.ts`](../../../app/src/movements/part-mane.test.ts)

#### Scenario FIGURE-21.4: The figure's guarantees

- **WHEN** the movement is sampled every 10 ms, and every 1 ms for speed
- **THEN** what FIGURE-18.1, 18.4 and 18.5 say of the stepping test movement holds
- **AND** no joint moves more than 2 mm between samples 1 ms apart

**Verified by:** [`part-mane.test.ts`](../../../app/src/movements/part-mane.test.ts)

#### Scenario FIGURE-21.5: The palms of Part the Wild Horse's Mane

- **WHEN** Part the Wild Horse's Mane plays
- **THEN** both palms are relaxed while the hands hold the ball
- **AND** at the end of each bow step the palm beside the hip is settled, with the wrist bent, and the front palm is relaxed
- **AND** no part of a hand comes closer than 2 cm to a leg, the trunk or the other arm

**Verified by:** [`part-mane.test.ts`](../../../app/src/movements/part-mane.test.ts), [`hands.test.ts`](../../../app/src/render/hands.test.ts)

### Requirement FIGURE-22: Hand shapes

Each hand SHALL have one of four shapes: a relaxed open palm, a settled open
palm, a fist or a hook. A movement SHALL be able to set the shape of each hand
at any keyframe.

#### Scenario FIGURE-22.1: Four shapes

- **WHEN** a hand is drawn in each of the four shapes
- **THEN** the relaxed palm has bent fingers and a thumb close to them, and the settled palm is fuller, with straighter fingers and the thumb a little further open
- **AND** in both each finger has its own curve, the most in the little finger, and the middle finger is the longest and in line with the forearm
- **AND** in the fist the fingers are curled into the palm with the thumb across them
- **AND** in the hook the fingers hang down together and the thumb touches them

**Verified by:** [`hands.test.ts`](../../../app/src/render/hands.test.ts), [`hands.spec.ts`](../../../app/e2e/hands.spec.ts)

#### Scenario FIGURE-22.2: The thumb's side

- **WHEN** the arms hang with the palms facing the thighs
- **THEN** both thumbs point forward

**Verified by:** [`hands.test.ts`](../../../app/src/render/hands.test.ts)

#### Scenario FIGURE-22.3: Palm and back in every shape

- **WHEN** a hand is drawn in any shape, in the light or the dark theme
- **THEN** the palm side of its palm, fingers and thumb has the theme's joint colour, and their back the segment colour

**Verified by:** [`hands.test.ts`](../../../app/src/render/hands.test.ts), [`hands.spec.ts`](../../../app/e2e/hands.spec.ts)

#### Scenario FIGURE-22.4: A shape for each hand

- **WHEN** a keyframe sets a shape for one hand only
- **THEN** that hand has that shape at the keyframe's time, and the other hand is unaffected
- **AND** a hand for which a movement sets no shape is a relaxed palm throughout

**Verified by:** [`evaluate.test.ts`](../../../app/src/animation/evaluate.test.ts), [`hands.test.ts`](../../../app/src/skeleton/hands.test.ts)

#### Scenario FIGURE-22.5: A gradual change

- **WHEN** a hand goes from one shape to another, in playback, in a blend between poses, or while the figure steps between poses
- **THEN** it passes through the shapes between them without a jump

**Verified by:** [`evaluate.test.ts`](../../../app/src/animation/evaluate.test.ts), [`blend.test.ts`](../../../app/src/animation/blend.test.ts), [`transition.test.ts`](../../../app/src/animation/transition.test.ts), [`limits.test.ts`](../../../app/src/skeleton/limits.test.ts), [`ik.test.ts`](../../../app/src/skeleton/ik.test.ts), [`session.test.ts`](../../../app/src/lessons/session.test.ts)

#### Scenario FIGURE-22.6: Linked and mirrored movements

- **WHEN** movements are linked, or a movement is mirrored
- **THEN** each hand keeps its shapes at the same moments, and in the mirrored movement the left hand has those of the right hand and the other way round
- **AND** parts whose hands have different shapes at the join are refused

**Verified by:** [`link.test.ts`](../../../app/src/animation/link.test.ts), [`mirror.test.ts`](../../../app/src/animation/mirror.test.ts), [`flow.test.ts`](../../../app/src/lessons/flow.test.ts)

## Retired scenario IDs

None.
