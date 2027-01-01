/**
 * The stage: the canvas with the figure, and over its top left corner the way
 * back to Home and the heading. The screen that shows it owns the view
 * (decision 6 of `docs/changes/17-app-shell/design.md`): `useFigure` creates it
 * when the screen opens and disposes it when it closes (FIGURE-15.3).
 */

import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { View } from '../render/types';
import { createView } from '../render/view';
import { forwardKinematics } from '../skeleton/skeleton';
import { STICK_PLUS_SKELETON } from '../skeleton/stickplus';
import type { Pose, StickPlusJointName } from '../skeleton/types';
import type { CameraControlsProps } from './CameraControls';
import { createValueStore } from './playback-store';
import { onThemeChange, readTheme } from './theme';

/** What a screen plays on the figure. Pass the same object for as long as the screen is open. */
export interface FigureSource {
  /** The name of the movement it plays, which the canvas's label ends with. */
  readonly movementName: string;
  /**
   * Advances the screen's clock by a frame's step and returns the pose to draw.
   * A camera moved here is drawn in the same frame.
   */
  step(dtMs: number, view: View): Pose<StickPlusJointName>;
  /** Connects the screen's clock to the view; returns the function that disconnects it. */
  start(view: View): () => void;
}

export interface Figure {
  readonly stageRef: RefObject<HTMLDivElement | null>;
  /** True when WebGL could not start: there is no canvas and nothing to control. */
  readonly failed: boolean;
  readonly camera: CameraControlsProps;
  /** Tells the view how much of the stage the page now covers. Call it when that changes. */
  readonly onLayout: () => void;
}

/** The share of the stage's height that the page covers, which `screens.css` sets. */
const coveredShareOf = (stage: Element): number =>
  Number(getComputedStyle(stage).getPropertyValue('--stage-covered')) || 0;

/** Draws `source` in the stage for as long as the calling screen is open. */
export function useFigure(source: FigureSource): Figure {
  const stageRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<View>(null);
  const [azimuthStore] = useState(() => createValueStore(0));
  // Every opening starts in the follow-me view: azimuth 0, mirrored (FIGURE-17.1).
  const [mirroredStore] = useState(() => createValueStore(true));
  const [failed, setFailed] = useState(false);

  // Before the first paint, so that a failure never shows the controls.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    // A new canvas for each view: one whose context was released cannot be used again.
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Stick+ figure performing ${source.movementName}`);
    // Explicit, since a touch that becomes a drag moves no focus by itself.
    canvas.addEventListener('pointerdown', () => stage.focus());
    stage.prepend(canvas);

    // Read and subscribed to in one task, so no change of theme falls in between.
    const { figure: colors } = readTheme();
    let view: View;
    try {
      view = createView(canvas, {
        colors,
        mirrored: mirroredStore.getSnapshot(),
        onFrame: ({ dtMs }) => {
          const pose = source.step(dtMs, view);
          view.setPose(forwardKinematics(STICK_PLUS_SKELETON, pose), pose.hands);
        },
        onAzimuthChange: (deg) => azimuthStore.set(deg),
      });
    } catch (error) {
      // WebGL is unavailable or blocked: say so instead of leaving a blank stage.
      console.error(error);
      canvas.remove();
      setFailed(true);
      return;
    }
    viewRef.current = view;
    const stopTheme = onThemeChange((theme) => view.setColors(theme.figure));
    const stopSource = source.start(view);
    const onLayout = () => view.setCovered(coveredShareOf(stage));
    window.addEventListener('resize', onLayout);

    return () => {
      window.removeEventListener('resize', onLayout);
      stopSource();
      stopTheme();
      viewRef.current = null;
      view.dispose();
      canvas.remove();
    };
  }, [source, azimuthStore, mirroredStore]);

  // The view reports no mirroring back, so the store is set beside it.
  const setMirrored = (mirrored: boolean) => {
    viewRef.current?.setMirrored(mirrored);
    mirroredStore.set(mirrored);
  };

  const onLayout = useCallback(() => {
    if (stageRef.current) viewRef.current?.setCovered(coveredShareOf(stageRef.current));
  }, []);

  return {
    stageRef,
    failed,
    onLayout,
    camera: {
      azimuthStore,
      onRotate: (deg) => viewRef.current?.setAzimuth(deg),
      onPreset: (name) => {
        viewRef.current?.preset(name);
        // From behind, the figure's own left is on the user's left only unmirrored.
        if (name === 'rear') setMirrored(false);
      },
      mirroredStore,
      onMirror: setMirrored,
      onFollowMe: () => {
        viewRef.current?.preset('front');
        setMirrored(true);
      },
    },
  };
}

export interface FigureStageProps {
  readonly title: string;
  readonly figure: Figure;
}

export function FigureStage({ title, figure }: FigureStageProps) {
  return (
    <div className="stage" tabIndex={-1} ref={figure.stageRef}>
      {/* `useFigure` puts the canvas here, before the elements that lie over it. */}
      <div className="stage-title">
        <Link to="/">Home</Link>
        <h1>{title}</h1>
      </div>
      {figure.failed && (
        <p className="stage-message">
          Shifu needs WebGL to draw the figure, and this browser could not start it.
        </p>
      )}
    </div>
  );
}
