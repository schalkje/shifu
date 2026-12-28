// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TEST_PLANTED } from '../movements/test-planted';
import { TEST_WAVE } from '../movements/test-wave';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import { maxPoseDifference } from '../testing/helpers';
import { evaluate } from './evaluate';
import { createPlayback } from './playback';
import { type Movement, PLAYBACK_SPEEDS, type PlaybackSpeed } from './types';

type J = StickPlusJointName;

const SKELETON = STICK_PLUS_SKELETON;
const MOVEMENTS: [string, Movement<J>][] = [
  ['the planted test movement', TEST_PLANTED],
  ['Test wave', TEST_WAVE],
];

/** Counts listener calls. */
function counter() {
  const state = { calls: 0 };
  const listener = () => {
    state.calls += 1;
  };
  return { state, listener };
}

/** Plays `count` frames of `stepMs` at `speed` and returns the playback. */
function run(movement: Movement<J>, stepMs: number, count: number, speed: PlaybackSpeed = 1) {
  const playback = createPlayback(movement);
  playback.setSpeed(speed);
  playback.play();
  for (let i = 0; i < count; i += 1) {
    playback.advance(stepMs);
  }
  return playback;
}

describe('playback state', () => {
  it('FIGURE-9.1: a new playback is paused at 0, speed 1, with a frozen snapshot', () => {
    const playback = createPlayback(TEST_WAVE);
    const snapshot = playback.getSnapshot();
    expect(snapshot).toEqual({ time: 0, duration: 4, speed: 1, playing: false });
    expect(Object.isFrozen(snapshot)).toBe(true);
  });

  it('FIGURE-9.1: play then advance(500) gives time 0.5, playing, one listener call for each', () => {
    const playback = createPlayback(TEST_WAVE);
    const { state, listener } = counter();
    playback.subscribe(listener);
    playback.play();
    expect(state.calls).toBe(1);
    playback.advance(500);
    expect(state.calls).toBe(2);
    expect(playback.time).toBe(0.5);
    expect(playback.playing).toBe(true);
  });

  it('FIGURE-9.1: calls that change nothing call no listener and keep the snapshot', () => {
    const playback = createPlayback(TEST_WAVE);
    const { state, listener } = counter();
    playback.subscribe(listener);
    const first = playback.getSnapshot();
    playback.pause();
    playback.seek(0);
    playback.setSpeed(1);
    playback.advance(0);
    playback.advance(100); // paused: time does not move
    expect(state.calls).toBe(0);
    expect(playback.getSnapshot()).toBe(first);

    playback.play();
    expect(state.calls).toBe(1);
    const playing = playback.getSnapshot();
    playback.advance(0);
    playback.advance(-5);
    playback.seek(0);
    playback.play();
    expect(state.calls).toBe(1);
    expect(playback.getSnapshot()).toBe(playing);
  });

  it('FIGURE-9.1: the snapshot is stable until a change, then a new frozen object; unsubscribe works', () => {
    const playback = createPlayback(TEST_WAVE);
    const { state, listener } = counter();
    const unsubscribe = playback.subscribe(listener);
    playback.play();
    const a = playback.getSnapshot();
    expect(playback.getSnapshot()).toBe(a);
    playback.advance(100);
    const b = playback.getSnapshot();
    expect(b).not.toBe(a);
    expect(Object.isFrozen(b)).toBe(true);
    expect(b.time).toBeCloseTo(0.1, 12);
    expect(state.calls).toBe(2);
    unsubscribe();
    playback.advance(100);
    expect(state.calls).toBe(2);
  });

  it('FIGURE-9.1: seek clamps to the movement and does not change the playing state', () => {
    const playback = createPlayback(TEST_WAVE);
    playback.seek(-3);
    expect(playback.time).toBe(0);
    playback.seek(99);
    expect(playback.time).toBe(4);
    expect(playback.playing).toBe(false);
    playback.restart();
    playback.seek(-3);
    expect(playback.time).toBe(0);
    expect(playback.playing).toBe(true);
    playback.seek(99);
    expect(playback.time).toBe(4);
    expect(playback.playing).toBe(true);
    const { state, listener } = counter();
    playback.subscribe(listener);
    playback.seek(Number.NaN);
    expect(state.calls).toBe(0);
    expect(playback.time).toBe(4);
  });

  it('FIGURE-9.2: pausing holds the time and resuming continues from it', () => {
    const playback = createPlayback(TEST_WAVE);
    playback.play();
    playback.advance(1000);
    playback.pause();
    expect(playback.time).toBe(1);
    playback.advance(1000);
    expect(playback.time).toBe(1);
    playback.play();
    playback.advance(500);
    expect(playback.time).toBe(1.5);
  });

  it('FIGURE-9.3: restart from the middle plays from exactly 0 with one listener call', () => {
    const playback = createPlayback(TEST_WAVE);
    playback.seek(3);
    const { state, listener } = counter();
    playback.subscribe(listener);
    playback.restart();
    expect(playback.time).toBe(0);
    expect(playback.playing).toBe(true);
    expect(state.calls).toBe(1);
  });

  it('FIGURE-9.3: restart at the end, while playing and while paused always plays from 0', () => {
    const playback = createPlayback(TEST_WAVE);
    playback.seek(4);
    playback.restart();
    expect([playback.time, playback.playing]).toEqual([0, true]);
    playback.advance(700);
    playback.restart();
    expect([playback.time, playback.playing]).toEqual([0, true]);
    playback.advance(700);
    playback.pause();
    playback.restart();
    expect([playback.time, playback.playing]).toEqual([0, true]);
  });
});

