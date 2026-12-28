// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { type CameraTurn, createCameraTurn, type Spring, stepSpring } from './camera-turn';

/** `step` of a playing frame without reduced motion, unless `changes` says otherwise. */
function frame(
  turn: CameraTurn,
  asked: number,
  azimuth: number,
  dtMs: number,
  changes: { playing?: boolean; reducedMotion?: boolean } = {},
): number | null {
  return turn.step({ dtMs, asked, azimuth, playing: true, reducedMotion: false, ...changes });
}

/** Worked angles and velocities agree within 1e-6, unless a tolerance is given. */
function expectNear(actual: number | null, expected: number, label = 'angle', within = 1e-6) {
  expect(actual, label).not.toBeNull();
  expect(
    Math.abs((actual as number) - expected),
    `${label}: ${actual}, not ${expected}`,
  ).toBeLessThanOrEqual(within);
}

function expectSpring(actual: Spring, angle: number, velocity: number, label: string): void {
  expectNear(actual.angle, angle, `${label}: angle`);
  expectNear(actual.velocity, velocity, `${label}: velocity`);
}

/** "A" of the test design: a new turn after one second toward 30. */
function turnA(): CameraTurn {
  const turn = createCameraTurn();
  expectNear(frame(turn, 30, 0, 1000), 11.195306, 'A');
  return turn;
}

/** The degrees between two angles, the short way around. */
function around(a: number, b: number): number {
  const difference = (((a - b) % 360) + 360) % 360;
  return Math.min(difference, 360 - difference);
}

/** Feeds a turn the azimuth it last returned, as the view does. */
function follower() {
  const turn = createCameraTurn();
  let azimuth = 0;
  return {
    turn,
    /** One playing frame; what `step` returned, and the azimuth of the view after it. */
    step(asked: number, dtMs: number): { returned: number | null; azimuth: number } {
      const returned = frame(turn, asked, azimuth, dtMs);
      azimuth = returned ?? azimuth;
      return { returned, azimuth };
    },
  };
}

describe('the spring', () => {
  it.each([
    [1 / 60, 0.006941, 0.826889],
    [1, 11.195306, 13.817362],
    [2, 21.978454, 7.531341],
  ])('LESSON-11.1: from rest toward 30, %s s later', (dt, angle, velocity) => {
    expectSpring(stepSpring({ angle: 0, velocity: 0 }, 30, dt), angle, velocity, `dt ${dt}`);
  });

  it('LESSON-11.1: it comes back toward 0, also while still on its way out', () => {
    expectSpring(stepSpring({ angle: 30, velocity: 0 }, 0, 1), 18.804694, -13.817362, 'at rest');
    expectSpring(
      stepSpring({ angle: 11.195306, velocity: 13.817362 }, 0, 1),
      10.783147,
      -6.286021,
      'moving',
    );
  });

  it('LESSON-11.1: it stops at the target rather than pass it, and no time changes nothing', () => {
    expectSpring(stepSpring({ angle: 0, velocity: 100 }, 10, 1), 10, 0, 'fast');
    for (const dt of [0, -1, Number.NaN]) {
      expectSpring(stepSpring({ angle: 0, velocity: 100 }, 10, dt), 0, 100, `dt ${dt}`);
    }
  });
});

describe('the camera turns and comes back', () => {
  it.each([4, 30, 60, 144])('LESSON-11.1: the same at %s frames a second', (rate) => {
    const camera = follower();
    const worked: Record<number, number> = { 6: 29.89183, 7: 18.770859, 10: 1.025132 };
    for (let i = 1; i <= 10 * rate; i += 1) {
      const { azimuth } = camera.step(i <= 6 * rate ? 30 : 0, 1000 / rate);
      expect(azimuth, `frame ${i}`).toBeGreaterThanOrEqual(0);
      expect(azimuth, `frame ${i}`).toBeLessThanOrEqual(30);
      if (i % rate === 0 && worked[i / rate] !== undefined) {
        expectNear(azimuth, worked[i / rate], `at ${i / rate} s`, 1e-5);
      }
    }
  });

  it('LESSON-11.1: a turn to the left comes back through the front', () => {
    const camera = follower();
    expectNear(camera.step(-30, 1000).returned, 348.804694);
    let last = 0;
    for (let i = 1; i <= 600; i += 1) {
      const { returned } = camera.step(0, 1000 / 60);
      expect(returned, `frame ${i}`).not.toBeNull();
      last = returned as number;
      // Towards 360, not the long way around.
      expect(last, `frame ${i}`).toBeGreaterThan(340);
    }
    expect(around(last, 0)).toBeLessThanOrEqual(0.01);
  });

  it('LESSON-11.1: no frame moves the camera by more than 1 degree', () => {
    const camera = follower();
    let previous = 0;
    /** Plays `frames` frames at 60 a second and returns the largest move of one. */
    const play = (asked: number, frames: number): number => {
      let largest = 0;
      for (let i = 0; i < frames; i += 1) {
        const { azimuth } = camera.step(asked, 1000 / 60);
        largest = Math.max(largest, around(azimuth, previous));
        previous = azimuth;
      }
      return largest;
    };

    expect(play(-60, 600)).toBeLessThanOrEqual(1);
    const change = play(60, 600);
    expect(change).toBeGreaterThanOrEqual(0.95);
    expect(change).toBeLessThanOrEqual(0.96);
    // 0.75 s are 45 frames, and 30 s are 40 of them.
    for (let i = 0; i < 40; i += 1) {
      expect(play(i % 2 === 0 ? -60 : 60, 45), `turn ${i}`).toBeLessThanOrEqual(1);
    }
    // The camera is still the lesson's: none of its own moves was read as the user's.
    expect(camera.step(0, 1000).returned).not.toBeNull();
  });

  it('LESSON-11.1: a very long frame arrives at the angle', () => {
    expectNear(frame(createCameraTurn(), 30, 0, 60_000), 30);
  });

  it('LESSON-11.1: nothing moves without time passing or an angle to go to', () => {
    const turn = createCameraTurn();
    for (const dtMs of [0, -5, Number.NaN]) {
      expect(frame(turn, 30, 0, dtMs), `dtMs ${dtMs}`).toBeNull();
    }
    expect(frame(turn, 0, 0, 1000), 'asked 0 at 0').toBeNull();
  });
});

