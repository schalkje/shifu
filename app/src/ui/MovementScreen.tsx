/**
 * The Movement screen, such as `#/movement/1` (decisions 2 and 6 to 9 of
 * `docs/changes/17-app-shell/design.md`, decision 7 of
 * `docs/changes/22-lesson-1/design.md`, decision 4 of
 * `docs/changes/24-lesson-2/design.md`): the player of the movement it is given,
 * with the figure, the control bar and the drawer. Each opening starts afresh, paused at 0.
 * What it plays counts as practice (PROGRESS-1); it completes no lesson, since
 * it has no end.
 */

import { useState, useSyncExternalStore } from 'react';
import { evaluate } from '../animation/evaluate';
import { createPlayback } from '../animation/playback';
import type { Movement } from '../animation/types';
import { recorder } from '../progress/app-progress';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { StickPlusJointName } from '../skeleton/types';
import { ControlBar } from './ControlBar';
import { type FigureSource, FigureStage, useFigure } from './FigureStage';
import { MoreDrawer } from './MoreDrawer';
import { createPlaybackStore } from './playback-store';

export interface MovementScreenProps {
  readonly movement: Movement<StickPlusJointName>;
}

function createPlayer(movement: Movement<StickPlusJointName>) {
  const playback = createPlayback(movement);
  const source: FigureSource = {
    movementName: movement.name,
    step(dtMs) {
      if (playback.playing) {
        // Before the clock advances, so that the last frame counts too.
        recorder.played(dtMs);
        playback.advance(dtMs);
      }
      return evaluate(movement, STICK_PLUS_SKELETON, playback.time);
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

export function MovementScreen({ movement }: MovementScreenProps) {
  const [{ playback, playbackStore, source }] = useState(() => createPlayer(movement));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const figure = useFigure(source);
  // Only whether it plays, so that a played frame does not render the whole screen.
  const playing = useSyncExternalStore(playbackStore.subscribe, () => playback.playing);

  return (
    <main className="movement-screen" tabIndex={-1}>
      <FigureStage title={movement.name} figure={figure} />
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
