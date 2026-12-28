/**
 * The control bar of the Movement screen (decisions 7 to 9 of
 * `docs/changes/17-app-shell/design.md`; SHELL-5, SHELL-6): Play or Pause,
 * Restart, and "More", which opens the drawer. It has a row of its own below
 * the canvas and keeps it while faded.
 */

import { type RefObject, useEffect, useRef } from 'react';
import type { Playback } from '../animation/types';
import { useBarFade } from './bar-fade';
import { DRAWER_ID } from './MoreDrawer';

export interface ControlBarProps {
  readonly playback: Playback;
  readonly playing: boolean;
  readonly drawerOpen: boolean;
  readonly onDrawerChange: (open: boolean) => void;
  readonly stageRef: RefObject<HTMLElement | null>;
}

export function ControlBar(props: ControlBarProps) {
  const { playback, playing, drawerOpen, onDrawerChange, stageRef } = props;
  const barRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const faded = useBarFade(barRef, stageRef, !playing || drawerOpen);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // First, so that the closed drawer never holds the focus.
      moreRef.current?.focus();
      onDrawerChange(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, onDrawerChange]);

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form; this is a group of buttons.
    <div
      className="bar"
      role="group"
      aria-label="Playback controls"
      data-faded={faded}
      ref={barRef}
    >
      <button
        type="button"
        className="button-primary play"
        onClick={() => (playing ? playback.pause() : playback.play())}
      >
        {playing ? 'Pause' : 'Play'}
      </button>
      <button type="button" onClick={() => playback.restart()}>
        Restart
      </button>
      <button
        type="button"
        className="more"
        aria-expanded={drawerOpen}
        aria-controls={DRAWER_ID}
        onClick={() => onDrawerChange(!drawerOpen)}
        ref={moreRef}
      >
        More
      </button>
    </div>
  );
}
