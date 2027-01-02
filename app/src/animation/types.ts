/**
 * Types of the animation layer: the movement definition format with its
 * constraints and steps, per-channel interpolation, evaluation into a pose,
 * blending and stepping between poses, and the playback state machine. Decisions
 * 3, 4 and 5 of the change folder for #5
 * (`docs/changes/5-stick-plus-figure/design.md`); blending is decisions 4 and 6
 * of the one for #20 (`docs/changes/20-guided-session/design.md`); steps are
 * decisions 1, 2, 3 and 5, and transitions 6 and 7, of the one for #19
 * (`docs/changes/19-stepping/design.md`); hand shapes are decisions 2, 3 and 5 of
 * the one for #98 (`docs/changes/98-hand-shapes/design.md`).
 *
 * This layer is pure (FIGURE-14): it imports no rendering library, no browser
 * API and no UI framework. It names no movement (FIGURE-13).
 *
 * Units follow `skeleton/types.ts`: metres and degrees, y up, the figure
 * facing +z. Movement time is in seconds; only `Playback.advance` takes
 * milliseconds, because frame clocks count in milliseconds.
 *
 * Implementations live in `interpolate.ts`, `evaluate.ts`, `blend.ts`,
 * `transition.ts` and `playback.ts`, each exporting functions of the `...Fn`
 * types here, and in `steps.ts`, `link.ts` and `mirror.ts`, whose functions work on
 * the step and movement types here.
 */

import type { EulerDeg, HandShape, Pose, Skeleton, TwoBoneChain, Vec3 } from '../skeleton/types';

// ---------------------------------------------------------------------------
// Movement definition (decisions 3 and 4)
// ---------------------------------------------------------------------------

/**
 * One keyframe: a time and a partial pose.
 *
 * Each channel is one Euler angle of one joint, one component of the root
 * translation, or the shape of one hand. A keyframe keys only the channels it
 * names, down to a single axis. A channel's curve runs through the keyframes that
 * key it; a channel no keyframe keys stays at its rest value: 0, or a relaxed
 * hand.
 */
export interface Keyframe<J extends string = string> {
  /** Seconds from the start of the movement, `0 <= time <= duration`. */
  readonly time: number;
  /** Root translation from rest, metres, world axes. */
  readonly root?: Partial<Vec3>;
  /** Local Euler angles in degrees, XYZ order, per joint. */
  readonly rotations?: Readonly<Partial<Record<J, Partial<EulerDeg>>>>;
  /**
   * The shape a hand has at `time` (FIGURE-22.4). Between two keyframes that name
   * it, a hand goes gradually from the one shape to the other.
   */
  readonly hands?: { readonly left?: HandShape; readonly right?: HandShape };
}

/**
 * Keeps a foot on the ground (decision 4, FIGURE-7). After interpolation and
 * clamping, the two-bone solver sets the chain's angles so that `end` sits at
 * `target` with orientation `orientation`, for the whole movement.
 */
export interface PlantConstraint<J extends string = string> {
  readonly type: 'plant';
  /** The leg, for example `{ start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' }`. */
  readonly chain: TwoBoneChain<J>;
  /**
   * Where the ankle stays: a world position in metres, or `'rest'` for the
   * ankle's world position in the skeleton's rest pose. `'rest'` keeps the
   * movement free of the skeleton's measurements.
   */
  readonly target: Vec3 | 'rest';
  /** The world direction the knee bends towards, for example `{ x: 0, y: 0, z: 1 }`: forward. */
  readonly pole: Vec3;
  /**
   * The ankle's world orientation as Euler angles in degrees, XYZ order, about
   * world axes. Omitted means rest: the foot flat, the toe towards +z.
   */
  readonly orientation?: EulerDeg;
}

/**
 * A constraint a movement can declare. Only `plant` exists now; the union is
 * the place to add more.
 */
export type MovementConstraint<J extends string = string> = PlantConstraint<J>;

// ---------------------------------------------------------------------------
// Steps (decisions 1, 2, 3 and 5 of #19)
// ---------------------------------------------------------------------------

/**
 * How a foot meets the ground: flat on it, on its heel or its ball, or not at
 * all.
 */
export type FootContact = 'flat' | 'heel' | 'ball' | 'air';

/** The sole's contact points in the ankle's frame, metres. Both have the same y. */
export interface Sole {
  readonly heel: Vec3;
  readonly ball: Vec3;
}

