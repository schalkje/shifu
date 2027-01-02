/**
 * Transitions: the way from one pose of a movement to another (decisions 6 and 7
 * of `docs/changes/19-stepping/design.md`; FIGURE-19). Where the feet stand in
 * the same places it is a blend of 1 s; where they stand elsewhere the figure
 * steps there, one foot at a time.
 *
 * `planTransition` works in four parts, in the order of this file. It reads the
 * feet from the two poses, chooses the steps, and sets them out in time as
 * phases: before each step the pelvis shifts over the standing foot, then the
 * other foot swings, and a last shift takes the pelvis to its end place. From a
 * long stance the pelvis leans towards the stepping foot, so it does not squat.
 * All of that happens once. `poseAt` only looks up the phase and solves the legs.
 *
 * Units follow `skeleton/types.ts`: metres and degrees, y up, the ground at
 * y = 0; time in seconds. Like `steps.ts`, it works for any skeleton with two
 * feet and any movement, and names no joint and no movement.
 */

import { quatRotate, radToDeg } from '../math/quat';
import { ZERO_VEC3 } from '../math/vec3';
import { forwardKinematics } from '../skeleton/skeleton';
import type { Pose, Skeleton, TwoBoneChain, Vec3, WorldTransforms } from '../skeleton/types';
import { blendPoses, posesDiffer } from './blend';
import { flatFoot, rollFoot, solePoints, solveFoot, swingFoot } from './steps';
import type {
  Foot,
  FootPlace,
  FootSteps,
  Movement,
  PlanTransitionFn,
  Sole,
  Transition,
  TransitionStep,
} from './types';

/** How long a transition without a step lasts, in seconds. */
const BLEND_S = 1;

/** How long the pelvis takes to shift, and a foot to swing, in seconds. */
const SHIFT_S = 0.6;
const SWING_S = 1;
const STEP_S = SHIFT_S + SWING_S;

/** How far the ankle rises in a step, in metres. */
const LIFT_M = 0.05;

/** The pelvis lowers until no ankle is further than this from its hip, in metres. */
const REACH_M = 0.82;

/**
 * Where that would take the pelvis lower than this below its rest height, in
 * metres, it leans towards the foot that steps instead of squatting, at most this
 * far from its place above the standing ankle (FIGURE-19.4).
 */
const DEEPEST_M = 0.15;
const MAX_LEAN_M = 0.2;

/** Feet further apart than this, in metres, are too far for the weight to go back (FIGURE-19.5). */
const LONG_STANCE_M = 0.62;

/** How finely the lean is chosen, in metres. */
const LEAN_STEP_M = 0.01;

/** For a step longer than this, in metres, the heel lifts to this pitch first, in degrees. */
const LONG_STEP_M = 0.3;
const HEEL_LIFT_PITCH_DEG = -20;

/** How far apart the feet may be after a step, in metres. */
const MAX_DISTANCE_M = 0.45;

/** How far the left foot must be to the left of the right one after a step, in metres. */
const MIN_SIDEWAYS_M = 0.08;

/** The sideways distance of the feet on the way, in metres. */
const MIN_WIDTH_M = 0.1;
const MAX_WIDTH_M = 0.2;

/** The most steps for which the search looks. */
const MAX_STEPS = 60;

/** How far each step of a walk goes when the search finds none, in metres. */
const FALLBACK_STEP_M = 0.4;

/** Lengths closer than this, in metres, are the same; so is a height to the ground. */
const LENGTH_TOLERANCE_M = 1e-6;

/** Angles closer than this, in degrees, are the same. */
const ANGLE_TOLERANCE_DEG = 1e-4;

/** Where the toes point in the ankle's frame. */
const FORWARD: Vec3 = { x: 0, y: 0, z: 1 };

/** The eased fraction `3u^2 - 2u^3`: its speed is 0 at 0 and at 1. */
function ease(u: number): number {
  return u * u * (3 - 2 * u);
}

function mix(a: number, b: number, w: number): number {
  return a + (b - a) * w;
}

