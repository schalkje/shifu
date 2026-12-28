/**
 * The Movement screen at `#/movement/1` (decisions 2 and 6 to 9 of
 * `docs/changes/17-app-shell/design.md`, decision 7 of
 * `docs/changes/22-lesson-1/design.md`): the movement player, with the figure,
 * the control bar and the drawer. Each opening starts afresh, paused at 0.
 * What it plays counts as practice (PROGRESS-1); it completes no lesson, since
 * it has no end.
 */

import { useState, useSyncExternalStore } from 'react';
import { evaluate } from '../animation/evaluate';
import { createPlayback } from '../animation/playback';
import { WUJI_QISHI } from '../movements/wuji-qishi';
import { recorder } from '../progress/app-progress';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import { ControlBar } from './ControlBar';
import { type FigureSource, FigureStage, useFigure } from './FigureStage';
import { MoreDrawer } from './MoreDrawer';
import { createPlaybackStore } from './playback-store';

function createPlayer() {
  const playback = createPlayback(WUJI_QISHI);
  const source: FigureSource = {
    step(dtMs) {
      if (playback.playing) {
        // Before the clock advances, so that the last frame counts too.
        recorder.played(dtMs);
        playback.advance(dtMs);
      }
      return evaluate(WUJI_QISHI, STICK_PLUS_SKELETON, playback.time);
    },
    // A scrub, pause or speed change draws one frame; playing runs the loop.
    start(view) {
      const stop = playback.subscribe(() => {
        view.setAnimating(playback.playing);
        view.requestFrame();
        if (!playback.playing) {
          recorder.flush();
        }
      });
      return () => {
        stop();
        // Leaving the screen loses no played time.
        recorder.flush();
      };
    },
  };
  return { playback, playbackStore: createPlaybackStore(playback), source };
}

export function MovementScreen() {
  const [{ playback, playbackStore, source }] = useState(createPlayer);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const figure = useFigure(source);
  // Only whether it plays, so that a played frame does not render the whole screen.
  const playing = useSyncExternalStore(playbackStore.subscribe, () => playback.playing);

  return (
    <main className="movement-screen" tabIndex={-1}>
      <FigureStage title={WUJI_QISHI.name} figure={figure} />
      {!figure.failed && (
        <>
          <ControlBar
            playback={playback}
            playing={playing}
            drawerOpen={drawerOpen}
            onDrawerChange={setDrawerOpen}
            stageRef={figure.stageRef}
          />
          <MoreDrawer
            open={drawerOpen}
            playback={playback}
            playbackStore={playbackStore}
            {...figure.camera}
          />
        </>
      )}
    </main>
  );
}