describe('the user goes first', () => {
  it('LESSON-11.2: after stop the lesson turns the camera no more', () => {
    const turn = turnA();
    turn.stop();
    for (const asked of [30, 0, -30]) {
      expect(frame(turn, asked, 11.195306, 1000), `asked ${asked}`).toBeNull();
    }
  });

  it('LESSON-11.2: an azimuth within 0.01 degrees of the one given is not a move', () => {
    for (const azimuth of [0.005, 359.995]) {
      expectNear(frame(createCameraTurn(), 30, azimuth, 1000), 11.195306, `azimuth ${azimuth}`);
    }
  });

  it('LESSON-11.2: an azimuth further off is the move of the user, for good', () => {
    for (const azimuth of [0.02, 359.98, 90]) {
      const turn = createCameraTurn();
      expect(frame(turn, 30, azimuth, 1000), `azimuth ${azimuth}`).toBeNull();
      // Also back where the turn itself stands.
      for (const later of [azimuth, 0, 180]) {
        expect(frame(turn, 30, later, 1000), `${azimuth} then ${later}`).toBeNull();
      }
    }
  });

  it.each([
    ['not playing', { playing: false }],
    ['with reduced motion', { reducedMotion: true }],
  ])('LESSON-11.2: a move %s is seen too, until follow', (_label, changes) => {
    const turn = createCameraTurn();
    expect(frame(turn, 30, 90, 1000, changes)).toBeNull();
    expect(frame(turn, 30, 0, 1000)).toBeNull();
    turn.follow();
    expectNear(frame(turn, 30, 0, 1000), 11.195306, 'after follow');
  });
});

describe('pause and exit', () => {
  it('LESSON-11.3: the camera stands while paused and goes on with its speed', () => {
    const turn = turnA();
    expect(frame(turn, 30, 11.195306, 5000, { playing: false })).toBeNull();
    expectNear(frame(turn, 30, 11.195306, 1000), 21.978454);
  });

  it('LESSON-11.3: exit returns to the front at rest', () => {
    const turn = turnA();
    expect(turn.exit(11.195306)).toBe(0);
    expectNear(frame(turn, 30, 0, 1000), 11.195306);
  });

  it('LESSON-11.3: exit leaves the camera the user took', () => {
    const turn = turnA();
    turn.stop();
    expect(turn.exit(11.195306)).toBeNull();
    expect(frame(turn, 30, 11.195306, 1000)).toBeNull();
  });

  it('LESSON-11.3: exit sees a move that no frame has seen yet', () => {
    const turn = createCameraTurn();
    expect(turn.exit(90)).toBeNull();
    expect(frame(turn, 30, 90, 1000)).toBeNull();
  });
});

describe('reduced motion', () => {
  it('LESSON-11.4: the camera does not turn, and exit still returns to the front', () => {
    const turn = createCameraTurn();
    for (let i = 0; i < 60; i += 1) {
      expect(frame(turn, 30, 0, 1000, { reducedMotion: true }), `frame ${i}`).toBeNull();
    }
    expect(turn.exit(0)).toBe(0);
  });

  it('LESSON-11.4: after it the camera sets off from where it stood, at rest', () => {
    const turn = turnA();
    expect(frame(turn, 30, 11.195306, 1000, { reducedMotion: true })).toBeNull();
    expectNear(frame(turn, 30, 11.195306, 1000), 18.212783);
  });
});
