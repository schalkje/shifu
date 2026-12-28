/**
 * Escape closes what "More" opened: the drawer of the Movement screen (SHELL-5.1)
 * and the panel of the lesson page (LESSON-9.3).
 */

import { type RefObject, useEffect } from 'react';

/** `onOpenChange` must stay the same function while the drawer is open. */
export function useCloseOnEscape(
  open: boolean,
  onOpenChange: (open: boolean) => void,
  moreRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // First, so that the closed drawer never holds the focus.
      moreRef.current?.focus();
      onOpenChange(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange, moreRef]);
}