describe('FIGURE-9.4 speed', () => {
  it.each(PLAYBACK_SPEEDS)(
    'FIGURE-9.4: 60 frames of 1000 / 60 ms at speed %s advance by that many seconds',
    (speed) => {
      const playback = run(TEST_PLANTED, 1000 / 60, 60, speed);
      expect(Math.abs(playback.time - speed)).toBeLessThanOrEqual(1e-9);
      expect(playback.speed).toBe(speed);
    },
  );

  it('FIGURE-9.4: the speed applies from the change on and the time is kept', () => {
    const playback = createPlayback(TEST_PLANTED);
    playback.play();
    playback.advance(1000);
    playback.setSpeed(0.5);
    expect(playback.time).toBe(1);
    playback.advance(1000);
    expect(Math.abs(playback.time - 1.5)).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-9.4: 30, 144 and one step reach the same time at speed 0.5', () => {
    for (const [stepMs, count] of [
      [1000 / 30, 30],
      [1000 / 144, 144],
      [1000, 1],
    ] as const) {
      const playback = run(TEST_PLANTED, stepMs, count, 0.5);
      expect(Math.abs(playback.time - 0.5)).toBeLessThanOrEqual(1e-9);
    }
  });

  it('FIGURE-9.4: a paused playback and a zero or negative step do not move the time', () => {
    const playback = createPlayback(TEST_PLANTED);
    playback.advance(1000);
    expect(playback.time).toBe(0);
    playback.play();
    playback.advance(-1000);
    playback.advance(0);
    expect(playback.time).toBe(0);
  });

  it('FIGURE-9.4: a speed outside the choices throws a RangeError', () => {
    const playback = createPlayback(TEST_PLANTED);
    expect(() => playback.setSpeed(3 as PlaybackSpeed)).toThrow(RangeError);
    expect(() => playback.setSpeed(0 as PlaybackSpeed)).toThrow(RangeError);
    expect(playback.speed).toBe(1);
  });
});

describe.each(MOVEMENTS)('FIGURE-9.6 end of the movement: %s', (_name, movement) => {
  const D = movement.duration;

  it('FIGURE-9.6: playing frame by frame ends at exactly the duration, stopped', () => {
    const playback = createPlayback(movement);
    playback.play();
    let frames = 0;
    while (playback.playing) {
      playback.advance(1000 / 60);
      frames += 1;
      expect(frames).toBeLessThan(100000);
    }
    expect(frames).toBeGreaterThan((D * 60) / 2);
    expect(playback.time).toBe(D);
    expect(playback.playing).toBe(false);
    playback.advance(500);
    expect(playback.time).toBe(D);
    expect(playback.playing).toBe(false);
    expect(evaluate(movement, SKELETON, playback.time)).toEqual(evaluate(movement, SKELETON, D));
  });

  it('FIGURE-9.6: play at the end restarts from 0', () => {
    const playback = createPlayback(movement);
    playback.seek(D);
    playback.play();
    expect(playback.time).toBe(0);
    expect(playback.playing).toBe(true);
  });

  it('FIGURE-9.6: one millisecond before the end still plays, the last millisecond stops', () => {
    const playback = createPlayback(movement);
    playback.play();
    playback.advance(1000 * D - 1);
    expect(playback.playing).toBe(true);
    expect(playback.time).toBeLessThan(D);
    playback.advance(1);
    expect(Math.abs(playback.time - D)).toBeLessThanOrEqual(1e-9);
    expect(playback.playing).toBe(false);
  });

  it('FIGURE-9.6: a huge step clamps to the duration', () => {
    const playback = createPlayback(movement);
    playback.play();
    playback.advance(10 * 1000 * D);
    expect(playback.time).toBe(D);
    expect(playback.playing).toBe(false);
  });

  it('FIGURE-9.6: a seek to the end while playing ends playback at the next advance', () => {
    const playback = createPlayback(movement);
    playback.play();
    playback.seek(D);
    expect(playback.playing).toBe(true);
    playback.advance(1);
    expect(playback.time).toBe(D);
    expect(playback.playing).toBe(false);
  });

  it('FIGURE-9.6: a seek to the end while paused then play restarts from 0', () => {
    const playback = createPlayback(movement);
    playback.seek(D);
    playback.play();
    expect([playback.time, playback.playing]).toEqual([0, true]);
  });

  it('FIGURE-9.6: a seek to the end while paused then advance changes nothing and calls no listener', () => {
    const playback = createPlayback(movement);
    playback.seek(D);
    const { state, listener } = counter();
    playback.subscribe(listener);
    playback.advance(100);
    expect(playback.time).toBe(D);
    expect(playback.playing).toBe(false);
    expect(state.calls).toBe(0);
  });
});

