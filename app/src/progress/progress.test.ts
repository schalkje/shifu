// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addPractice,
  completeLesson,
  dayOf,
  emptyProgress,
  learnedInARow,
  parseProgress,
  practiceMinutes,
  streak,
} from './progress';
import type { Progress } from './types';

const T = '2028-02-29';

const P = (completed: Record<string, string>, secondsByDay: Record<string, number>): Progress => ({
  version: 1,
  completed,
  secondsByDay,
});

/** Progress with 60 seconds on each of the days. */
const practised = (...days: string[]) => P({}, Object.fromEntries(days.map((day) => [day, 60])));

describe('completing a lesson', () => {
  it('PROGRESS-2.1 a: records the day', () => {
    expect(completeLesson(emptyProgress(), 1, T)).toEqual(P({ '1': T }, {}));
  });

  it('PROGRESS-2.1 b: the first day stays', () => {
    let progress = completeLesson(emptyProgress(), 1, T);
    for (const day of ['2028-03-01', '2028-02-01']) {
      progress = completeLesson(progress, 1, day);
      expect(progress).toEqual(P({ '1': T }, {}));
    }
  });
});

describe('days in a row', () => {
  const t = '2028-03-15';
  const t1 = '2028-03-14';
  const t2 = '2028-03-13';
  const t3 = '2028-03-12';

  it('PROGRESS-3.1 a: counts the days up to today', () => {
    expect(streak(practised(t, t1, t2), t)).toBe(3);
  });

  it('PROGRESS-3.1 b: a day needs 60 seconds', () => {
    expect(streak(P({}, { [t]: 60 }), t)).toBe(1);
    expect(streak(P({}, { [t]: 59 }), t)).toBe(0);
    expect(streak(emptyProgress(), t)).toBe(0);
  });

  it('PROGRESS-3.1 c: stands until the end of a day not practised yet', () => {
    expect(streak(practised(t1, t2), t)).toBe(2);
    expect(streak(P({}, { [t]: 59, [t1]: 60, [t2]: 60 }), t)).toBe(2);
  });

  it('PROGRESS-3.1 d: is over after a missed day', () => {
    expect(streak(practised(t2), t)).toBe(0);
  });

  it('PROGRESS-3.1 e: stops at a gap', () => {
    expect(streak(practised(t, t1, t3), t)).toBe(2);
  });

  it('PROGRESS-3.1 f: a day with a completed lesson counts', () => {
    expect(streak(P({ '1': t }, {}), t)).toBe(1);
    expect(streak(P({ '1': t1 }, { [t]: 60 }), t)).toBe(2);
  });

  it('PROGRESS-3.1 g: the seconds of one day add up', () => {
    const progress = addPractice(addPractice(emptyProgress(), t, 30), t, 30);
    expect(streak(progress, t)).toBe(1);
  });

  it('PROGRESS-3.1 h: days after today are ignored', () => {
    const tomorrow = '2028-03-16';
    expect(streak(P({}, { [tomorrow]: 600 }), t)).toBe(0);
    expect(streak(P({}, { [t]: 60, [tomorrow]: 600 }), t)).toBe(1);
  });

  it('PROGRESS-3.1 i: counts back from today after the clock went back', () => {
    expect(streak(practised(t1, t, '2028-03-16', '2028-03-17'), t)).toBe(2);
  });

  it('PROGRESS-3.1 j: gives the whole minutes of practice', () => {
    const totals = [0, 59, 59.999, 60, 119, 120];
    expect(totals.map((seconds) => practiceMinutes(P({}, { [t]: seconds })))).toEqual([
      0, 0, 0, 1, 1, 2,
    ]);
  });

  it('PROGRESS-3.1 k: adds the seconds of all days, and a completed lesson adds none', () => {
    expect(practiceMinutes(P({}, { [t]: 30, [t1]: 30 }))).toBe(1);
    expect(practiceMinutes(P({ '1': t }, {}))).toBe(0);
  });
});

/** The streak on the last of the days, each with 60 seconds. */
const streakAtLast = (...days: string[]) => streak(practised(...days), days[days.length - 1]);

