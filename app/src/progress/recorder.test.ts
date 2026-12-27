// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createRecorder } from './recorder';

/** A recorder on a fake store that logs what it is asked to do. */
function setup() {
  const calls: string[] = [];
  const recorder = createRecorder({
    addPractice: (seconds) => {
      calls.push(`add ${seconds}`);
    },
    completeLesson: (lesson) => {
      calls.push(`complete ${lesson}`);
    },
  });
  /** The calls since the last `take`. */
  const take = () => calls.splice(0);
  return { recorder, take };
}

describe('the recorder', () => {
  it('PROGRESS-1.1 a: writes once ten seconds have been played', () => {
    const { recorder, take } = setup();
    for (let i = 0; i < 39; i += 1) {
      recorder.played(250);
    }
    expect(take()).toEqual([]);
    recorder.played(250);
    expect(take()).toEqual(['add 10']);
  });

  it('PROGRESS-1.1 b: ignores time that is not finite or not above 0', () => {
    const { recorder, take } = setup();
    for (const ms of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, 1000]) {
      recorder.played(ms);
    }
    recorder.flush();
    expect(take()).toEqual(['add 1']);
  });

  it('PROGRESS-1.2 a: flush writes the whole seconds and keeps the rest', () => {
    const { recorder, take } = setup();
    recorder.played(1600);
    recorder.flush();
    expect(take()).toEqual(['add 1']);
    recorder.flush();
    expect(take()).toEqual([]);
    recorder.played(400);
    recorder.flush();
    expect(take()).toEqual(['add 1']);
  });

  it('PROGRESS-1.2 b: flush below one second writes nothing', () => {
    const { recorder, take } = setup();
    recorder.flush();
    expect(take()).toEqual([]);
    recorder.played(999);
    recorder.flush();
    expect(take()).toEqual([]);
    recorder.played(1);
    recorder.flush();
    expect(take()).toEqual(['add 1']);
  });

  it('PROGRESS-1.2 c: the half second left by an automatic write is kept', () => {
    const { recorder, take } = setup();
    recorder.played(10500);
    expect(take()).toEqual(['add 10']);
    recorder.flush();
    expect(take()).toEqual([]);
    recorder.played(500);
    recorder.flush();
    expect(take()).toEqual(['add 1']);
  });

  it('PROGRESS-1.2 d: writes every ten seconds and the rest at flush', () => {
    const { recorder, take } = setup();
    for (let i = 0; i < 100; i += 1) {
      recorder.played(250);
    }
    recorder.flush();
    recorder.flush();
    expect(take()).toEqual(['add 10', 'add 10', 'add 5']);
  });

  it('PROGRESS-2.1 c: completing writes the played time first, then the lesson', () => {
    const { recorder, take } = setup();
    recorder.played(3200);
    recorder.completed(1);
    expect(take()).toEqual(['add 3', 'complete 1']);
    recorder.completed(1);
    expect(take()).toEqual(['complete 1']);
  });
});