describe.each(MOVEMENTS)('FIGURE-11.1 same pose at any frame rate: %s', (_name, movement) => {
  const poseAfter = (stepMs: number, count: number, speed: PlaybackSpeed = 1) => {
    const playback = run(movement, stepMs, count, speed);
    return { time: playback.time, pose: evaluate(movement, SKELETON, playback.time) };
  };

  /** The step sizes of 30, 60 and 144 frames per second that sum to `totalMs`. */
  const steps = (totalMs: number) =>
    [
      [1000 / 30, Math.round((totalMs * 30) / 1000)],
      [1000 / 60, Math.round((totalMs * 60) / 1000)],
      [1000 / 144, Math.round((totalMs * 144) / 1000)],
    ] as const;

  const totals = movement === TEST_WAVE ? [3000, 1500] : [3000, 6000, 9000];

  it.each(totals)('FIGURE-11.1: 30, 60 and 144 Hz agree after %s ms', (totalMs) => {
    const results = steps(totalMs).map(([stepMs, count]) => poseAfter(stepMs, count));
    expect(results.length).toBe(3);
    for (const r of results) {
      expect(Math.abs(r.time - totalMs / 1000)).toBeLessThanOrEqual(1e-9);
      expect(r.time).toBeLessThan(movement.duration);
    }
    for (const [i, j] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      expect(Math.abs(results[i].time - results[j].time)).toBeLessThanOrEqual(1e-9);
      expect(maxPoseDifference(results[i].pose, results[j].pose)).toBeLessThanOrEqual(1e-9);
    }
  });

  it('FIGURE-11.1: an irregular sequence of steps gives the same pose as 60 Hz', () => {
    const pattern = [16, 17, 33, 5, 8, 250, 1, 99];
    const playback = createPlayback(movement);
    playback.play();
    let sum = 0;
    let calls = 0;
    for (let i = 0; sum < 3000; i += 1) {
      const step = Math.min(pattern[i % pattern.length], 3000 - sum);
      playback.advance(step);
      sum += step;
      calls += 1;
    }
    expect(calls).toBeGreaterThan(20);
    expect(sum).toBe(3000);
    const reference = poseAfter(1000 / 60, 180);
    expect(Math.abs(playback.time - reference.time)).toBeLessThanOrEqual(1e-9);
    expect(
      maxPoseDifference(evaluate(movement, SKELETON, playback.time), reference.pose),
    ).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-11.1: advancing and seeking to the same time give the same pose', () => {
    const advanced = poseAfter(1000 / 60, 180);
    const playback = createPlayback(movement);
    playback.seek(3);
    expect(Math.abs(playback.time - advanced.time)).toBeLessThanOrEqual(1e-9);
    expect(
      maxPoseDifference(evaluate(movement, SKELETON, playback.time), advanced.pose),
    ).toBeLessThanOrEqual(1e-9);
  });

  it('FIGURE-11.1: half speed for twice as long reaches the time of normal speed', () => {
    const half = run(movement, 1000 / 60, 180, 0.5);
    const normal = run(movement, 1000 / 60, 90, 1);
    expect(Math.abs(half.time - normal.time)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(half.time - 1.5)).toBeLessThanOrEqual(1e-9);
  });
});

describe('FIGURE-13.1 a second movement plays', () => {
  it('FIGURE-13.1: the test wave plays, scrubs, stops at the end and restarts', () => {
    const playback = createPlayback(TEST_WAVE);
    playback.play();
    playback.advance(1000);
    expect(playback.time).toBe(1);
    playback.seek(2.5);
    expect(playback.time).toBe(2.5);
    expect(playback.playing).toBe(true);
    playback.advance(10000);
    expect(playback.time).toBe(4);
    expect(playback.playing).toBe(false);
    expect(evaluate(TEST_WAVE, SKELETON, playback.time)).toEqual(evaluate(TEST_WAVE, SKELETON, 4));
    playback.play();
    expect(playback.time).toBe(0);
    expect(playback.playing).toBe(true);
  });
});