describe('calendar days', () => {
  const originalZone = process.env.TZ;

  beforeEach(() => {
    process.env.TZ = 'Europe/Amsterdam';
    // A zone that did not take would let the cases below pass for nothing.
    expect(new Date('2026-03-28T23:00:00Z').getHours()).toBe(0);
  });

  afterEach(() => {
    if (originalZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalZone;
    }
  });

  it('PROGRESS-3.2 a: runs across the end of a month', () => {
    expect(streakAtLast('2027-01-31', '2027-02-01')).toBe(2);
  });

  it('PROGRESS-3.2 b: runs across the end of a year', () => {
    expect(streakAtLast('2026-12-31', '2027-01-01')).toBe(2);
  });

  it('PROGRESS-3.2 c: includes 29 February in a leap year', () => {
    expect(streakAtLast('2028-02-28', '2028-02-29', '2028-03-01')).toBe(3);
  });

  it('PROGRESS-3.2 d: is broken by a missed 29 February', () => {
    expect(streakAtLast('2028-02-28', '2028-03-01')).toBe(1);
  });

  it('PROGRESS-3.2 e: goes from 28 February to 1 March in another year', () => {
    expect(streakAtLast('2027-02-28', '2027-03-01')).toBe(2);
  });

  it('PROGRESS-3.2 f: runs across the start of summer time', () => {
    expect(streakAtLast('2026-03-28', '2026-03-29', '2026-03-30')).toBe(3);
  });

  it('PROGRESS-3.2 g: runs across the end of summer time', () => {
    expect(streakAtLast('2026-10-24', '2026-10-25', '2026-10-26')).toBe(3);
  });

  it("PROGRESS-3.2 h: takes the day from the device's time zone", () => {
    const instants = [
      '2026-03-28T23:00:00Z',
      '2026-03-29T22:00:00Z',
      '2026-10-24T22:00:00Z',
      '2026-10-25T22:59:59Z',
      '2026-10-25T23:00:00Z',
    ];
    expect(instants.map((instant) => dayOf(new Date(instant)))).toEqual([
      '2026-03-29',
      '2026-03-30',
      '2026-10-25',
      '2026-10-25',
      '2026-10-26',
    ]);
  });

  it('PROGRESS-3.2 i: writes the local date with two digits for month and day', () => {
    expect(dayOf(new Date(2027, 0, 5))).toBe('2027-01-05');
    expect(dayOf(new Date(2026, 11, 31, 23, 59, 59, 999))).toBe('2026-12-31');
  });
});

/** A valid version 1 text in which the given fields are replaced. */
const version1 = (fields: Record<string, unknown>) => JSON.stringify({ ...P({}, {}), ...fields });

/** A text with one day, whose seconds are written as `json`. */
const secondsText = (json: string) =>
  `{"version":1,"completed":{},"secondsByDay":{"${T}":${json}}}`;

const UNREADABLE: readonly string[] = [
  '',
  'not json',
  '{',
  'null',
  '5',
  '"a"',
  'true',
  '[]',
  '{}',
  version1({ version: '1' }),
  version1({ version: 0 }),
  version1({ version: -1 }),
  '{"version":1}',
  version1({ completed: null }),
  version1({ completed: [] }),
  version1({ completed: { '1': 5 } }),
  version1({ completed: { a: T } }),
  version1({ completed: { '0': T } }),
  version1({ completed: { '01': T } }),
  version1({ completed: { '1': '2027-02-29' } }),
  secondsText('-1'),
  secondsText('"10"'),
  secondsText('null'),
  // Parses to Infinity.
  secondsText('1e999'),
  ...['2028-2-9', '2027-02-29', '2028-13-01', '2028-01-00', 'today'].map((day) =>
    version1({ secondsByDay: { [day]: 60 } }),
  ),
];

describe('a stored text', () => {
  it('PROGRESS-4.2 h: of version 1 is read, without other properties', () => {
    const filled = P({ '1': T }, { [T]: 0, '2028-03-01': 12.5 });
    for (const [text, progress] of [
      [JSON.stringify(P({}, {})), P({}, {})],
      [JSON.stringify(filled), filled],
      [version1({ x: 1 }), P({}, {})],
    ] as const) {
      expect(parseProgress(text)).toStrictEqual({ kind: 'ok', progress });
    }
  });

  it.each(UNREADABLE)('PROGRESS-4.2 i: is unreadable: %j', (text) => {
    expect(parseProgress(text)).toEqual({ kind: 'unreadable' });
  });

  it.each(['{"version":2}', '{"version":99,"x":1}', '{"version":1.5}', version1({ version: 2 })])(
    'PROGRESS-4.3 c: is of a newer version: %j',
    (text) => {
      expect(parseProgress(text)).toEqual({ kind: 'newer' });
    },
  );
});

describe('the lessons learned', () => {
  it.each([
    [[], 0],
    [[1], 1],
    [[1, 2], 2],
    [[2], 0],
    [[1, 3], 1],
    [[1, 2, 3], 2],
  ])('LESSON-14.2 a: with %j completed and 2 open it counts %i', (completed, learned) => {
    const progress = P(Object.fromEntries(completed.map((lesson) => [String(lesson), T])), {});
    expect(learnedInARow(progress, 2)).toBe(learned);
  });
});
