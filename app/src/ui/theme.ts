/**
 * The theme reader (decision 3 of `docs/changes/17-app-shell/design.md`). The
 * colours live in `styles/tokens.css`; this reads the computed values, so the
 * figure can be given them as numbers. Nothing here touches the browser at import.
 */

export type ThemeName = 'light' | 'dark';

/** The figure's colours as 0xrrggbb; the shape of the view's `ViewColors`. */
export interface FigureColors {
  readonly background: number;
  readonly grid: number;
  readonly segment: number;
  readonly joint: number;
}

export interface Theme {
  readonly name: ThemeName;
  readonly figure: FigureColors;
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** `#rgb` or `#rrggbb` as a number; a CSS minifier may write the short form. */
export function parseHexColor(value: string): number {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  const digits = match?.[1];
  if (digits === undefined) {
    throw new Error(`Not a hex colour: "${value}"`);
  }
  const full = digits.length === 3 ? digits.replace(/./g, '$&$&') : digits;
  return Number.parseInt(full, 16);
}

/** The theme as the stylesheet has it now. */
export function readTheme(): Theme {
  const style = getComputedStyle(document.documentElement);
  const color = (name: string) => parseHexColor(style.getPropertyValue(name));
  return {
    name: window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light',
    figure: {
      background: color('--figure-background'),
      grid: color('--figure-grid'),
      segment: color('--figure-segment'),
      joint: color('--figure-joint'),
    },
  };
}

/** Calls `listener` when the system's colour scheme changes; returns the stop. */
export function onThemeChange(listener: (theme: Theme) => void): () => void {
  const query = window.matchMedia(DARK_QUERY);
  const handle = () => listener(readTheme());
  query.addEventListener('change', handle);
  return () => query.removeEventListener('change', handle);
}