/** The turn from one heading to another the short way, in degrees within 180. */
function shortTurn(from: number, to: number): number {
  const turn = (to - from) % 360;
  if (turn > 180) {
    return turn - 360;
  }
  return turn < -180 ? turn + 360 : turn;
}

/** The distance between two places or points, seen from above. */
function groundDistance(
  a: { readonly x: number; readonly z: number },
  b: { readonly x: number; readonly z: number },
): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// ---------------------------------------------------------------------------
// Reading the feet
// ---------------------------------------------------------------------------

/** A foot as a pose shows it. */
interface FootReading {
  readonly foot: Foot;
  /** Where it stands, or would when put down flat. */
  readonly place: FootPlace;
  readonly inAir: boolean;
}

/** One foot of the movement, and where it goes. */
interface FootWay<J extends string> {
  readonly chain: TwoBoneChain<J>;
  readonly sole: Sole;
  readonly from: FootReading;
  /** Its heading turns the short way from the one in `from`. */
  readonly to: FootReading;
}

/**
 * The flat foot `flat` tilted to `pitch` on the ground: about its heel with the
 * toes up, about its ball with the toes down.
 */
function tiltFoot(flat: Foot, sole: Sole, pitch: number): Foot {
  if (pitch === 0) {
    return flat;
  }
  return rollFoot(flat, pitch > 0 ? sole.heel : sole.ball, flat.heading, pitch);
}

/** Reads a foot from the world transforms of a pose. */
function readFoot<J extends string>(
  { chain, sole }: FootSteps<J>,
  world: WorldTransforms<J>,
): FootReading {
  const { position, rotation } = world[chain.end];
  const toes = quatRotate(rotation, FORWARD);
  const heading = radToDeg(Math.atan2(toes.x, toes.z));
  const tilt = radToDeg(Math.atan2(toes.y, Math.hypot(toes.x, toes.z)));
  // A flat foot reads as exactly flat, free of the rounding of the pose.
  const pitch = Math.abs(tilt) > ANGLE_TOLERANCE_DEG ? tilt : 0;
  const foot: Foot = { ankle: position, heading, pitch };
  const { heel, ball } = solePoints(foot, sole);
  const { ankle } =
    pitch === 0 ? foot : rollFoot(foot, pitch > 0 ? sole.heel : sole.ball, heading, 0);
  return {
    foot,
    place: { x: ankle.x, z: ankle.z, heading },
    inAir: Math.min(heel.y, ball.y) > LENGTH_TOLERANCE_M,
  };
}

/** The same foot, its heading written as the short turn from `heading`. */
function turnedFrom(reading: FootReading, heading: number): FootReading {
  const near = heading + shortTurn(heading, reading.foot.heading);
  return {
    ...reading,
    foot: { ...reading.foot, heading: near },
    place: { ...reading.place, heading: near },
  };
}

/** Reads each foot of the movement's `steps` from the two poses, in their order. */
function readWays<J extends string>(
  steps: readonly FootSteps<J>[],
  skeleton: Skeleton<J>,
  from: Pose<J>,
  to: Pose<J>,
): readonly FootWay<J>[] {
  const fromWorld = forwardKinematics(skeleton, from);
  const toWorld = forwardKinematics(skeleton, to);
  return steps.map((foot) => {
    const first = readFoot(foot, fromWorld);
    const last = turnedFrom(readFoot(foot, toWorld), first.foot.heading);
    return { chain: foot.chain, sole: foot.sole, from: first, to: last };
  });
}

/** How far a foot goes, in metres. */
function wayLength<J extends string>({ from, to }: FootWay<J>): number {
  return groundDistance(from.place, to.place);
}

/** Whether a foot has to step. One that only tilts at its place does not. */
function hasToStep<J extends string>(way: FootWay<J>): boolean {
  const { from, to } = way;
  return (
    from.inAir ||
    to.inAir ||
    wayLength(way) > LENGTH_TOLERANCE_M ||
    Math.abs(to.place.heading - from.place.heading) > ANGLE_TOLERANCE_DEG
  );
}

