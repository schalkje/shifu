/**
 * When the control bar fades and comes back (decision 9 of
 * `docs/changes/17-app-shell/design.md`; SHELL-6). `createBarFade` is the rule,
 * without the DOM; `useBarFade` feeds it the window's input and the focus.
 */

import { type RefObject, useEffect, useState, useSyncExternalStore } from 'react';
import { createValueStore, type Store } from './playback-store';

/** The time without input after which the bar fades, in milliseconds. */
export const FADE_DELAY_MS = 3000;

/** What keeps the bar visible: the screen (paused, or the drawer open), or focus in the bar. */
export type HoldReason = 'screen' | 'focus';

export interface BarFade {
  readonly faded: Store<boolean>;
  /** The user did something: shows the bar and starts the delay again. */
  input(): void;
  /** Starts or ends a hold. The bar shows while there is one; the delay starts after the last. */
  hold(reason: HoldReason, held: boolean): void;
  /** Stops the timer. */
  stop(): void;
}

/** The bar starts visible and held by the screen, which opens paused. */
export function createBarFade(): BarFade {
  const faded = createValueStore(false);
  const holds = new Set<HoldReason>(['screen']);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const show = (): void => {
    clearTimeout(timer);
    faded.set(false);
    if (holds.size === 0) {
      timer = setTimeout(() => faded.set(true), FADE_DELAY_MS);
    }
  };

  return {
    faded,
    input: show,
    hold(reason, held) {
      if (held === holds.has(reason)) return;
      if (held) {
        holds.add(reason);
      } else {
        holds.delete(reason);
      }
      show();
    },
    stop: () => clearTimeout(timer),
  };
}

/**
 * Whether the bar is faded. `held` is true while the screen wants it to stay.
 *
 * It also sees to the presses on the bar. After one with a mouse or by touch,
 * focus goes to the stage, since a focused button would hold the bar. A press
 * on the faded bar only brings it back: its click is swallowed.
 */
export function useBarFade(
  barRef: RefObject<HTMLElement | null>,
  stageRef: RefObject<HTMLElement | null>,
  held: boolean,
): boolean {
  const [fade] = useState(createBarFade);

  useEffect(() => fade.hold('screen', held), [fade, held]);

  useEffect(() => {
    const bar = barRef.current;
    const stage = stageRef.current;
    if (!bar || !stage) return;

    /** Where the pointer last gave input. */
    let last: { readonly x: number; readonly y: number } | undefined;
    /** True from a press on the faded bar until its click. */
    let swallowing = false;

    const onPointer = (event: PointerEvent): void => {
      const { clientX: x, clientY: y } = event;
      // Browsers send a move under a still mouse when the layout changes. The
      // coordinates have fractions, which may differ a little for the same place.
      const still = last !== undefined && Math.hypot(x - last.x, y - last.y) < 1;
      if (event.type === 'pointermove' && still) return;
      last = { x, y };
      if (event.type === 'pointerdown') {
        // The faded bar lets the press through to the screen beneath its row.
        swallowing = fade.faded.getSnapshot() && !stage.contains(event.target as Node);
      }
      fade.input();
    };

    const onKeyDown = (): void => {
      swallowing = false;
      fade.input();
    };

    // Only a pointer sends `mousedown`, a touch just before its click. A key press
    // on a button does not, so it leaves the focus where it is.
    const onMouseDown = (event: MouseEvent): void => {
      if (!swallowing && !bar.contains(event.target as Node)) return;
      event.preventDefault();
      stage.focus();
    };

    // By now the bar is back, so the click of a touch lands on a button.
    const onClick = (event: MouseEvent): void => {
      if (!swallowing) return;
      swallowing = false;
      event.preventDefault();
      event.stopPropagation();
    };

    // `activeElement`, not the event: it stays when the whole window loses the focus.
    const onFocus = (): void => fade.hold('focus', bar.contains(document.activeElement));

    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    window.addEventListener('pointerdown', onPointer, options);
    window.addEventListener('pointermove', onPointer, options);
    window.addEventListener('pointerup', onPointer, options);
    window.addEventListener('keydown', onKeyDown, options);
    window.addEventListener('mousedown', onMouseDown, options);
    window.addEventListener('click', onClick, options);
    window.addEventListener('focusin', onFocus, options);
    window.addEventListener('focusout', onFocus, options);
    return () => {
      listeners.abort();
      fade.stop();
    };
  }, [fade, barRef, stageRef]);

  return useSyncExternalStore(fade.faded.subscribe, fade.faded.getSnapshot);
}
