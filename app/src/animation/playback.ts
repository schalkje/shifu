/**
 * The playback state machine (decision 5 of
 * `docs/changes/5-stick-plus-figure/design.md`; FIGURE-9, 11 and 13).
 *
 * Movement time is in seconds; only `advance` takes milliseconds of real
 * time. The playback keeps no clock and schedules nothing: the view's render
 * loop calls `advance`. It works for any movement.
 */

import {
  type CreatePlaybackFn,
  type Movement,
  PLAYBACK_SPEEDS,
  type Playback,
  type PlaybackSnapshot,
  type PlaybackSpeed,
} from './types';

/**
 * A time this close below the end, in seconds, counts as the end, so that
 * steps summing to the duration stop playback despite floating-point
 * rounding (FIGURE-9.6). It is far below one frame at any speed.
 */
const END_TOLERANCE = 1e-9;

/** `t` limited to `[0, duration]`. */
function clampTime(t: number, duration: number): number {
  if (t <= 0) {
    return 0;
  }
  return Math.min(t, duration);
}

/**
 * Creates a playback for `movement` (see `Playback` in `types.ts`): time 0,
 * speed 1, paused. Throws a `RangeError` if the duration is not a finite
 * number of seconds of at least 0.
 */
export const createPlayback: CreatePlaybackFn = <J extends string>(
  movement: Movement<J>,
): Playback<J> => {
  const { duration } = movement;
  if (!Number.isFinite(duration) || duration < 0) {
    throw new RangeError(`Movement duration must be finite and at least 0, got ${duration}`);
  }

  let snapshot: PlaybackSnapshot = Object.freeze({
    time: 0,
    duration,
    speed: 1,
    playing: false,
  });
  const listeners = new Set<() => void>();

  /** Replaces the snapshot and notifies, if anything differs. */
  function update(time: number, speed: PlaybackSpeed, playing: boolean): void {
    if (time === snapshot.time && speed === snapshot.speed && playing === snapshot.playing) {
      return;
    }
    snapshot = Object.freeze({ time, duration, speed, playing });
    for (const listener of [...listeners]) {
      listener();
    }
  }

  return {
    movement,
    get time() {
      return snapshot.time;
    },
    get speed() {
      return snapshot.speed;
    },
    get playing() {
      return snapshot.playing;
    },

    play() {
      if (snapshot.time === duration) {
        update(0, snapshot.speed, true);
      } else {
        update(snapshot.time, snapshot.speed, true);
      }
    },

    pause() {
      update(snapshot.time, snapshot.speed, false);
    },

    restart() {
      update(0, snapshot.speed, true);
    },

    setSpeed(speed: PlaybackSpeed) {
      if (!PLAYBACK_SPEEDS.includes(speed)) {
        throw new RangeError(`Unsupported playback speed ${speed}`);
      }
      update(snapshot.time, speed, snapshot.playing);
    },

    seek(t: number) {
      if (Number.isNaN(t)) {
        return;
      }
      update(clampTime(t, duration), snapshot.speed, snapshot.playing);
    },

    advance(dtMs: number) {
      if (!snapshot.playing) {
        return;
      }
      const stepS = dtMs > 0 ? (dtMs / 1000) * snapshot.speed : 0;
      const time = snapshot.time + stepS;
      if (time >= duration - END_TOLERANCE) {
        update(duration, snapshot.speed, false);
      } else {
        update(time, snapshot.speed, true);
      }
    },

    getSnapshot() {
      return snapshot;
    },

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