// ---------------------------------------------------------------------------
// Choosing the steps
// ---------------------------------------------------------------------------

/** One step: the foot, by its index in the movement's `steps`, and where it goes. */
interface Stride {
  readonly foot: number;
  readonly place: FootPlace;
}

/**
 * `walk`: each step passes the other foot. `side`: one foot goes out and the
 * other closes up beside it.
 */
type Pattern = 'walk' | 'side';

/** How the two feet stand, seen from above. */
interface Stance {
  /** The middle between the feet, and the mean of their headings. */
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  /** How far the left foot is to the left of the right one. */
  readonly sideways: number;
  readonly distance: number;
}

/** The direction to the left, seen from above, of a figure that faces `heading`. */
function leftOf(heading: number): { readonly x: number; readonly z: number } {
  const angle = (heading * Math.PI) / 180;
  return { x: Math.cos(angle), z: -Math.sin(angle) };
}

function stanceOf(left: FootPlace, right: FootPlace): Stance {
  const heading = left.heading + shortTurn(left.heading, right.heading) / 2;
  const side = leftOf(heading);
  return {
    x: (left.x + right.x) / 2,
    z: (left.z + right.z) / 2,
    heading,
    sideways: (left.x - right.x) * side.x + (left.z - right.z) * side.z,
    distance: groundDistance(left, right),
  };
}

/** The foot that takes step `k`, from 1, when the feet take turns from `first`. */
function footOfStep(first: number, k: number): number {
  return k % 2 === 1 ? first : 1 - first;
}

/** The fraction of the way that step `k`, from 1, of `count` steps goes to. */
function fractionOfStep(pattern: Pattern, k: number, count: number): number {
  return pattern === 'walk' ? Math.min(1, k / (count - 1)) : Math.ceil(k / 2) / (count / 2);
}

/** The way of both feet together. */
interface Route<J extends string> {
  readonly ways: readonly FootWay<J>[];
  /** The index of the left foot. */
  readonly left: number;
  /** The index of the foot that has to step first, or -1. */
  readonly starting: number;
  readonly first: Stance;
  readonly last: Stance;
}

/** Where `foot` stands at the fraction `w` of the way: beside the line between the stances. */
function placeAt<J extends string>(route: Route<J>, foot: number, w: number): FootPlace {
  const { ways, left, first, last } = route;
  const { from, to } = ways[foot];
  if (w >= 1) {
    return to.place;
  }
  const sideways = mix(first.sideways, last.sideways, w);
  const width = Math.min(MAX_WIDTH_M, Math.max(MIN_WIDTH_M, sideways));
  const out = foot === left ? width / 2 : -width / 2;
  const side = leftOf(first.heading + shortTurn(first.heading, last.heading) * w);
  return {
    x: mix(first.x, last.x, w) + out * side.x,
    z: mix(first.z, last.z, w) + out * side.z,
    heading: mix(from.place.heading, to.place.heading, w),
  };
}

/** The `count` steps of a pattern when `starter` takes the first. */
function layOut<J extends string>(
  route: Route<J>,
  pattern: Pattern,
  starter: number,
  count: number,
): readonly Stride[] {
  return Array.from({ length: count }, (_, i) => {
    const foot = footOfStep(starter, i + 1);
    return { foot, place: placeAt(route, foot, fractionOfStep(pattern, i + 1, count)) };
  });
}

/**
 * The largest distance between the feet after a step but the last, or undefined
 * when they come too far apart, or too close to crossing.
 */