/**
 * Where a foot stands: the ankle seen from above when the foot stands flat, in
 * metres, and the heading in degrees. Heading 0 points the toes to +z, a
 * positive heading turns them to +x, for the left and the right foot alike.
 */
export interface FootPlace {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
}

/** The foot stands flat and still until `time`. */
export interface FlatKey {
  readonly time: number;
  readonly contact: 'flat';
}

/**
 * The heel or the ball stays where it is until `time`, while the foot turns
 * and rolls about it.
 */
export interface RollKey {
  readonly time: number;
  readonly contact: 'heel' | 'ball';
  /** Degrees, at `time`. Omitted: the heading the foot has. */
  readonly heading?: number;
  /**
   * Degrees, at `time`; positive lifts the toes. At least 0 on the heel, at most
   * 0 on the ball. Omitted: 0.
   */
  readonly pitch?: number;
}

/** The foot moves through the air, and lands at `time`. */
export interface AirKey {
  readonly time: number;
  readonly contact: 'air';
  /**
   * Where it lands: the ankle seen from above, metres, when the foot is flat
   * there. A foot that lands with a pitch above 0 lands on its heel, and below 0
   * on its ball, with that point where it is when the foot is flat.
   */
  readonly to: { readonly x: number; readonly z: number };
  /** Degrees, at `time`. Omitted: the heading the foot has. */
  readonly heading?: number;
  /** Degrees, at `time`; positive lifts the toes. Omitted: 0. */
  readonly pitch?: number;
  /** How far the ankle rises on the way, metres. Omitted: 0.08. */
  readonly lift?: number;
}

/**
 * What a foot does from the key before, or from time 0, until `time`, in
 * seconds. At `time` the foot is at rest, and in between it eases, so its
 * position and velocity are continuous where the contact changes.
 */
export type FootKey = FlatKey | RollKey | AirKey;

/**
 * What one foot does over the movement (FIGURE-18). The two-bone solver sets
 * the leg so that the ankle follows, and the knee bends towards the foot's
 * heading. After the last key the foot stays as it is.
 *
 * The root has to be low enough for the leg to reach. Otherwise the foot hangs
 * above the ground, and a transition takes it for a foot in the air.
 *
 * Key times are strictly increasing within `(0, duration]`. A `flat` key needs
 * a foot that is flat already, a `heel` key a pitch of at least 0 before and
 * after, a `ball` key one of at most 0. `resolveSteps` (`steps.ts`) refuses
 * other keys with a `RangeError`.
 */
export interface FootSteps<J extends string = string> {
  /** The leg, for example `{ start: 'leftHip', mid: 'leftKnee', end: 'leftAnkle' }`. */
  readonly chain: TwoBoneChain<J>;
  readonly sole: Sole;
  /** Where the foot stands, flat, at time 0. */
  readonly start: FootPlace;
  readonly keys: readonly FootKey[];
}

/**
 * A foot at one moment: the ankle's world position, and how the foot is turned,
 * in degrees. A positive heading turns the toes to +x, a positive pitch lifts
 * them.
 */
export interface Foot {
  readonly ankle: Vec3;
  readonly heading: number;
  readonly pitch: number;
}

/** A foot at one moment, and how it meets the ground. */
export interface FootState extends Foot {
  readonly contact: FootContact;
}

/** One key resolved: what the foot does from `start` to `end`, in seconds. */
export interface FootSpan {
  readonly start: number;
  readonly end: number;
  readonly contact: FootContact;
  /** The foot at `start`. */
  readonly from: Foot;
  /** The foot at `end`. */
  readonly to: Foot;
  /** Metres; 0 unless `contact` is `'air'`. */
  readonly lift: number;
}

// ---------------------------------------------------------------------------
// The movement (decisions 3 and 4)
// ---------------------------------------------------------------------------

/**
 * A movement: data the engine plays, whatever it shows (FIGURE-13).
 *
 * Keyframe times are strictly increasing within `[0, duration]`. A movement
 * that should start and end at rest keys its first keyframe at 0 and its last
 * at `duration`, where every channel's tangent is zero.
 */
export interface Movement<J extends string = string> {
  /** A human-readable name, for example "Wuji to Qi Shi". */
  readonly name: string;
  /** Seconds at speed 1. */
  readonly duration: number;
  readonly keyframes: readonly Keyframe<J>[];
  readonly constraints?: readonly MovementConstraint<J>[];
  /**
   * The feet that step, one entry per foot. They are solved after
   * `constraints`, so an entry replaces a `plant` of the same leg.
   */
  readonly steps?: readonly FootSteps<J>[];
}

