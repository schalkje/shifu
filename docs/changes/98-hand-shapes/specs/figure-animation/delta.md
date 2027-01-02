# Delta: figure-animation

Part of the [change folder for #98](../../design.md). Changes the
[figure-animation spec](../../../../specs/figure-animation/spec.md). The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.5.0/docs/changes/README.md#spec-deltas).

## ADDED

#### Scenario FIGURE-8.3: The palms of Commencing form

- **WHEN** Wuji to Qi Shi plays
- **THEN** both palms are relaxed while the arms hang and rise, and the raised hands hang a little from the wrists
- **AND** both are settled, with the wrist bent, when the arms have pressed down and in the lowered pose
- **AND** no part of a hand comes closer than 2 cm to a leg, the trunk or the other arm

#### Scenario FIGURE-21.5: The palms of Part the Wild Horse's Mane

- **WHEN** Part the Wild Horse's Mane plays
- **THEN** both palms are relaxed while the hands hold the ball
- **AND** at the end of each bow step the palm beside the hip is settled, with the wrist bent, and the front palm is relaxed
- **AND** no part of a hand comes closer than 2 cm to a leg, the trunk or the other arm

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

#### Scenario FIGURE-22.2: The thumb's side

- **WHEN** the arms hang with the palms facing the thighs
- **THEN** both thumbs point forward

#### Scenario FIGURE-22.3: Palm and back in every shape

- **WHEN** a hand is drawn in any shape, in the light or the dark theme
- **THEN** the palm side of its palm, fingers and thumb has the theme's joint colour, and their back the segment colour

#### Scenario FIGURE-22.4: A shape for each hand

- **WHEN** a keyframe sets a shape for one hand only
- **THEN** that hand has that shape at the keyframe's time, and the other hand is unaffected
- **AND** a hand for which a movement sets no shape is a relaxed palm throughout

#### Scenario FIGURE-22.5: A gradual change

- **WHEN** a hand goes from one shape to another, in playback, in a blend between poses, or while the figure steps between poses
- **THEN** it passes through the shapes between them without a jump

#### Scenario FIGURE-22.6: Linked and mirrored movements

- **WHEN** movements are linked, or a movement is mirrored
- **THEN** each hand keeps its shapes at the same moments, and in the mirrored movement the left hand has those of the right hand and the other way round
- **AND** parts whose hands have different shapes at the join are refused

## MODIFIED

### Requirement FIGURE-2: Facing directions

The figure SHALL show which way the head, each palm and each foot faces:

- the head has a face marker;
- each hand's palm side is coloured differently from its back, and its thumb shows
  which hand it is;
- each foot points towards its toe.

The direction vectors in the model follow the rotations of their joints.

#### Scenario FIGURE-8.1: The phases happen in order

- **WHEN** the movement is evaluated at its phase boundaries
- **THEN** at time 0 and at the end of the step both hands are beside the body, below the hips
- **AND** at the peak both hands are in front of the chest with the wrists within 5 cm of shoulder height, palms down
- **AND** at the end of the lowering both hands are in front of the abdomen, palms down, and both knees are bent at least 10 degrees more than at the peak
- **AND** at the end the knees are still bent as much and every joint's velocity is zero

## REMOVED

None.

## Retired by this change

None.