function widestStance<J extends string>(
  { ways, left, first, last }: Route<J>,
  strides: readonly Stride[],
): number | undefined {
  const minSideways = Math.min(MIN_SIDEWAYS_M, first.sideways, last.sideways);
  const places = ways.map((way) => way.from.place);
  let widest = 0;
  for (const [i, { foot, place }] of strides.slice(0, -1).entries()) {
    places[foot] = place;
    const { distance, sideways } = stanceOf(places[left], places[1 - left]);
    // Beside a stance that is wider than that, the feet may be as far apart.
    const maxDistance = Math.max(
      MAX_DISTANCE_M,
      i === 0 ? first.distance : 0,
      i === strides.length - 2 ? last.distance : 0,
    );
    if (
      distance > maxDistance + LENGTH_TOLERANCE_M ||
      sideways < minSideways - LENGTH_TOLERANCE_M
    ) {
      return undefined;
    }
    widest = Math.max(widest, distance);
  }
  return widest;
}

/**
 * The foot that has to step first, or -1: one in the air, or one on its toes while the
 * pelvis is nearer to the other and the feet are further apart than in a long stance.
 * If the other foot stepped first, the weight would have to go back onto this one, and
 * the figure would squat to reach it (FIGURE-19.5).
 */
function firstFoot<J extends string>(ways: readonly FootWay<J>[], root: Vec3): number {
  const inAir = ways.findIndex((way) => way.from.inAir);
  if (inAir >= 0) {
    return inAir;
  }
  if (groundDistance(ways[0].from.place, ways[1].from.place) <= LONG_STANCE_M) {
    return -1;
  }
  const away = ways.map((way) => groundDistance(way.from.foot.ankle, root));
  return ways.findIndex((way, foot) => way.from.foot.pitch < 0 && away[foot] > away[1 - foot]);
}

/**
 * Whether `starter` can take the first of `count` steps: a foot that has to step first
 * does so, and one that ends in the air goes last.
 */
function canStart<J extends string>(
  { ways, starting }: Route<J>,
  starter: number,
  count: number,
): boolean {
  const ending = ways.findIndex((way) => way.to.inAir);
  return (
    (starting < 0 || starter === starting) && (ending < 0 || footOfStep(starter, count) === ending)
  );
}

/**
 * The steps when both feet have to step: the fewest that keep the feet near and
 * uncrossed, and of those the ones that keep them nearest. On a tie walking goes
 * before side stepping, then the first foot of the movement's `steps`.
 */
function chooseSteps<J extends string>(route: Route<J>): readonly Stride[] {
  for (let count = 2; count <= MAX_STEPS; count += 1) {
    let best: { readonly strides: readonly Stride[]; readonly widest: number } | undefined;
    // Side stepping takes its steps in pairs.
    const patterns: readonly Pattern[] = count % 2 === 0 ? ['walk', 'side'] : ['walk'];
    for (const pattern of patterns) {
      for (const starter of [0, 1].filter((foot) => canStart(route, foot, count))) {
        const strides = layOut(route, pattern, starter, count);
        const widest = widestStance(route, strides);
        if (widest !== undefined && widest < (best?.widest ?? Infinity) - LENGTH_TOLERANCE_M) {
          best = { strides, widest };
        }
      }
    }
    if (best !== undefined) {
      return best.strides;
    }
  }
  return walkAnyway(route);
}

/** The steps when the search finds none, too far or turned too much: a walk, however it stands. */
function walkAnyway<J extends string>(route: Route<J>): readonly Stride[] {
  const [length0, length1] = route.ways.map(wayLength);
  const longest = Math.max(length0, length1) - LENGTH_TOLERANCE_M;
  const count = Math.max(2, Math.ceil(longest / FALLBACK_STEP_M) + 1);
  const furthest = length1 > length0 + LENGTH_TOLERANCE_M ? 1 : 0;
  // The feet in the air can ask for the other foot first, or for one step more.
  const options = [count, count + 1].flatMap((steps) =>
    [furthest, 1 - furthest].map((starter) => ({ starter, steps })),
  );
  const { starter, steps } =
    options.find((option) => canStart(route, option.starter, option.steps)) ?? options[0];
  return layOut(route, 'walk', starter, steps);
}

