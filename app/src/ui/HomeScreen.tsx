/**
 * The Home screen at `#/` (SHELL-1 and 9; decisions 9 and 10 of
 * `docs/changes/23-home-progress/design.md`): the next step, the user's
 * progress and the path of the lessons. A completed lesson also links to its
 * movement's player (SHELL-9.4).
 */

import { useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { LESSON_PATH, type PathLesson } from '../lessons/path';
import { progressStore, today } from '../progress/app-progress';
import { practiceMinutes, streak } from '../progress/progress';
import type { Progress } from '../progress/types';

type OpenLesson = PathLesson & { readonly address: string };

const OPEN_LESSONS = LESSON_PATH.filter((lesson): lesson is OpenLesson => lesson.address !== null);

function isCompleted(progress: Progress, lesson: PathLesson): boolean {
  return Object.hasOwn(progress.completed, lesson.number);
}

/** The first open lesson not completed; when all are, the first one, to practise again. */
function NextStep({ progress }: { readonly progress: Progress }) {
  const open = OPEN_LESSONS.find((lesson) => !isCompleted(progress, lesson));
  const lesson = open ?? OPEN_LESSONS[0];
  return (
    <Link className="button-primary" to={lesson.address}>
      {open ? `Start lesson ${lesson.number}` : `Practise lesson ${lesson.number} again`}
    </Link>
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

function PathItem({ lesson, completed }: { lesson: PathLesson; completed: boolean }) {
  const label = `${lesson.number}. ${lesson.name}`;
  return (
    <li>
      {lesson.address === null ? <span>{label}</span> : <Link to={lesson.address}>{label}</Link>}
      {lesson.address === null && <span className="path-status">Coming soon</span>}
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
