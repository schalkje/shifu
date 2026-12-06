import { createRoot } from 'react-dom/client';
import { evaluate } from './animation/evaluate';
import { createPlayback } from './animation/playback';
import { WUJI_QISHI } from './movements/wuji-qishi';
import { createView } from './render/view';
import { forwardKinematics } from './skeleton/skeleton';
import { STICK_PLUS_SKELETON } from './skeleton/stickplus';
import { Controls } from './ui/Controls';
import { createPlaybackStore, createValueStore } from './ui/playback-store';

const stage = document.getElementById('stage');
const bar = document.getElementById('controls');
if (!stage || !bar) {
  throw new Error('Shifu: the #stage or #controls element is missing from index.html.');
}

const playback = createPlayback(WUJI_QISHI);
const playbackStore = createPlaybackStore(playback);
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
      if (playback.playing) {
        playback.advance(dtMs);
      }
      view.setPose(
        forwardKinematics(
          STICK_PLUS_SKELETON,
          evaluate(WUJI_QISHI, STICK_PLUS_SKELETON, playback.time),
        ),
      );
    },
    onAzimuthChange: (deg) => azimuthStore.set(deg),
  });
  // A scrub, pause or speed change draws one frame; playing runs the loop.
  playback.subscribe(() => {
    view.setAnimating(playback.playing);
    view.requestFrame();
  });
  root.render(
    <Controls
      playback={playback}
      playbackStore={playbackStore}
      azimuthStore={azimuthStore}
      onRotate={(deg) => view.setAzimuth(deg)}
      onPreset={(name) => view.preset(name)}
    />,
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