/** The steps of the feet that have to step, none if no foot has to. */
function planStrides<J extends string>(
  ways: readonly FootWay<J>[],
  skeleton: Skeleton<J>,
  fromRoot: Vec3,
): readonly Stride[] {
  const stepping = [...ways.keys()].filter((foot) => hasToStep(ways[foot]));
  if (stepping.length < 2) {
    return stepping.map((foot) => ({ foot, place: ways[foot].to.place }));
  }
  const restPose: Pose<J> = { root: ZERO_VEC3, rotations: Object.freeze({}) };
  const rest = forwardKinematics(skeleton, restPose);
  const [hip0, hip1] = ways.map((way) => rest[way.chain.start].position.x);
  const left = hip1 > hip0 ? 1 : 0;
  const stance = (places: readonly FootPlace[]): Stance => stanceOf(places[left], places[1 - left]);
  return chooseSteps({
    ways,
    left,
    starting: firstFoot(ways, fromRoot),
    first: stance(ways.map((way) => way.from.place)),
    last: stance(ways.map((way) => way.to.place)),
  });
}

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------

/**
 * What a foot does in a phase. On the ground it stands at the place of `flat`
 * while its pitch eases; in the air it swings, or with the same foot at both ends
 * and no lift hangs still.
 */
type FootMotion =
  | {
      readonly contact: 'ground';
      readonly flat: Foot;
      readonly fromPitch: number;
      readonly toPitch: number;
    }
  | { readonly contact: 'air'; readonly from: Foot; readonly to: Foot; readonly lift: number };

/** A part of a transition, in which the pelvis and the feet go from rest to rest. */
interface Phase {
  readonly start: number;
  readonly end: number;
  readonly fromRoot: Vec3;
  readonly toRoot: Vec3;
  /** In the order of the movement's `steps`. */
  readonly feet: readonly FootMotion[];
}

function onGround(flat: Foot, fromPitch: number, toPitch: number): FootMotion {
  return { contact: 'ground', flat, fromPitch, toPitch };
}

function hanging(foot: Foot): FootMotion {
  return { contact: 'air', from: foot, to: foot, lift: 0 };
}

/** The pitch with which a foot on the ground leaves it, for a step of `length` metres. */
function takeOffPitch(pitch: number, length: number): number {
  // With its toes up, a foot leaves from its heel.
  const liftsHeel = pitch <= 0 && length > LONG_STEP_M + LENGTH_TOLERANCE_M;
  return liftsHeel ? Math.min(pitch, HEEL_LIFT_PITCH_DEG) : pitch;
}

/** The transition's one phase when no foot steps: only tilted feet move. */
function standStill<J extends string>(
  ways: readonly FootWay<J>[],
  fromRoot: Vec3,
  toRoot: Vec3,
): readonly Phase[] {
  const feet = ways.map(({ sole, from, to }) =>
    onGround(flatFoot(from.place, sole), from.foot.pitch, to.foot.pitch),
  );
  return [{ start: 0, end: BLEND_S, fromRoot, toRoot, feet }];
}

/** An ankle, and the hip that has to reach it. */
interface Leg<J extends string> {
  readonly hip: J;
  readonly ankle: Vec3;
}

/**
 * The root at `x` and `z`, as high as the legs allow: with every ankle in `legs`
 * within reach of its hip. `bodies` are the turns of the pelvis to count with, the
 * root at rest.
 */
function highestRoot<J extends string>(
  x: number,
  z: number,
  legs: readonly Leg<J>[],
  bodies: readonly WorldTransforms<J>[],
): Vec3 {
  const heights = bodies.flatMap((body) =>
    legs.map(({ hip, ankle }) => {
      const { position } = body[hip];
      const away = groundDistance({ x: position.x + x, z: position.z + z }, ankle);
      return ankle.y + Math.sqrt(Math.max(0, REACH_M ** 2 - away ** 2)) - position.y;
    }),
  );
  return { x, y: Math.min(...heights), z };
}

/**
 * The root with the pelvis leaning from `over`, its place above the ankle of
 * `standing`, towards the ankle of `stepping`: no further than it takes to stay
 * above `DEEPEST_M`.
 */