// ---------------------------------------------------------------------------
// Interpolation and evaluation (decision 3)
// ---------------------------------------------------------------------------

/** One key of one channel: a time in seconds and a value in degrees or metres, or a weight. */
export interface ChannelKey {
  readonly time: number;
  readonly value: number;
}

/**
 * Evaluates one channel at time `t` in seconds (`interpolate.ts`): a cubic
 * Hermite curve through `keys`, sorted by strictly increasing time.
 *
 * - The tangent at an inner key is monotone, in units per second: zero at a
 *   local extreme or next to an equal key, otherwise the weighted harmonic
 *   mean of the two neighbouring slopes (ADR 0009,
 *   `docs/adr/0009-monotone-keyframe-interpolation.md`). Between two keys the
 *   channel stays within the range of their two values.
 * - The tangent at the first and the last key is zero.
 * - Before the first key the value is the first key's; after the last, the
 *   last key's.
 * - With one key the channel is constant; with none it is 0.
 *
 * Position and velocity are continuous through every key (FIGURE-6).
 */
export type InterpolateChannelFn = (keys: readonly ChannelKey[], t: number) => number;

/**
 * Evaluates a movement at time `t` in seconds (`evaluate.ts`). `t` is clamped
 * to `[0, duration]`. In order, it:
 * 1. interpolates every channel on its own (`InterpolateChannelFn`), the shape of
 *    a hand as one channel for the weight of each shape;
 * 2. clamps the angles to the joint limits (`ClampToLimitsFn`);
 * 3. applies the movement's constraints (`SolveConstraintsFn`);
 * 4. sets the legs of the movement's steps (`solveSteps` in `steps.ts`).
 *
 * Returns a pose with every joint of the skeleton present, and with `hands` only
 * if some keyframe names the shape of a hand. The result depends only on the
 * movement, the skeleton and `t` (FIGURE-11). Throws a `RangeError` if a step key
 * is wrong (FIGURE-18.6).
 */
export type EvaluateFn = <J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  t: number,
) => Pose<J>;

/**
 * Applies each of the movement's `plant` constraints, in order, to `pose`
 * through the two-bone solver (`SolveTwoBoneIkFn`), whose angles are not
 * clamped (`evaluate.ts`). `pose` is not mutated; with no constraint it is
 * returned itself.
 */
export type SolveConstraintsFn = <J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  pose: Pose<J>,
) => Pose<J>;

// ---------------------------------------------------------------------------
// Blending (decisions 4 and 6 of #20)
// ---------------------------------------------------------------------------

/**
 * The pose a fraction `u` of the way from `from` to `to` (`blend.ts`,
 * FIGURE-16). At `u <= 0` or `NaN` it returns `from` itself and at `u >= 1`
 * `to` itself. In between, every root component, Euler angle and weight of a hand
 * shape is `a + (b - a) * (3u^2 - 2u^3)`, then the movement's constraints are solved
 * (`SolveConstraintsFn`); every joint of the skeleton is present, and `hands` if
 * either pose has it. Angles are interpolated per axis, so they stay within the
 * limits the two poses are within. The arguments are not mutated. The movement's
 * `steps` are not solved.
 */
export type BlendPosesFn = <J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  from: Pose<J>,
  to: Pose<J>,
  u: number,
) => Pose<J>;

/**
 * Whether two poses differ (`blend.ts`): a root component by more than 1e-6 m,
 * an angle by more than 1e-4 degrees, or a weight of a hand shape by more than
 * 1e-6. An absent joint counts as angles 0, and absent `hands` as relaxed.
 */
export type PosesDifferFn = <J extends string>(a: Pose<J>, b: Pose<J>) => boolean;

// ---------------------------------------------------------------------------
// Transitions (decisions 6 and 7 of #19)
// ---------------------------------------------------------------------------

/** One step of a transition: one foot goes to another place. */
export interface TransitionStep<J extends string = string> {
  /** The ankle: the `end` of the foot's chain. */
  readonly foot: J;
  /**
   * The foot is off the ground from `start` to `end`, in seconds from the start
   * of the transition. `start` is 0 for a foot that is in the air in the first
   * pose, and `end` the duration for one that is in the last pose.
   */
  readonly start: number;
  readonly end: number;
  readonly from: FootPlace;
  /**
   * The heading turns the short way from the one in `from`, so it can go beyond
   * 180 degrees.
   */
  readonly to: FootPlace;
}

