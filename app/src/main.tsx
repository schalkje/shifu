import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { evaluate } from './animation/evaluate';
import { createPlayback } from './animation/playback';
import { SAMPLE_LESSON } from './lessons/sample-lesson';
import { createSession } from './lessons/session';
import { WUJI_QISHI } from './movements/wuji-qishi';
import type { View } from './render/types';
import { createView } from './render/view';
import { forwardKinematics } from './skeleton/skeleton';
import { STICK_PLUS_SKELETON } from './skeleton/stickplus';
import type { Pose, StickPlusJointName } from './skeleton/types';
import type { CameraControlsProps } from './ui/CameraControls';
import { Controls } from './ui/Controls';
import { LessonControls } from './ui/LessonControls';
import { createPlaybackStore, createValueStore } from './ui/playback-store';

/** What differs between the two pages; the canvas and the view are shared. */
interface Page {
  /** Advances the page's clock by a frame's step and returns the pose to draw. */
  step(dtMs: number): Pose<StickPlusJointName>;
  /** Connects the page to the view and returns its controls. */
  start(view: View, camera: CameraControlsProps): ReactNode;
}

/** `/`: plays the sample lesson from the start (LESSON-9). */
function lessonPage(): Page {
  const session = createSession(SAMPLE_LESSON, STICK_PLUS_SKELETON);
  return {
    step(dtMs) {
      session.advance(dtMs);
      return session.getPose();
    },
    start(view, camera) {
      // The frames are the session's clock, so the loop runs while it plays.
      session.subscribe(() => {
        view.setAnimating(session.getSnapshot().state === 'playing');
        view.requestFrame();
      });
      session.play();
      return <LessonControls session={session} {...camera} />;
    },
  };
}

/** `/?player`: the movement player, which starts paused. */
function playerPage(): Page {
  const playback = createPlayback(WUJI_QISHI);
  const playbackStore = createPlaybackStore(playback);
  return {
    step(dtMs) {
      if (playback.playing) {
        playback.advance(dtMs);
      }
      return evaluate(WUJI_QISHI, STICK_PLUS_SKELETON, playback.time);
    },
    start(view, camera) {
      // A scrub, pause or speed change draws one frame; playing runs the loop.
      playback.subscribe(() => {
        view.setAnimating(playback.playing);
        view.requestFrame();
      });
      return <Controls playback={playback} playbackStore={playbackStore} {...camera} />;
    },
  };
}

const stage = document.getElementById('stage');
const bar = document.getElementById('controls');
if (!stage || !bar) {
  throw new Error('Shifu: the #stage or #controls element is missing from index.html.');
}

const page = new URLSearchParams(window.location.search).has('player')
  ? playerPage()
  : lessonPage();
const azimuthStore = createValueStore(0);
const root = createRoot(bar);

const canvas = document.createElement('canvas');
canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Stick+ figure performing Wuji to Qi Shi');
canvas.style.width = '100%';
canvas.style.height = '100%';
stage.appendChild(canvas);

try {
  const view = createView(canvas, {
    onFrame: ({ dtMs }) => {
      view.setPose(forwardKinematics(STICK_PLUS_SKELETON, page.step(dtMs)));
    },
    onAzimuthChange: (deg) => azimuthStore.set(deg),
  });
  root.render(
    page.start(view, {
      azimuthStore,
      onRotate: (deg) => view.setAzimuth(deg),
      onPreset: (name) => view.preset(name),
    }),
  );
} catch (error) {
  // WebGL is unavailable or blocked: say so instead of leaving a blank page.
  console.error(error);
  canvas.remove();
  const message = document.createElement('p');
  message.textContent =
    'Shifu needs WebGL to draw the figure, and this browser could not start it.';
  stage.appendChild(message);
}