function leanTo<J extends string>(
  over: Vec3,
  standing: Leg<J>,
  stepping: Leg<J>,
  body: WorldTransforms<J>,
): Vec3 {
  const apart = groundDistance(standing.ankle, stepping.ankle);
  const furthest = Math.min(MAX_LEAN_M, apart);
  let root = highestRoot(over.x, over.z, [standing, stepping], [body]);
  for (let lean = LEAN_STEP_M; lean <= furthest && root.y < -DEEPEST_M; lean += LEAN_STEP_M) {
    const w = lean / apart;
    const x = over.x + (stepping.ankle.x - standing.ankle.x) * w;
    const z = over.z + (stepping.ankle.z - standing.ankle.z) * w;
    root = highestRoot(x, z, [standing, stepping], [body]);
  }
  return root;
}

/**
 * The phases of a transition that takes the steps `strides`: for each a shift and
 * a swing, then a last shift. `bodyAt` gives the body at a time of the transition,
 * with the root at rest.
 */
function takeSteps<J extends string>(
  skeleton: Skeleton<J>,
  ways: readonly FootWay<J>[],
  strides: readonly Stride[],
  fromRoot: Vec3,
  toRoot: Vec3,
  bodyAt: (t: number) => WorldTransforms<J>,
): readonly Phase[] {
  const phases: Phase[] = [];
  const rest = skeleton.joints[0].offset;
  // From step to step: the flat feet where they stand, their pitch, and the root.
  const flat = ways.map((way) => flatFoot(way.from.place, way.sole));
  let pitches = ways.map((way) => way.from.foot.pitch);
  let root = fromRoot;

  for (const [i, { foot, place }] of strides.entries()) {
    const { chain, sole, from, to } = ways[foot];
    const start = i * STEP_S;
    const leaves = start + SHIFT_S;
    const lands = (i + 1) * STEP_S;

    const inAir = i === 0 && from.inAir;
    const pitch = takeOffPitch(pitches[foot], groundDistance(flat[foot].ankle, place));
    const before = inAir ? from.foot : tiltFoot(flat[foot], sole, pitches[foot]);
    const takeOff = inAir ? from.foot : tiltFoot(flat[foot], sole, pitch);
    const landed = flatFoot(place, sole);
    const landing = i === strides.length - 1 && to.inAir ? to.foot : landed;

    const other = 1 - foot;
    const bodies = [bodyAt(leaves), bodyAt(lands)];
    const [leaving, arriving] = [before, landing].map(({ ankle }) => ({ hip: chain.start, ankle }));
    // The root as the foot leaves and as it lands. Without a foot that stands it
    // keeps its place; otherwise the pelvis is straight above that ankle, at one
    // height, unless it would squat.
    let up: Vec3;
    let down: Vec3;
    if (other >= ways.length) {
      up = down = highestRoot(root.x, root.z, [leaving, arriving], bodies);
    } else {
      const standing = { hip: ways[other].chain.start, ankle: flat[other].ankle };
      const x = standing.ankle.x - rest.x;
      const z = standing.ankle.z - rest.z;
      up = down = highestRoot(x, z, [leaving, arriving, standing], bodies);
      if (up.y < -DEEPEST_M) {
        const over = up;
        up = leanTo(over, standing, leaving, bodies[0]);
        down = leanTo(over, standing, arriving, bodies[1]);
      }
    }

    const ready = inAir ? hanging(from.foot) : onGround(flat[foot], pitches[foot], pitch);
    phases.push({
      start,
      end: leaves,
      fromRoot: root,
      toRoot: up,
      // The standing foot is flat, or before the first step rolls flat.
      feet: ways.map((_, j) => (j === foot ? ready : onGround(flat[j], pitches[j], 0))),
    });
    const swing: FootMotion = { contact: 'air', from: takeOff, to: landing, lift: LIFT_M };
    phases.push({
      start: leaves,
      end: lands,
      fromRoot: up,
      toRoot: down,
      feet: ways.map((_, j) => (j === foot ? swing : onGround(flat[j], 0, 0))),
    });

    flat[foot] = landed;
    pitches = ways.map(() => 0);
    root = down;
  }

  const start = strides.length * STEP_S;
  phases.push({
    start,
    end: start + SHIFT_S,
    fromRoot: root,
    toRoot,
    feet: ways.map(({ to }, j) =>
      to.inAir ? hanging(to.foot) : onGround(flat[j], 0, to.foot.pitch),
    ),
  });
  return phases;
}