/** The way from one pose to another, planned (FIGURE-19). */
export interface Transition<J extends string = string> {
  /** Seconds; 0 when the poses do not differ. */
  readonly duration: number;
  /** In order of time, one foot at a time; empty when no foot steps. */
  readonly steps: readonly TransitionStep<J>[];
  /**
   * The pose at `t` seconds. At `t <= 0` or `NaN` it is the first pose itself,
   * at `t >= duration` the last one itself. It depends only on `t`.
   */
  poseAt(t: number): Pose<J>;
}

/**
 * Plans the way from `from` to `to`, two poses of `movement` (`transition.ts`).
 * It reads from the poses where the feet of the movement's `steps` stand.
 *
 * - Poses that do not differ (`PosesDifferFn`) take no time.
 * - Where no foot stands elsewhere, the movement has no `steps`, or only the shapes
 *   of the hands differ, it is a blend of 1 s.
 * - Otherwise the figure steps there, one foot at a time.
 *
 * The hands change shape over the whole duration.
 *
 * Works for any two poses, also with a foot in the air, and never refuses them
 * for being far apart. The movement has at most two feet in `steps`, and at most
 * one of them is in the air in a pose. The arguments are not mutated.
 */
export type PlanTransitionFn = <J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  from: Pose<J>,
  to: Pose<J>,
) => Transition<J>;

// ---------------------------------------------------------------------------
// Playback (decision 5)
// ---------------------------------------------------------------------------

/** The playback speeds, slowest first (FIGURE-9.4). */
export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 2] as const;

/** A playback speed: a multiple of real time. */
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

/**
 * The playback state at one moment. A new, frozen object after each change,
 * and the same object until the next change, as `useSyncExternalStore`
 * requires of a snapshot.
 */
export interface PlaybackSnapshot {
  /** Movement time in seconds, within `[0, duration]`. */
  readonly time: number;
  /** The movement's duration in seconds. */
  readonly duration: number;
  readonly speed: PlaybackSpeed;
  readonly playing: boolean;
}

/**
 * The playback state machine (`playback.ts`). Pure: it keeps no clock of its
 * own and schedules nothing; time moves only through `advance`, so a test
 * drives it with a simulated clock.
 *
 * It starts at time 0, speed 1, paused. Every method that changes the state
 * replaces the snapshot and then calls each listener once, synchronously. A
 * call that changes nothing notifies no one.
 *
 * Subscription lives here, not only in the UI's store adapter, so that every
 * change reaches the UI whoever causes it, including `advance` called from
 * the render loop. `ui/playback-store.ts` stays a thin adapter that hands
 * `subscribe` and `getSnapshot` to `useSyncExternalStore`; this layer knows
 * nothing of the UI framework.
 */
export interface Playback<J extends string = string> {
  readonly movement: Movement<J>;

  /** Movement time in seconds, within `[0, duration]`. */
  readonly time: number;
  readonly speed: PlaybackSpeed;
  readonly playing: boolean;

  /**
   * Starts or resumes from the current time. At the end of the movement
   * (`time === duration`) it restarts from 0 and plays (FIGURE-9.6).
   */
  play(): void;
  /** Stops time where it is. */
  pause(): void;
  /** Sets time to 0 and plays (FIGURE-9.3). */
  restart(): void;
  /** Sets the speed; the current time is kept. */
  setSpeed(speed: PlaybackSpeed): void;
  /**
   * Sets time to `t` seconds, clamped to `[0, duration]`. Leaves `playing`
   * as it is: a seek while playing keeps playing (decision 5).
   */
  seek(t: number): void;
  /**
   * Moves time forward by `dtMs` milliseconds of real time times the speed,
   * if playing; does nothing when paused. A negative `dtMs` counts as 0. When
   * time reaches `duration` it stays there and playing stops, also when a
   * seek had already put it at the end. The time reached depends only on the
   * sum of the steps, not on their size, up to floating-point rounding
   * (FIGURE-11).
   */
  advance(dtMs: number): void;

  /** The current snapshot; see `PlaybackSnapshot`. */
  getSnapshot(): PlaybackSnapshot;
  /** Calls `listener` after each change; returns a function that unsubscribes. */
  subscribe(listener: () => void): () => void;
}

/** Creates a playback for any movement (`playback.ts`, FIGURE-13). */
export type CreatePlaybackFn = <J extends string>(movement: Movement<J>) => Playback<J>;
