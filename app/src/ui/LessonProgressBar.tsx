/**
 * The progress bar of the lesson page (LESSON-10; decision 6 of
 * `docs/changes/59-lesson-screen/design.md`): one part for each segment, as wide
 * as the segment is long, and the round beside it. It is no live region, so a
 * screen reader reads it when asked and is not told of each change.
 */

import { lessonProgress } from '../lessons/lesson-progress';
import type { PlannedSpan, SessionSnapshot } from '../lessons/types';

export interface LessonProgressBarProps {
  readonly spans: readonly PlannedSpan[];
  readonly snapshot: SessionSnapshot;
}

export function LessonProgressBar({ spans, snapshot }: LessonProgressBarProps) {
  const { parts, percent, label } = lessonProgress(spans, snapshot);

  return (
    <div className="progress">
      <div
        className="progress-bar"
        role="progressbar"
        aria-label="Lesson progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={snapshot.state === 'completed' ? label : `${label}, ${percent} %`}
      >
        {parts.map(({ seconds, played }, segment) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the segments of a lesson never change.
            key={segment}
            className="progress-part"
            data-played={played.toFixed(3)}
            style={{ flexGrow: seconds }}
          >
            <span className="progress-fill" style={{ transform: `scaleX(${played})` }} />
          </span>
        ))}
      </div>
      {/* The bar's value text says it too. */}
      <span className="progress-label" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}