/** The steps as the transition reports them. */
function reportSteps<J extends string>(
  ways: readonly FootWay<J>[],
  strides: readonly Stride[],
  duration: number,
): readonly TransitionStep<J>[] {
  const places = ways.map((way) => way.from.place);
  return strides.map(({ foot, place }, i) => {
    const { chain, from, to } = ways[foot];
    const step = {
      foot: chain.end,
      start: i === 0 && from.inAir ? 0 : i * STEP_S + SHIFT_S,
      end: i === strides.length - 1 && to.inAir ? duration : (i + 1) * STEP_S,
      from: places[foot],
      to: place,
    };
    places[foot] = place;
    return step;
  });
}

// ---------------------------------------------------------------------------
// The pose at a time
// ---------------------------------------------------------------------------

/** The foot a fraction `u` of the way through a phase. */
function footIn(motion: FootMotion, sole: Sole, u: number): Foot {
  if (motion.contact === 'air') {
    return swingFoot(motion.from, motion.to, u, motion.lift);
  }
  return tiltFoot(motion.flat, sole, mix(motion.fromPitch, motion.toPitch, ease(u)));
}

/** The root a fraction `u` of the way through a phase. */
function rootIn({ fromRoot, toRoot }: Phase, u: number): Vec3 {
  const w = ease(u);
  return {
    x: mix(fromRoot.x, toRoot.x, w),
    y: mix(fromRoot.y, toRoot.y, w),
    z: mix(fromRoot.z, toRoot.z, w),
  };
}

/** Plans the way from one pose to another (see `PlanTransitionFn` in `types.ts`). */
export const planTransition: PlanTransitionFn = <J extends string>(
  movement: Movement<J>,
  skeleton: Skeleton<J>,
  from: Pose<J>,
  to: Pose<J>,
): Transition<J> => {
  if (!posesDiffer(from, to)) {
    return { duration: 0, steps: [], poseAt: () => to };
  }
  const { steps = [] } = movement;
  // Where only the hands differ the feet stay as they are, also a foot in the air.
  if (steps.length === 0 || !posesDiffer({ ...from, hands: to.hands }, to)) {
    return {
      duration: BLEND_S,
      steps: [],
      poseAt: (t) => blendPoses(movement, skeleton, from, to, t / BLEND_S),
    };
  }

  const ways = readWays(steps, skeleton, from, to);
  const strides = planStrides(ways, skeleton, from.root);
  const duration = strides.length === 0 ? BLEND_S : strides.length * STEP_S + SHIFT_S;

  /** The blend at `t` with its root at `root`: every angle, the hands, and the plants. */
  const bodyAt = (root: Vec3, t: number): Pose<J> =>
    blendPoses(movement, skeleton, { ...from, root }, { ...to, root }, t / duration);
  const phases =
    strides.length === 0
      ? standStill(ways, from.root, to.root)
      : takeSteps(skeleton, ways, strides, from.root, to.root, (t) =>
          forwardKinematics(skeleton, bodyAt(ZERO_VEC3, t)),
        );

  return {
    duration,
    steps: reportSteps(ways, strides, duration),
    poseAt: (t) => {
      if (!(t > 0)) {
        return from;
      }
      const phase = phases.find(({ end }) => t < end);
      if (phase === undefined || t >= duration) {
        return to;
      }
      const u = (t - phase.start) / (phase.end - phase.start);
      let pose = bodyAt(rootIn(phase, u), t);
      for (const [j, { chain, sole }] of ways.entries()) {
        pose = solveFoot(skeleton, pose, chain, footIn(phase.feet[j], sole, u));
      }
      return pose;
    },
  };
};
