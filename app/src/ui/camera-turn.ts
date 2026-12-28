/**
 * How the camera follows the angle a lesson asks for (LESSON-11; decisions 3 to
 * 5 of `docs/changes/59-lesson-screen/design.md`, the rules in
 * "ui/camera-turn.ts" of its `test-design.md`). It holds the state of the
 * turning and gives the azimuth of each frame; the screen moves the view. No
 * DOM, no Three.js and no React.
 *
 * The camera follows like a critically damped spring, so it turns smoothly and
 * never passes the angle. The user's own move of the camera ends the following,
 * until Follow me. The buttons and the slider say so themselves; a drag is seen
 * as an azimuth that is not the last one given.
 *
 * Angles are in degrees. The spring's is signed and not wrapped, so that a turn
 * to the left and back does not go around the figure.
 */

/** How fast the camera follows, per second. */
export const TURN_RATE = 1.3;

/** An azimuth further than this from the one given, in degrees, is the user's. */
const MOVED_BY_USER = 0.01;

export interface Spring {
  readonly angle: number;
  /** Degrees per second. */
  readonly velocity: number;
}

const FRONT_AT_REST: Spring = { angle: 0, velocity: 0 };

/**
 * The spring `dtSeconds` later. The exact solution, not a numerical step, so that
 * the motion does not depend on the frame rate.
 */
export function stepSpring(spring: Spring, target: number, dtSeconds: number): Spring {
  if (!(dtSeconds > 0)) {
    return spring;
  }
  const { velocity } = spring;
  const offset = spring.angle - target;
  const drift = velocity + TURN_RATE * offset;
  const decay = Math.exp(-TURN_RATE * dtSeconds);
  const nextOffset = (offset + drift * dtSeconds) * decay;
  // Only a spring that already moves can pass the target, when that changes.
  if (offset * nextOffset < 0) {
    return { angle: target, velocity: 0 };
  }
  return {
    angle: target + nextOffset,
    velocity: (velocity - TURN_RATE * drift * dtSeconds) * decay,
  };
}

export interface TurnFrame {
  readonly dtMs: number;
  /** The angle the lesson asks for now. */
  readonly asked: number;
  /** Where the view's camera is, in `[0, 360)`. */
  readonly azimuth: number;
  readonly reducedMotion: boolean;
  readonly playing: boolean;
}

export interface CameraTurn {
  /** The azimuth to give the view, in `[0, 360)`, or `null` to leave the camera. */
  step(frame: TurnFrame): number | null;
  /** The user takes over: Rotation, Front, Side or Rear. */
  stop(): void;
  /** Follow me: turns again, from the front at rest. */
  follow(): void;
  /** Exit, with the view's azimuth: 0 to set at once, or `null` if the user moved the camera. */
  exit(azimuth: number): number | null;
}

/** The angle in `[0, 360)`, as the view gives it. */
function toAzimuth(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/** The degrees between two angles, the short way around. */
function distance(a: number, b: number): number {
  const around = toAzimuth(a - b);
  return Math.min(around, 360 - around);
}

/** Follows from the start, with the camera at the front and at rest. */
export function createCameraTurn(): CameraTurn {
  let following = true;
  let spring = FRONT_AT_REST;

  /** Whether the lesson still turns the camera, now that it is at `azimuth`. */
  const stillFollowing = (azimuth: number): boolean => {
    if (following && distance(azimuth, spring.angle) > MOVED_BY_USER) {
      following = false;
    }
    return following;
  };

  return {
    step({ dtMs, asked, azimuth, reducedMotion, playing }) {
      // First, so that a drag while paused is seen too.
      if (!stillFollowing(azimuth)) {
        return null;
      }
      if (reducedMotion) {
        // Where the preference ends, the camera sets off from rest.
        spring = { angle: spring.angle, velocity: 0 };
        return null;
      }
      if (!playing) {
        return null;
      }
      const before = spring.angle;
      spring = stepSpring(spring, asked, dtMs / 1000);
      return spring.angle === before ? null : toAzimuth(spring.angle);
    },
    stop() {
      following = false;
    },
    follow() {
      following = true;
      spring = FRONT_AT_REST;
    },
    exit(azimuth) {
      if (!stillFollowing(azimuth)) {
        return null;
      }
      spring = FRONT_AT_REST;
      return 0;
    },
  };
}
