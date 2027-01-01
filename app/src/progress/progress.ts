/**
 * The rules of the progress (decisions 2 to 4 of
 * `docs/changes/23-home-progress/design.md`, PROGRESS-2, 3, 4.2 and 4.3; the
 * details are in "Rules" of its `test-design.md`), and what of it counts as
 * learned for a Flow (`docs/changes/94-learn-and-flow/design.md`).
 *
 * The functions change no input and never read the clock: the day is passed in.
 * `Date.UTC` serves calendar arithmetic only, so that summer time plays no part.
 */

import type { ParsedProgress, Progress } from './types';

/** From this many seconds of practice a day counts for the streak (PROGRESS-3). */
const SECONDS_FOR_A_DAY = 60;

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const LESSON_KEY_PATTERN = /^[1-9][0-9]*$/;

export function emptyProgress(): Progress {
  return { version: 1, completed: {}, secondsByDay: {} };
}

/** `p` with `seconds` more on `day`; `p` itself unless they are finite and above 0. */
export function addPractice(p: Progress, day: string, seconds: number): Progress {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return p;
  }
  const total = (p.secondsByDay[day] ?? 0) + seconds;
  return { ...p, secondsByDay: { ...p.secondsByDay, [day]: total } };
}

/** `p` with `lesson` completed on `day`; `p` itself when it already was: the first day stays. */
export function completeLesson(p: Progress, lesson: number, day: string): Progress {
  if (Object.hasOwn(p.completed, lesson)) {
    return p;
  }
  return { ...p, completed: { ...p.completed, [lesson]: day } };
}

/** How many of the first `open` lessons are completed in a row from lesson 1. */
export function learnedInARow(p: Progress, open: number): number {
  let learned = 0;
  while (learned < open && Object.hasOwn(p.completed, learned + 1)) {
    learned += 1;
  }
  return learned;
}

/** The whole minutes of all practice, rounded down. */
export function practiceMinutes(p: Progress): number {
  const seconds = Object.values(p.secondsByDay).reduce((sum, value) => sum + value, 0);
  return Math.floor(seconds / 60);
}

function formatDay(year: number, month: number, date: number): string {
  const pad = (value: number, length: number) => String(value).padStart(length, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(date, 2)}`;
}

/**
 * The day `offset` days from `day`, which has the form `YYYY-MM-DD`. A date
 * that is not in the calendar rolls over into another day.
 */
function shiftDay(day: string, offset: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, date + offset));
  return formatDay(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

/**
 * The days in a row that count, ending `today`, or yesterday when today does
 * not count yet (PROGRESS-3.1). Days after `today` are never reached.
 */
export function streak(p: Progress, today: string): number {
  const counting = new Set(Object.values(p.completed));
  for (const [day, seconds] of Object.entries(p.secondsByDay)) {
    if (seconds >= SECONDS_FOR_A_DAY) {
      counting.add(day);
    }
  }
  let day = counting.has(today) ? today : shiftDay(today, -1);
  let days = 0;
  while (counting.has(day)) {
    days += 1;
    day = shiftDay(day, -1);
  }
  return days;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether `value` is `YYYY-MM-DD` and exists in the calendar. */
function isDay(value: unknown): value is string {
  return typeof value === 'string' && DAY_PATTERN.test(value) && shiftDay(value, 0) === value;
}

function isCompleted(value: unknown): value is Record<string, string> {
  return (
    isObject(value) &&
    Object.entries(value).every(([lesson, day]) => LESSON_KEY_PATTERN.test(lesson) && isDay(day))
  );
}

function isSecondsByDay(value: unknown): value is Record<string, number> {
  return (
    isObject(value) &&
    Object.entries(value).every(
      ([day, seconds]) =>
        isDay(day) && typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0,
    )
  );
}

/**
 * Reads a stored text. One bad entry makes the whole value unreadable; other
 * properties are dropped. A numeric version above 1 is `newer`, whatever else
 * the value holds (PROGRESS-4.3).
 */
export function parseProgress(text: string): ParsedProgress {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { kind: 'unreadable' };
  }
  if (!isObject(value)) {
    return { kind: 'unreadable' };
  }
  const { version, completed, secondsByDay } = value;
  if (typeof version === 'number' && version > 1) {
    return { kind: 'newer' };
  }
  if (version !== 1 || !isCompleted(completed) || !isSecondsByDay(secondsByDay)) {
    return { kind: 'unreadable' };
  }
  return { kind: 'ok', progress: { version, completed, secondsByDay } };
}

/** The day of `date` in the device's own time zone. */
export function dayOf(date: Date): string {
  return formatDay(date.getFullYear(), date.getMonth() + 1, date.getDate());
}
