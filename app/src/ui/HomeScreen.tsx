/**
 * The Home screen at `#/` (SHELL-1 and 9; decisions 9 and 10 of
 * `docs/changes/23-home-progress/design.md`): the next step, the user's
 * progress and the path of the lessons. A completed lesson also links to its
 * movement's player (SHELL-9.4).
 *
 * A lesson with content offers Learn and Flow, and the main Flow stands beside the
 * next step once lesson 1 is completed (SHELL-9.5 and 9.6; decisions 9 and 11 of
 * `docs/changes/94-learn-and-flow/design.md`).
 */

import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { LESSON_PATH, type PathLesson } from '../lessons/path';
import { progressStore, today } from '../progress/app-progress';
import { learnedInARow, practiceMinutes, streak } from '../progress/progress';
import type { Progress } from '../progress/types';

type OpenLesson = PathLesson & { readonly address: string };

function isOpen(lesson: PathLesson): lesson is OpenLesson {
  return lesson.address !== null;
}

const OPEN_LESSONS = LESSON_PATH.filter(isOpen);

function isCompleted(progress: Progress, lesson: PathLesson): boolean {
  return Object.hasOwn(progress.completed, lesson.number);
}

/**
 * Learn of the first open lesson not completed, with the main Flow beside it once
 * there is one; when all are completed, the main Flow alone.
 */
function NextStep({ progress }: { readonly progress: Progress }) {
  const open = OPEN_LESSONS.find((lesson) => !isCompleted(progress, lesson));
  const hasFlow = learnedInARow(progress, OPEN_LESSONS.length) > 0;
  return (
    <div className="next-step">
      {open && (
        <Link className="button-primary" to={open.address}>
          {`Start lesson ${open.number}`}
        </Link>
      )}
      {hasFlow && (
        <Link className={open ? 'button-secondary' : 'button-primary'} to="/flow">
          Flow
        </Link>
      )}
    </div>
  );
}

/** The minutes practised and the days in a row; nothing before there is something to show. */
function ProgressLine({ progress }: { readonly progress: Progress }) {
  const practised =
    Object.values(progress.secondsByDay).some((seconds) => seconds > 0) ||
    Object.keys(progress.completed).length > 0;
  if (!practised) {
    return null;
  }
  const minutes = practiceMinutes(progress);
  const days = streak(progress, today());
  return (
    <p className="home-progress">
      <span>
        {minutes === 0
          ? 'Less than a minute practised'
          : `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} practised`}
      </span>
      {days > 0 && <span>{`${days} ${days === 1 ? 'day' : 'days'} in a row`}</span>}
    </p>
  );
}

/**
 * The name, Learn and Flow of one lesson, and how many times the Flow goes, which is
 * not stored. The name opens Learn until the lesson is completed, then its Flow. The
 * accessible names say which lesson, so that a screen reader tells them apart.
 */
function LessonLinks({ lesson, completed }: { lesson: OpenLesson; completed: boolean }) {
  const [times, setTimes] = useState('3');
  const flow = `/flow/${lesson.number}?times=${times}`;
  return (
    <>
      <Link to={completed ? flow : lesson.address}>{`${lesson.number}. ${lesson.name}`}</Link>
      <span className="path-modes">
        <Link to={lesson.address} aria-label={`Learn lesson ${lesson.number}`}>
          Learn
        </Link>
        <Link to={flow} aria-label={`Flow of lesson ${lesson.number}`}>
          Flow
        </Link>
        <select
          aria-label={`Times for the Flow of lesson ${lesson.number}`}
          value={times}
          onChange={(event) => setTimes(event.target.value)}
        >
          <option value="1">1 time</option>
          <option value="2">2 times</option>
          <option value="3">3 times</option>
        </select>
      </span>
    </>
  );
}

function PathItem({ lesson, completed }: { lesson: PathLesson; completed: boolean }) {
  return (
    <li>
      {isOpen(lesson) ? (
        <LessonLinks lesson={lesson} completed={completed} />
      ) : (
        <>
          <span>{`${lesson.number}. ${lesson.name}`}</span>
          <span className="path-status">Coming soon</span>
        </>
      )}
      {completed && (
        <span className="path-status path-completed">
          <span aria-hidden="true">✓</span>
          <span>Completed</span>
        </span>
      )}
      {completed && lesson.movement !== null && (
        <Link className="path-movement" to={lesson.movement}>
          Study the movement
        </Link>
      )}
    </li>
  );
}

export function HomeScreen() {
  const progress = useSyncExternalStore(progressStore.subscribe, progressStore.getSnapshot);

  return (
    <main className="home" tabIndex={-1}>
      <header>
        <h1>Shifu</h1>
        <p>Learn Tai Chi by following a calm figure, one movement at a time.</p>
      </header>
      <NextStep progress={progress} />
      <ProgressLine progress={progress} />
      <section className="path">
        <h2>Yang 24</h2>
        <ol>
          {LESSON_PATH.map((lesson) => (
            <PathItem
              key={lesson.number}
              lesson={lesson}
              completed={isCompleted(progress, lesson)}
            />
          ))}
        </ol>
      </section>
    </main>
  );
}
