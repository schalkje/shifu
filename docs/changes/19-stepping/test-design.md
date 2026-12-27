# Test design: Stepping in the engine

Part of the [change folder for #19](design.md).

The contract between the authors of the code (T4 to T7) and of the tests (T3,
T8 to T10): names, types, rules, fixtures, and the cases with their results. It
follows the decisions in [`design.md`](design.md) and the
[spec deltas](specs/figure-animation/delta.md). What the design leaves open is
settled here; the choices are listed under [Decided here](#decided-here).

Units: metres, degrees, seconds. `e(u) = 3u^2 - 2u^3`. A place is written
`(x, z, heading)`, a point `(x, y, z)`. L and R are the left and right foot.

## The interface

Names, fields and signatures are fixed. Types marked **T4** and **T6** are the
task that adds them to `animation/types.ts`; as today, that file holds the types
and the other files the functions.

### `skeleton/stickplus.ts` (T4)

```ts
/** The sole's two contact points in the ankle's frame, the same for both feet. */
export const STICK_PLUS_SOLE: { readonly heel: Vec3; readonly ball: Vec3 };
// heel (0, -0.07, -0.07), ball (0, -0.07, 0.23): the ball is the toe joint's rest offset
```

`render/figure.ts` uses `-STICK_PLUS_SOLE.heel.z` as its heel length.

### `animation/types.ts` (T4)

```ts
export type FootContact = 'flat' | 'heel' | 'ball' | 'air';
/** Contact points in the ankle's frame. Both have the same y. */
export interface Sole { readonly heel: Vec3; readonly ball: Vec3 }
/** Where the ankle is, seen from above, when the foot stands flat. */
export interface FootPlace { readonly x: number; readonly z: number; readonly heading: number }

export interface FlatKey { readonly time: number; readonly contact: 'flat' }
export interface RollKey {
  readonly time: number; readonly contact: 'heel' | 'ball';
  /** At `time`. Omitted: the heading the foot has. */
  readonly heading?: number;
  /** At `time`. Omitted: 0. */
  readonly pitch?: number;
}
export interface AirKey {
  readonly time: number; readonly contact: 'air';
  readonly to: { readonly x: number; readonly z: number };
  readonly heading?: number; // omitted: the heading the foot has
  readonly pitch?: number;   // omitted: 0
  readonly lift?: number;    // omitted: 0.08
}
export type FootKey = FlatKey | RollKey | AirKey;

/** What one foot does over the movement. */
export interface FootSteps<J extends string = string> {
  readonly chain: TwoBoneChain<J>;
  readonly sole: Sole;
  /** Where the foot stands, flat, at time 0. */
  readonly start: FootPlace;
  readonly keys: readonly FootKey[];
}
// Movement<J> gets one field, after `constraints`:
//   readonly steps?: readonly FootSteps<J>[];

/** A foot at one moment: the ankle's world position, and how the foot is turned. */
export interface Foot { readonly ankle: Vec3; readonly heading: number; readonly pitch: number }
export interface FootState extends Foot { readonly contact: FootContact }
/** One key resolved: what the foot does from `start` to `end`. */
export interface FootSpan {
  readonly start: number; readonly end: number; readonly contact: FootContact;
  readonly from: Foot; readonly to: Foot; readonly lift: number; // 0 unless 'air'
}
```

There is no `pole`: the knee follows the heading (decision 3).
`PlantConstraint`, `MovementConstraint`, `constraints` and `SolveConstraintsFn`
do not change.

### `animation/steps.ts` (T4)

```ts
export function footRotation(foot: Pick<Foot, 'heading' | 'pitch'>): Quat;
export function flatFoot(place: FootPlace, sole: Sole): Foot;
/** Turns the foot to `heading` and `pitch` about a sole point that stays where it is. */
export function rollFoot(foot: Foot, point: Vec3, heading: number, pitch: number): Foot;
/** The foot a fraction `u` of the way through the air. */
export function swingFoot(from: Foot, to: Foot, u: number, lift: number): Foot;
/** The world positions of the heel and the ball. */
export function solePoints(foot: Foot, sole: Sole): { readonly heel: Vec3; readonly ball: Vec3 };
/** Validates the keys and resolves them. Throws a RangeError. */
export function resolveSteps<J extends string>(
  steps: FootSteps<J>, duration: number,
): readonly FootSpan[];
export function footAt<J extends string>(
  steps: FootSteps<J>, duration: number, t: number,
): FootState;
/** Sets the leg so that its ankle stands as `foot` says. */
export function solveFoot<J extends string>(
  skeleton: Skeleton<J>, pose: Pose<J>, chain: TwoBoneChain<J>, foot: Foot,
): Pose<J>;
/** Sets the legs of the movement's `steps` at time `t`, in order; without `steps`, returns `pose`. */
export function solveSteps<J extends string>(
  movement: Movement<J>, skeleton: Skeleton<J>, pose: Pose<J>, t: number,
): Pose<J>;
```

### `animation/transition.ts` (T6; its types in `types.ts`)

```ts
export interface TransitionStep<J extends string = string> {
  /** The ankle: the `end` of the foot's chain. */
  readonly foot: J;
  /** The foot is off the ground from `start` to `end`, seconds from the start of the transition. */
  readonly start: number; readonly end: number;
  readonly from: FootPlace; readonly to: FootPlace;
}
export interface Transition<J extends string = string> {
  readonly duration: number;
  /** In order of time; empty when no foot steps. */
  readonly steps: readonly TransitionStep<J>[];
  poseAt(t: number): Pose<J>;
}
export type PlanTransitionFn = <J extends string>(
  movement: Movement<J>, skeleton: Skeleton<J>, from: Pose<J>, to: Pose<J>,
) => Transition<J>;
export const planTransition: PlanTransitionFn;
```

### `movements/test-steps.ts` (T5)

```ts
export const TEST_STEPS: Movement<StickPlusJointName>; // name 'Test steps', duration 20
```

`lessons/types.ts` gets no new field; only the comments of `PlannedSpan` and
`blending` change (T7).

## Rules of the engine

### The foot

- **Rotation:** `Ry(heading) * Rx(-pitch)`, right-handed. So the toes point to
  `(sin h cos p, sin p, cos h cos p)`: a positive heading turns them to +x for
  **both** feet (outward for L, inward for R), a positive pitch lifts them.
- **Flat:** the ankle is at `y = -sole.ball.y` (0.07), both sole points at 0.
- **Roll** about point `c` (in the ankle's frame): with `P = ankle + R(foot) * c`,
  the new ankle is `P - R(heading, pitch) * c`.
- **Resolving.** The first span starts from `flatFoot(start)` at 0, each next one
  from the end of the one before. `flat` ends as it began. `heel` and `ball` end
  rolled about that point. `air` ends as `flatFoot(to, heading)`, then, for a
  pitch above 0, rolled to it about the heel, and below 0 about the ball.
- **Between keys**, with `u` the fraction of the span: `heel` and `ball` ease
  heading and pitch with `e(u)` and roll about the point. `air` eases ankle,
  heading and pitch with `e(u)` and adds `16u^2(1 - u)^2 * lift` to the ankle's y.
- **Headings** ease as plain numbers in a movement: from 170 to 190 is 20 degrees.

### Time

- A span holds for `start < t <= end`, the first one also at 0. So at a key's
  time `footAt` gives that key's contact. The foot itself is continuous there, so
  only `contact` depends on this.
- `t <= 0` and `NaN` count as 0, `t > duration` as `duration`, as in `evaluate`.
- After the last key, and with no keys, the foot stands still as it is, with
  contact `flat`, `heel` or `ball` for a pitch of 0, above or below.
  `resolveSteps` adds this as a last span when it has a length.
- `evaluate` calls `solveConstraints` as today, then `solveSteps` with the clamped
  time: plants before steps. `solveConstraints` and `blendPoses` do not change and
  know nothing of `steps`, so only a transition blends the poses of a movement
  with `steps`.
- `solveFoot` uses the two-bone solver with target `ankle`, pole
  `(sin h, 0, cos h)` and end rotation `footRotation`. The angles are not clamped.

### Refused keys

`resolveSteps`, and so `evaluate` at any `t`, throws a `RangeError`. The message
starts with the path below, `<ankle>` being `chain.end` and `j` counting from 0;
the text after the colon is free. The first problem is thrown, key by key, and
within a key in the order of the table. Comparisons are exact.

| Problem | Path |
|---|---|
| `time` not greater than the key before's, or than 0 for the first key; `NaN` | `<ankle> keys[j].time:` |
| `time` greater than the duration | `<ankle> keys[j].time:` |
| `flat` while the foot's pitch is not 0 | `<ankle> keys[j].contact:` |
| `heel` while the foot's pitch is below 0; `ball` while it is above 0 | `<ankle> keys[j].contact:` |
| `heel` to a pitch below 0; `ball` to a pitch above 0 | `<ankle> keys[j].pitch:` |

Nothing else is checked.

## Rules of the transition

Named constants: blend 1 s, shift 0.6 s, swing 1 s, lift 0.05 m, reach 0.82 m,
heel lift 20 degrees for a step of more than 0.3 m, feet at most 0.45 m apart, 0.1
to 0.2 m wide on the way, at least 0.08 m sideways, at most 60 steps searched.

### Reading a foot

- The feet are those of the movement's `steps`, with their `sole`.
  `start` and `keys` are not used. From the ankle's world transform, with `f` its
  local +z in the world: `heading = atan2(f.x, f.z)`,
  `pitch = atan2(f.y, hypot(f.x, f.z))`.
- **On the ground** when the lower of heel and ball is at `y <= 1e-6`;
  otherwise **in the air**.
- **Its place:** the foot rolled to pitch 0, about the heel for a pitch above 0
  and about the ball below 0, seen from above. In the air the same, ignoring y.
- **Its way:** the distance between its two places, seen from above. Headings
  turn the short way, and a mean of two headings lies halfway along it.
- **Left** is the foot whose `chain.start` has the larger x in the skeleton's rest
  pose.
- **A foot steps** when it is in the air in either pose, or its way is more than
  1e-6 m, or its headings differ by more than 1e-4 degrees. A foot on the ground
  in both poses at the same place, but with another pitch, does not step.

### No foot steps

- `posesDiffer` false: duration 0, `poseAt` always `to`.
- No `steps` in the movement, or an empty list: duration 1, and `poseAt(t)` **is**
  `blendPoses(movement, skeleton, from, to, t)`.
- Otherwise duration 1: the root and every angle eased as `blendPoses` does,
  plants solved, then each foot of `steps` solved with `solveFoot` at its place,
  its pitch eased and rolled about the heel (above 0) or the ball (below 0).

### Which steps

A **stance** is the two feet's places. Its centre is their mean, its heading `h`
the mean of theirs, and its **sideways distance** the left place minus the right
one along `(cos h, -sin h)` in x and z. Its **distance** is the plain one.

**One foot steps:** one step (`K = 1`), straight to its place, however far.

**Both step:** `K >= 2` steps, the feet alternating. Step `k` (from 1) goes to the
fraction `w` of the way:

- *walk*: `w = min(1, k / (K - 1))`;
- *side*, for an even `K` only: `w = ceil(k / 2) / (K / 2)`.

At `w = 1` the foot goes to its place in `to`; that is so for the last step of
each foot, and for no earlier one. At `w < 1`, with everything a linear mix by `w`
of the first and the last stance: the centre `c`; `h`, the mix of the two stances'
headings; the width, the mix of the two sideways distances, then clamped to 0.1 to
0.2. The foot stands `width / 2` from `c` to its own side, so at
`c + (cos h, -sin h) * width / 2` for the left and `c - ...` for the right foot.
Its heading is the mix of its own two headings, not `h`.

A candidate (walk or side, the first foot, `K`) is **allowed** when after every
step `k < K`, within 1e-6:

- the distance is at most 0.45, or the first stance's for `k = 1`, or the last
  stance's for `k = K - 1`, whichever is largest;
- the sideways distance is at least the smallest of 0.08 and those of the first
  and the last stance.

The smallest `K` with an allowed candidate wins, from 2 to 60; for that `K`, the
candidate whose largest distance after a step `k < K` is smallest. On a tie within
1e-6: walk before side, then the first foot that comes first in `steps`.

**In the air.** A foot in the air in `from` must take the first step, one in the
air in `to` the last step, which goes to its foot in `to` directly. Candidates that
do not are left out. So when both hold, `K` is odd if it is the same foot and even
if not. In both poses a foot in the air counts by its place. At most one foot is in
the air in a pose. When only that foot steps, its one step goes from foot to foot.

**Nothing allowed** (too far, or turned too much): a walk of
`K = max(2, ceil((longest way - 1e-6) / 0.4) + 1)` steps without the two
conditions, one more if the feet in the air need it. The first foot is the one the
air asks for, otherwise the one with the longest way, otherwise the first in
`steps`. It never throws.

### Taking the steps

- **Time.** Step `k` (from 1) is a shift from `1.6(k - 1)` to `1.6(k - 1) + 0.6`
  and a swing to `1.6k`. A last shift follows: the duration is `1.6K + 0.6`.
- **`steps`.** `start` and `end` are the swing's, except that `start` is 0 for
  the first step of a foot in the air in `from`, and `end` is the duration for a
  foot in the air in `to`. `from` and `to` are places.
- **Swing.** `swingFoot` with lift 0.05, from the foot at take-off to the flat
  foot at the next place, or, in the last step, to the foot read from `to`.
- **Before a step**, during its shift, the stepping foot lifts its heel: if this
  step takes its place more than 0.3 m further, its pitch eases about the ball to
  -20, or stays if it is lower already. It keeps its pitch when it is in the air,
  when its pitch is above 0 (it leaves from its heel), and for a shorter step.
- **Tilted on the ground.** A foot that is not the first to step rolls flat
  during the first shift. Every landing is flat. During the last shift a foot
  that ends tilted on the ground rolls to its pitch in `to`.
- **Pelvis.** Each shift eases the root with `e(u)`; it stands still in a swing.
  In a shift for a step it goes to where the pelvis joint is straight above the
  standing ankle. Its height there is the highest at which the standing ankle,
  the stepping ankle before its heel lifts, and the stepping ankle where it
  lands are at most 0.82 m from their hips: for each,
  `ankle.y + sqrt(max(0, 0.82^2 - d^2)) - H`, with `d` their distance seen from
  above and `H` the hip's height at root y 0. The lowest counts, taken with the
  pelvis turned as at the end of the shift and as at the end of the swing. The
  last shift goes to the root of `to`.
- **The rest.** Every angle eases with `e(t / duration)` over the whole
  transition; then plants, then the feet are solved.
- `poseAt`: `t <= 0` or `NaN` gives `from` itself, `t >= duration` gives `to`
  itself. The arguments are not mutated.

### The 2 mm per ms limit

It is a bound the tests check on the ways listed here, not one the planner
enforces: the times above never stretch. A part that turns `D` degrees at `r` m
from the axis over the transition's `T` seconds moves at most
`1.5 * r * D * pi / 180 / T` m/s, which is the same number in mm per ms, on top
of the pelvis. A turn of 120 degrees with an arm stretched out (0.94 m) in 2.2 s
gives 1.34; a shift over `s` m adds at most `1.5 * s / 0.6`, 1.125 for 0.45 m. A
lesson whose poses turn further has to be sampled itself (#22, #24).

## Fixtures

### The test movement

Foot keys, as data for T5. They, the places and the duration are fixed.

| L key | time | contact | to | heading | pitch | Place at the end |
|---|---|---|---|---|---|---|
| start | 0 | | | | | (0.05, 0, 0) |
| 0 | 2 | flat | | | | |
| 1 | 4 | air | (0.25, 0) | | | **(0.25, 0, 0)** |
| 2 | 7 | flat | | | | |
| 3 | 9 | air | (0.25, 0.45) | | 20 | **(0.25, 0.45, 0)**, on the heel |
| 4 | 10 | heel | | 0 | 0 | the same, flat |
| 5 | 12 | flat | | | | |
| 6 | 13 | heel | | 30 | 15 | |
| 7 | 13.6 | heel | | 30 | 0 | (0.285, 0.440622, 30) |
| 8 | 20 | flat | | | | |

| R key | time | contact | to | heading | pitch | lift | Place at the end |
|---|---|---|---|---|---|---|---|
| start | 0 | | | | | | (-0.05, 0, 0) |
| 0 | 5 | flat | | | | | |
| 1 | 6 | ball | | -15 | 0 | | (0.009528, 0.007837, -15) |
| 2 | 14 | flat | | | | | |
| 3 | 15 | ball | | -15 | -30 | | the same, on the ball |
| 4 | 17 | air | (-0.05, 0.8) | 0 | 15 | 0.1 | **(-0.05, 0.8, 0)**, on the heel |
| 5 | 18 | heel | | 0 | 0 | | the same, flat |
| 6 | 20 | flat | | | | | |

The two turned places by hand: L turns about its heel `(0.25, 0, 0.38)`, so its
ankle goes to `(0.25 + 0.07 sin 30, 0.38 + 0.07 cos 30)`. R turns about its ball
`(-0.05, 0, 0.23)`, to `(-0.05 + 0.23 sin 15, 0.23 - 0.23 cos 15)`.

Root keys, a starting point:

| time | 0 | 1.8 | 2 | 4 | 5 | 6 | 6.8 | 8.5 | 9 | 11 | 12 | 13.6 | 14.5 | 17 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| x | 0 | -0.05 | | -0.05 | 0.05 | 0.05 | -0.05 | | -0.05 | 0.2 | 0.1 | 0.1 | 0.25 | 0.25 | 0.1 |
| y | -0.03 | | -0.05 | | | | -0.05 | -0.12 | | | | -0.12 | | -0.12 | -0.08 |
| z | 0.03 | | | | | | 0.03 | | 0.08 | 0.38 | 0.3 | 0.3 | 0.47 | 0.52 | 0.65 |

With these the prototype moved at most 0.60 mm per ms and went 1.5 degrees past
a limit of the right ankle. **T5 may** change, add and remove root keys between 0
and 20, and set the pitch of R key 3 within -20 to -40. **T5 may not** change
anything else in the foot keys, nor the root at 0 and 20; root x at 4 and at 5
stays at least 0.05 apart, and the root is at rest at 4 (LESSON-4.3 plays up to
there at speed 2 and stops). No other channel is keyed.

### Poses

- `P(t)` is `evaluate(TEST_STEPS, STICK_PLUS_SKELETON, t)`.
- `S(root, L, R)` is a standing pose: `evaluate` at 0 of a movement of 1 s with
  one keyframe `{ time: 0, root }` and two `steps`, L first, each with that `start`
  and no keys. `HOME = S((0, -0.03, 0.03), (0.05, 0, 0), (-0.05, 0, 0))`, which is
  also `P(0)`.
- Transitions between them are planned with `TEST_STEPS`, whose `steps` are L, R.

The ways of FIGURE-19 go from each of these to `HOME` and back out again:

| Pose | Root | L | R | Kind | K | Duration |
|---|---|---|---|---|---|---|
| `NEAR` 0.2 m | (0.1, -0.05, 0.03) | (0.25, 0, 0) | (-0.05, 0, 0) | one foot | 1 | 2.2 |
| `MID` 0.8 m | (0.1, -0.08, 0.65) | (0.25, 0.45, 30) | (-0.05, 0.8, 0) | walk | 3 | 5.4 |
| `FAR` 2.5 m | (0.1, -0.08, 2.3) | (0.2, 2.5, 0) | (-0.1, 2.1, -20) | walk | 8 | 13.4 |
| `SIDE` 1.2 m | (1.2, -0.05, 0.03) | (1.3, 0, 0) | (1.1, 0, 0) | side | 10 | 16.6 |

Step `k` is in the air from `1.6(k - 1) + 0.6` to `1.6k`. The places reached,
rounded to 4 decimals and compared within 1e-4 m, the headings within 1e-3
degrees:

- `NEAR` to `HOME`: L (0.05, 0, 0). Out: L (0.25, 0, 0).
- `MID` to `HOME`: R (-0.0491, 0.3256, 0), L (0.05, 0, 0), R (-0.05, 0, 0).
  Out: R (-0.0491, 0.3256, 0), L (0.25, 0.45, 30), R (-0.05, 0.8, 0).
- `FAR` to `HOME`: L (0.1417, 1.9863, 0), R (-0.0635, 1.6304, -14.286),
  L (0.1281, 1.3242, 0), R (-0.0783, 0.9782, -8.571), L (0.1020, 0.6615, 0),
  R (-0.0618, 0.3269, -2.857), L (0.05, 0, 0), R (-0.05, 0, 0).
  Out: the six places on the way in reverse order, so R first, then
  R (-0.1, 2.1, -20), L (0.2, 2.5, 0).
- `SIDE` to `HOME`, x only, z and heading 0: R 0.87, L 1.05, R 0.64, L 0.80,
  R 0.41, L 0.55, R 0.18, L 0.30, R -0.05, L 0.05. Out: L 0.30, R 0.18, L 0.55,
  R 0.41, L 0.80, R 0.64, L 1.05, R 0.87, L 1.3, R 1.1.

By hand, `MID`: the centres are (0.1, 0.625) and (0, 0), the headings 15 and 0, the
sideways distances 0.3804 and 0.1. At `w = 1/2` the centre is (0.05, 0.3125), `h`
7.5 and the width 0.2402, so 0.2: R is at
`(0.05 - 0.1 cos 7.5, 0.3125 + 0.1 sin 7.5)`. `FAR`: at `w = i/7` the centre is
`(0.05, 2.3)(1 - i/7)`, `h` `-10(1 - i/7)` and the width `0.3649 - 0.2649 i/7`, at
most 0.2. `SIDE`: at `w = i/5` the centre is `1.2(1 - i/5)` and the width
`0.2 - 0.1 i/5`.

### The lesson on the test movement

`STEPS_LESSON`, in `session-steps.test.ts`, on `TEST_STEPS`; every `cues` is `[]`.

| Segment | Fields |
|---|---|
| 0 explain | `time` 0, `duration` 1 |
| 1 demonstrate | `from` 0, `to` 4, `speed` 2, `repeat` 2 |
| 2 hold | `time` 4, `duration` 1 |
| 3 hold | `time` 5, `duration` 1 |
| 4 practise | `repeat` 2 |

Its plan:

| # | kind | segment | repetition | start | duration | Why |
|---|---|---|---|---|---|---|
| 0 | explain | 0 | 0 | 0 | 1 | |
| 1 | demonstrate | 1 | 0 | 1 | 2 | `P(0)` on both sides: no blend |
| 2 | blend | 1 | 1 | 3 | 2.2 | `P(4)` to `P(0)`: L 0.2 m, 1 step |
| 3 | demonstrate | 1 | 1 | 5.2 | 2 | |
| 4 | hold | 2 | 0 | 7.2 | 1 | `P(4)` on both sides |
| 5 | blend | 3 | 0 | 8.2 | 1 | `P(4)` to `P(5)`: only the root differs |
| 6 | hold | 3 | 0 | 9.2 | 1 | |
| 7 | blend | 4 | 0 | 10.2 | 2.2 | `P(5)` to `P(0)`: L 0.2 m, 1 step |
| 8 | practise | 4 | 0 | 12.4 | 20 | |
| 9 | blend | 4 | 1 | 32.4 | 5.4 | `P(20)` to `P(0)`: walk, 3 steps |
| 10 | practise | 4 | 1 | 37.8 | 20 | ends at 57.8 |

Total: `1 + 2 + 2.2 + 2 + 1 + 1 + 1 + 2.2 + 20 + 5.4 + 20 = 57.8` s.

The walk of row 9: R to (-0.0404, 0.3232, 0), L to (0.05, 0, 0), R to
(-0.05, 0, 0).

### Recorded poses (T3)

`testing/recorded-poses.json`, written from the code **before** T4 by a temporary
script that is not committed, and never written again:

```json
{
  "poses": [{ "movement": "WUJI_QISHI", "time": 0, "pose": { "root": [0, -0.02, 0], "rotations": { "leftHip": [0, 0, 0] } } }],
  "blends": [{ "movement": "TEST_WAVE", "from": 0, "to": 1, "u": 0.1, "pose": { "root": [0, 0, 0], "rotations": {} } }]
}
```

(The numbers show the shape only.) Triples are `[x, y, z]` with every digit
`JSON.stringify` gives; a joint whose three angles are 0 is left out.

- `WUJI_QISHI` at 0, 1, 2, 3.3, 4, 5, 6, 7.7, 8, 9, 10, 11, 12: 13 poses.
- `TEST_WAVE` at 0, 0.5, 1, 1.25, 1.5, 2, 2.5, 3, 3.7, 4: 10 poses.
- Blends at `u` 0.1, 0.25, 0.5 and 0.9 of the pairs of FIGURE-16.2: Wuji 0 to 2,
  6 to 2, 6 to 0, 12 to 0, 4 to 10; wave 0 to 1, 1.5 to 3, 2 to 0: 32 poses.

## Conventions

- Test files start with `// @vitest-environment node`; every test name starts
  with its scenario ID and a colon. Fixtures go through `deepFreeze`.
- **Sole points in a test** come from forward kinematics, not from `steps.ts`:
  the toe is the toe joint; the heel is the ankle joint's position plus
  `STICK_PLUS_SOLE.heel` rotated by the ankle joint's world rotation.
- Places by hand agree within 1e-6 m and 1e-4 degrees; times and durations
  within 1e-9; poses when `maxPoseDifference <= 1e-6`; counts and names exactly.
- **The guarantees** G, of a list of samples: every bone at its rest length
  within 1e-6 m; no joint and no heel below `y = -1e-6`; every angle within its
  joint's limits, tolerance 1e-9 degrees.
- **The jump bound:** no joint moves more than 0.002 m between samples 1 ms apart.
- **Runtime.** The eight ways have 75208 samples of 1 ms. Sample each way once, on
  first use, and share the result between the tests: keep the worst value of each
  bound over all samples, and the poses and world transforms of every tenth sample
  only. The 10 ms cases read those. Give these tests a timeout of 60 s.
- **At t**, `advance` and `play` mean what they mean in `session.test.ts`: a new
  session, played and advanced `t` seconds in one step.
- Free, and so not tested: caching, the text after a message's colon, the order
  of a pose's joints, and what `poseAt` does with a movement in which only one
  foot has `steps`, beyond not throwing.

### Trial breaks

1. **T8:** in `footAt` ease with `u` instead of `e(u)`, run, revert. FIGURE-18.3
   case a must fail: at 2 s the left ankle's speed jumps from 0 to
   `0.2 m / 2 s = 0.1` m/s, where 1 % of the peak is about 0.006.
2. **T10:** in the session use the 1 s `blendPoses` for every blend, run, revert.
   LESSON-4.3 cases a and b must fail: the total is
   `57.8 - 1.2 - 1.2 - 4.4 = 51` s, and both feet slide at once.
   (in the walk at 32.4; in a one-step blend the left foot slides, which shows
   because the foot that steps must be more than 0.04 m up 0.5 s before it lands).

## Cases

### FIGURE-18.1: The point on the ground stays still

Implemented by: T8, in `test-steps.test.ts`. 2001 samples, every 10 ms. In each
stretch the points stay within 1 mm of these.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | L flat | 0 to 2: ankle (0.05, 0.07, 0), heel (0.05, 0, -0.07), toe (0.05, 0, 0.23). 4 to 7: the same with x 0.25. 10 to 12: ankle (0.25, 0.07, 0.45), heel (0.25, 0, 0.38), toe (0.25, 0, 0.68). 13.6 to 20: ankle (0.285, 0.07, 0.440622), heel (0.25, 0, 0.38), toe (0.4, 0, 0.639808) |
| b | normal | R flat | 0 to 5: ankle (-0.05, 0.07, 0), heel (-0.05, 0, -0.07), toe (-0.05, 0, 0.23). 6 to 14: ankle (0.009528, 0.07, 0.007837), heel (0.027645, 0, -0.059778), toe (-0.05, 0, 0.23). 18 to 20: ankle (-0.05, 0.07, 0.8), heel (-0.05, 0, 0.73), toe (-0.05, 0, 1.03) |
| c | normal | On the heel: L 9 to 10 and 12 to 13.6; R 17 to 18 | Heel (0.25, 0, 0.38) for both; heel (-0.05, 0, 0.73) |
| d | normal | On the ball: R 5 to 6 and 14 to 15 | Toe (-0.05, 0, 0.23) |
| e | edge | Within c and d the foot really rolls: at 9, 13 and 17 the toe's y; at 15 the heel's y | `0.3 sin(pitch)`: 0.102606, 0.077646, 0.077646; at 15 `0.3 sin` of the pitch T5 set, 0.15 for -30. Within 1e-6 |

### FIGURE-18.2: A step reaches its place

Implemented by: T8; a to c in `test-steps.test.ts`, d to f in `steps.test.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `P(4)`: L sideways | Ankle (0.25, 0.07, 0), toe direction +z, heel and toe at y 0 |
| b | normal | `P(9)`, `P(10)`: L forward, heel first | At 9: ankle (0.25, 0.089720, 0.421837), heel (0.25, 0, 0.38). At 10: ankle (0.25, 0.07, 0.45), heading 0 |
| c | normal | `P(17)`, `P(18)`: R forward | At 17: ankle (-0.05, 0.085732, 0.779497). At 18: ankle (-0.05, 0.07, 0.8), heading 0 |
| d | normal | R sideways, which the test movement lacks: a movement of 3 s, root y -0.05, L flat at (0.05, 0, 0), R from (-0.05, 0, 0) with keys air 2 to (-0.25, 0), flat 3 | At 2 and 3: R ankle (-0.25, 0.07, 0) |
| e | edge | `footAt` of the test movement's L steps at 2.5 and 3, during the first step | `air`; ankle (0.08125, 0.115, 0) and (0.15, 0.15, 0): `e(0.25) = 0.15625`, lift `0.08 * 0.5625` and 0.08 |
| f | edge | The same L steps: contact at 0, 2, 2.001, 4, 4.001, 9, 9.001, 20, 25, -1, `NaN`; without key 8, at 20; steps with `keys` `[]`, at 1 | flat, flat, air, air, flat, air, heel, flat, flat, flat, flat; flat; flat at `start` |

### FIGURE-18.3: No jump where the contact changes

Implemented by: T8, in `test-steps.test.ts`. The method and the bounds of
FIGURE-6.1 as in `test-wave.test.ts`: `delta = 1e-6` s, positions at
`k - delta` and `k + delta` closer than 1e-5 m, the velocities
`(p(k - delta) - p(k - 2 delta)) / delta` and
`(p(k + 2 delta) - p(k + delta)) / delta` closer than 1 % of `peakJointSpeed` of
the 10 ms samples. For every joint and both heels.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The 14 foot key times inside the movement: 2, 4, 5, 6, 7, 9, 10, 12, 13, 13.6, 14, 15, 17, 18 | Both bounds. The peak itself: measured by T8, limit 2 m/s |
| b | normal | 20001 samples, every 1 ms | The jump bound. Largest: measured by T8, limit 2 mm (the prototype: 0.60) |

### FIGURE-18.4: A step keeps the figure's guarantees

Implemented by: T8, in `test-steps.test.ts`.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 2001 samples, every 10 ms | G |
| b | edge | The middle of each step, at 3, 8 and 16 | The lower of the stepping foot's heel and toe is above y = 0.03: the foot really leaves the ground |

### FIGURE-18.5: The weight is on the standing foot

Implemented by: T8, in `test-steps.test.ts`. The distance, seen from above, from
the pelvis joint to the segment from the standing foot's heel to its toe.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | 2 to 4 and 7 to 9 (L in the air, R stands); 15 to 17 (R in the air, L stands), every 10 ms, ends included | Each at most 0.10 m; the standing foot's heel and toe at `abs(y) <= 1e-6`, and `footAt` gives it a contact other than `air`. Largest: measured by T8, limit 0.10 |

### FIGURE-18.6: Wrong steps are refused

Implemented by: T8, in `steps.test.ts`. The valid base: a movement of 4 s, root y
-0.05, `steps` for L only, from (0.05, 0, 0) with keys air 1 to (0.25, 0) pitch
20, heel 2, flat 3. Each case changes one thing; `evaluate` at 0 throws a
`RangeError` whose message starts with the path. `resolveSteps` throws the same.

| Case | Kind | Change | Message starts with |
|---|---|---|---|
| a | normal | None; key 2 at 4, the duration | No error |
| b | failure | Key 1 at 1 (equal); at 0.5 | `leftAnkle keys[1].time:` |
| c | failure | Key 0 at 0; at -1; at `NaN` | `leftAnkle keys[0].time:` |
| d | failure | Key 2 at 4.001 | `leftAnkle keys[2].time:` |
| e | failure | Key 1 `flat`: the foot still has a pitch of 20 | `leftAnkle keys[1].contact:` |
| f | failure | Key 0 pitch -20 (then a heel contact with the toes down) | `leftAnkle keys[1].contact:` |
| g | failure | Key 1 `ball` (with the toes up) | `leftAnkle keys[1].contact:` |
| h | failure | Key 1 pitch -5 | `leftAnkle keys[1].pitch:` |
| i | failure | Key 0 pitch -20, key 1 `ball` pitch 5 | `leftAnkle keys[1].pitch:` |
| j | edge | Two at once: key 1 pitch -5 and key 2 at 5 | `leftAnkle keys[1].pitch:` |
| k | edge | The same wrong keys on R beside a valid L | `rightAnkle keys[1].time:` for b's change |

### FIGURE-18.7: Movements without steps are unchanged

Implemented by: T3, in `unchanged.test.ts`, before T4.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The 23 recorded poses, against `evaluate` | Every root component and every angle of all 22 joints within 1e-9, a joint left out counting as 0; exactly 23 compared |
| b | normal | The 32 recorded blends, against `blendPoses` of the poses at `from` and `to` | The same; exactly 32 compared |
| c | failure | One recorded angle changed by 1e-6 in the test | The comparison reports it |

### FIGURE-19.1: One foot at a time

Implemented by: T9. Samples every 10 ms, and the ends. **Still** is within 1 mm
of the position at the start of the stretch. **The eight ways** are `NEAR`, `MID`,
`FAR` and `SIDE` to `HOME`, and `HOME` to each.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The eight ways | The durations and the steps above: feet, times and places. `poseAt(0)` is `from` and `poseAt(duration)` is `to`, the same objects; the poses 1e-6 s inside the ends agree with them within 1e-3 |
| b | normal | The eight ways | The steps do not overlap. During a step the other foot's ankle, heel and toe are still. Between its steps each foot's toe is still at `y <= 1e-6`. In the middle of a step the stepping foot's heel and toe are above y = 0.04 |
| c | normal | After each step | The foot stands flat at the step's `to` |
| d | normal | The eight ways, every sample, also with a foot in the air | L is to the left of R: `dx cos h - dz sin h > 0`, with `(dx, dz)` from the right to the left ankle and `h` the mean of the two headings, each from the ankle joint's rotation |
| e | edge | The root from 0.6 to 1.6, to `HOME` from `NEAR`, `MID`, `FAR`, `SIDE` | Still at (-0.05, -0.033836, 0), (0.25, -0.113777, 0.45), (-0.1, -0.140071, 2.1), (1.3, -0.069286, 0). The heights are `sqrt(0.82^2 - d^2) - 0.84` with `d^2` = `0.15^2`, `0.15^2 + 0.35^2`, `0.15^2 + 0.4^2`, `0.28^2` |
| f | edge | `NEAR` with `leftShoulder.z` 90 and `rightShoulder.z` -90 added to its pose | At 1.1 s: 45 and -45, within 1e-9 |
| g | edge | No foot steps: `P(4)` to `P(5)`; `P(9)` to `P(10)`, where only L's pitch differs | Duration 1, no steps. The first: ankles at (0.25, 0.07, 0) and (-0.05, 0.07, 0) within 1e-6, the root halfway at 0.5 s. The second: L's heel at (0.25, 0, 0.38) within 1e-6, its pitch 10 at 0.5 s |
| h | edge | `WUJI_QISHI` from 6 to 0, `TEST_WAVE` from 0 to 1 | Duration 1, no steps; `poseAt(0.25)` equals `blendPoses(..., 0.25)` with `toEqual` |
| i | edge | `P(4)` to `P(4)` | Duration 0, no steps, `poseAt(0)` agrees with `P(4)` |
| j | edge | Only one foot steps, further than 0.45 m: `S((0.1, -0.12, 0.2), (0.25, 0.45, 0), (-0.05, 0, 0))` to `HOME` | 2.2 s, one step, L 0.6 to 1.6 |
| k | edge | Nothing allowed: `HOME` to `S((0, -0.03, 30.03), (0.05, 30, 0), (-0.05, 30, 0))`; the plan only, no samples | No error; 76 steps, L first, alternating; `76 * 1.6 + 0.6 = 122.2` s; `poseAt(duration)` is `to` |

For k: with feet 0.1 m wide a walk moves at most `sqrt(0.45^2 - 0.1^2) = 0.439` m
per step, so 30 m needs more than 60 steps. The fallback has
`ceil(30 / 0.4) + 1 = 76`.

### FIGURE-19.2: The way keeps the figure's guarantees

Implemented by: T9. Every 1 ms: 2201, 5401, 13401 and 16601 samples for `NEAR`,
`MID`, `FAR` and `SIDE`, each in both directions.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | The eight ways | The jump bound and G. Largest move: measured by T9, limit 2 mm. The prototype: 0.38, 0.85, 1.06 and 1.07 to `HOME`; 0.38, 0.85, 1.03 and 1.07 out |
| b | edge | `NEAR` with the arms of 19.1 f, to `HOME` | The jump bound and G |

`SIDE` by hand: the shift from over L at 1.3 to over R at 0.87 moves the body at
most `1.5 * 0.43 / 0.6 = 1.075` mm per ms.

### FIGURE-19.3: From the middle of a step

Implemented by: T9. To `P(0)` unless named. Every case also has the jump bound,
the bones and the ground of G, and 19.1's b, except that a foot in the air in
`from` hangs still until 0.6, and that in e L stands on its heel, not its toe,
until 0.6. The angles are measured by T9 and reported, not asserted.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | From `P(3)`: L in the air, 0.1 m | 2.2 s; L 0 to 1.6 |
| b | normal | From `P(16)`: R in the air | Walk, K 4, 7.0 s; R 0 to 1.6, L 2.2 to 3.2, R 3.8 to 4.8, L 5.4 to 6.4: R is down 0.6 s before L leaves |
| c | edge | From `P(8)`: L in the air at the place (0.25, 0.224138, 0) | K 3, 5.4 s; L 0 to 1.6 to (0.1563, 0.0640, 0), R 2.2 to 3.2, L 3.8 to 4.8 |
| d | edge | From `P(14.5)`: R tilted on its ball, on the ground | K 3, 5.4 s; L 0.6 to 1.6 to (0.1526, 0.1069, 15), R 2.2 to 3.2, L 3.8 to 4.8; R is flat at 0.6 with its toe still at (-0.05, 0, 0.23) |
| e | edge | From `P(9.5)`: L on its heel, pitch 10 | K 3, 5.4 s; L 0.6 to 1.6 to (0.1637, 0.1209, 0), R 2.2 to 3.2, L 3.8 to 4.8; until 0.6 L's heel is still at (0.25, 0, 0.38) and its pitch stays 10 |
| f | edge | `P(2)` to `P(3)`: ends in the air | 2.2 s; L 0.6 to 2.2; from 1.6 on its ankle is still at (0.15, 0.15, 0) |
| g | edge | `P(0)` to `P(8)`: ends in the air, both feet step | K 3, 5.4 s; L 0.6 to 1.6 to (0.1563, 0.0640, 0), R 2.2 to 3.2, L 3.8 to 5.4 |
| h | edge | `MID` to `HOME`, taken at 1.1 (R in the air); a new transition from there to `HOME` | K 3, 5.4 s; R 0 to 1.6 to (-0.0490, 0.2671, 0), L 2.2 to 3.2, R 3.8 to 4.8. Its first pose is that pose itself |

Why these counts, by hand; places compared as those of the eight ways:

- c, d, e, g: with `K = 2`, L first (or R first in g) leaves L at `HOME` beside R at
  (0.009528, 0.007837, -15), or the other way round, only 0.039 m sideways. R first
  in d and e with `K = 2` puts the feet 0.55 and 0.54 m apart, where 0.51 and 0.50
  are allowed; with `K = 3` it fails at 0.048 and 0.077 m sideways.
- b: R stands in for the place (-0.0288, 0.4176, -7.5) with the pitch of -35 that T5 set. With `K = 2` the feet end
  0.55 m apart after R. With `K = 3` L lands 0.0777 m sideways from R, under 0.08.
  That value depends on the pitch T5 sets, 0.0771 at -20 and below 0.0788 at -40;
  the count does not. With `K = 4` the walk's largest distance is 0.331, the
  side step's 0.387. Its places are not asserted.
- h: R's place is (-0.0496, 0.5660, 0), and `K = 2` puts the feet 0.54 m apart.

### LESSON-4.1: Blends only where poses differ

Implemented by: T10. `session.test.ts` keeps the cases of today, unchanged.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `STEPS_LESSON`, `spans` before `play` | Blends at 3, 8.2, 10.2 and 32.4; none at 1 and 7.2 |
| b | normal | The blend at 8.2, where the feet stand in the same places | 1 s; at 8.7 both ankles are at (0.25, 0.07, 0) and (-0.05, 0.07, 0) within 1e-6 |

### LESSON-4.3: Steps back where the feet stand elsewhere

Implemented by: T10. Each transition is sampled every 1 ms from the pose on
screen before the call, or from 50 ms before the span, to 50 ms after its end.
**Walks as** lists the steps in seconds from the start of the blend: during each,
the other foot's ankle, heel and toe are still within 1 mm; at every sample one
foot at least has its heel or toe on the ground, `y <= 1e-6`. The jump bound
holds. For Next and Back, the pose just after the call agrees with the one before.

| Case | Kind | Given | Expected |
|---|---|---|---|
| a | normal | `spans` and `totalDuration` before `play` | The 11 rows above and 57.8 |
| b | normal | The planned blends: 2.95 to 5.25, 8.15 to 9.25, 10.15 to 12.45, 32.35 to 37.85 | `2301 + 1101 + 2301 + 5501 = 11204` samples. Walk as: L 0.6 to 1.6; no step; L 0.6 to 1.6; R 0.6 to 1.6, L 2.2 to 3.2, R 3.8 to 4.8. At 34 (R down) R stands at (-0.0404, 0.3232, 0) within 1e-4 |
| c | normal | One step of 57.8 s; steps of 250 ms (232) | `completed` at 57.8, one event, nothing skipped |
| d | normal | `segmentTime` at 4.1, 5.2, 11.3, 36, 37.8 | 3.1, 4.2, 0, 23.6, 25.4 |

Next and Back. "Ends at" is the `time` at which the session completes when
nothing else is pressed: the time of the call, the blend, and the plan from the
target segment's start (56.8 s for 1, 50.6 for 2, 48.6 for 3, 45.4 for 4). After the
blend: `blending` false, `segmentTime` 0, the target's start pose.

| Case | Kind | Given | Target | Blend and walk | Ends at |
|---|---|---|---|---|---|
| e | normal | At 9.5, next (standing) | 4, `P(0)` | 2.2; L 0.6 to 1.6 | 57.1 |
| f | normal | At 31.4, back (standing at `P(19)`) | 4, `P(0)` | 5.4; as `P(20)` in b | 82.2 |
| g | normal | At 2.5, next (`P(3)`, L in the air) | 2, `P(4)` | 2.2; L 0 to 1.6 | 55.3 |
| h | normal | At 28.4, back (`P(16)`, R in the air) | 4, `P(0)` | 7.0, as 19.3 b; R 0 to 1.6, L 2.2 to 3.2, R 3.8 to 4.8, L 5.4 to 6.4 | 80.8 |
| i | edge | At 0.5, next twice: at once into 1, then a way there | 2, `P(4)` | 2.2; L 0.6 to 1.6; skipped `[0, 1]` | 53.3 |
| j | edge | At 4.1, back (in the blend between repetitions, L in the air; `segmentTime` 3.1) | 1, `P(0)` | 2.2; L 0 to 1.6 | 63.1 |
| k | edge | At 11.3, back (in the blend into 4, L in the air) | 3, `P(5)` | 2.2; L 0 to 1.6 | 62.1 |
| l | edge | At 35.1, back (in the walk of 5.4 s, L in the air, R at (-0.0404, 0.3232)) | 4, `P(0)` | K 2, 3.8; L 0 to 1.6, R 2.2 to 3.2 | 84.3 |
| m | edge | At 4.1, pause, next, `advance(5)`; then play | 2, `P(4)` | `paused`, blending, `time` 4.1, pose and snapshot the same objects after the advance; then as g | 56.9 |
| n | edge | At 35.1, pause, `advance(5)`, play | none | The pose stays the same while paused; the walk goes on as in b | 57.8 |

For l: after L's step the feet are 0.336 m apart and 0.090 m sideways, so two
steps are allowed.

## Decided here

1. **Steps have their own solver.** `solveSteps` runs after `solveConstraints`,
   which stays as it is, and so does `blendPoses`.
2. **The limits on the way are checked after every step but the last,** with
   1e-6 to spare, on the places, not on the feet in the air. FIGURE-19.1 d checks
   those by sampling.
3. **A walk that is not allowed at any count** still happens, by a simple rule
   without the two conditions, so a session never fails on a pose.
4. **Every step has its own shift,** also when the pelvis is there already.
5. **A pitch is no reason to step.** A foot at the same place that only rolls
   takes the 1 s blend.
6. **A foot that must end in the air** takes the last step: a segment may start in
   the middle of a step. A foot in the air in both poses, when the other steps too,
   takes the first and the last.
7. **The pelvis is straight above the standing ankle,** as decision 6 says.
8. **`flat` keys have no heading and no pitch.** "A flat foot with a pitch" is a
   flat key reached with the foot still tilted.
9. **Not covered:** the leg angles of ways other than FIGURE-19.2's; stances
   turned far apart, or a turn in place; a movement with both plants and `steps`.
   That no shipped module imports `test-steps.ts` is checked by T12 with a search.
