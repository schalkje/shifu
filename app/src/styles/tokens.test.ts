// @vitest-environment node
/**
 * Unit tests of the design tokens: the colour values in `tokens.css`, their
 * contrast (SHELL-3.1) and the hex reader of the theme (SHELL-2.2 g). The cases
 * are in docs/changes/17-app-shell/test-design.md ("Unit tests (T5)"). Each
 * test name starts with its scenario ID.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseHexColor } from '../ui/theme';

type ThemeName = 'light' | 'dark';

const SRC_DIR = fileURLToPath(new URL('..', import.meta.url));

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const TOKENS_CSS = stripComments(readFileSync(new URL('./tokens.css', import.meta.url), 'utf8'));

// ---------------------------------------------------------------------------
// The token table of the test design
// ---------------------------------------------------------------------------

const TABLE: readonly (readonly [token: string, light: string, dark: string])[] = [
  ['--color-bg', '#f6f2e9', '#14181f'],
  ['--color-surface', '#fffdf7', '#1e242d'],
  ['--color-text', '#22252a', '#ece7dc'],
  ['--color-text-muted', '#5c5f63', '#a9adb3'],
  ['--color-accent', '#a63d2f', '#e58a76'],
  ['--color-on-accent', '#f6f2e9', '#14181f'],
  ['--color-border', '#85817a', '#737b87'],
  ['--color-focus', '#a63d2f', '#e58a76'],
  ['--figure-background', '#f6f2e9', '#14181f'],
  ['--figure-grid', '#d5cfc2', '#343b46'],
  ['--figure-segment', '#24474a', '#1a8c8a'],
  ['--figure-joint', '#5f9088', '#a3d9cf'],
];

/** The pairs the styles use: foreground, background, limit, listed light and dark ratio. */
const PAIRS: readonly (readonly [string, string, number, number, number])[] = [
  ['--color-text', '--color-bg', 4.5, 13.76, 14.43],
  ['--color-text', '--color-surface', 4.5, 15.11, 12.66],
  ['--color-text-muted', '--color-bg', 4.5, 5.74, 7.89],
  ['--color-text-muted', '--color-surface', 4.5, 6.31, 6.92],
  ['--color-accent', '--color-bg', 4.5, 5.64, 6.97],
  ['--color-accent', '--color-surface', 4.5, 6.2, 6.12],
  ['--color-on-accent', '--color-accent', 4.5, 5.64, 6.97],
  ['--color-border', '--color-bg', 3, 3.47, 4.16],
  ['--color-border', '--color-surface', 3, 3.81, 3.65],
  ['--color-focus', '--color-bg', 3, 5.64, 6.97],
  ['--color-focus', '--color-surface', 3, 6.2, 6.12],
  ['--figure-segment', '--figure-background', 3, 9.06, 4.37],
  ['--figure-joint', '--figure-background', 3, 3.22, 11.34],
];

// ---------------------------------------------------------------------------
// Reading the file
// ---------------------------------------------------------------------------

/** The declarations of the light `:root` block, or of the dark one. */
function declarations(theme: ThemeName): (readonly [string, string])[] {
  const pattern =
    theme === 'light'
      ? /^\s*:root\s*\{([^}]*)\}/
      : /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([^}]*)\}/;
  const body = pattern.exec(TOKENS_CSS)?.[1];
  if (body === undefined) throw new Error(`tokens.css has no ${theme} :root block`);
  return body
    .split(';')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => {
      const colon = line.indexOf(':');
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()] as const;
    });
}

const isColourToken = (name: string) => /^--(color|figure)-/.test(name);

function colourOf(theme: ThemeName, token: string): string {
  const value = declarations(theme).find(([name]) => name === token)?.[1];
  if (value === undefined) throw new Error(`tokens.css has no ${token} in ${theme}`);
  return value;
}

// ---------------------------------------------------------------------------
// Contrast
// ---------------------------------------------------------------------------

function luminance(hex: string): number {
  const value = parseHexColor(hex);
  const channel = (shift: number) => {
    const c = ((value >> shift) & 0xff) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

function contrast(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

// ---------------------------------------------------------------------------
// SHELL-2.2
// ---------------------------------------------------------------------------

describe('SHELL-2.2: the figure follows the theme', () => {
  it('SHELL-2.2 g: parseHexColor reads long, short and untrimmed hex and rejects the rest', () => {
    expect(parseHexColor('#1a8c8a')).toBe(0x1a8c8a);
    expect(parseHexColor(' #1A8C8A ')).toBe(0x1a8c8a);
    expect(parseHexColor('#fff')).toBe(0xffffff);
    for (const value of ['', 'red', '#12345', 'rgb(1, 2, 3)']) {
      expect(() => parseHexColor(value), JSON.stringify(value)).toThrow(Error);
    }
  });
});

// ---------------------------------------------------------------------------
// SHELL-3.1
// ---------------------------------------------------------------------------

describe('SHELL-3.1: every pair meets its limit', () => {
  it('SHELL-3.1 a: both blocks hold exactly the twelve colour tokens with their values', () => {
    for (const theme of ['light', 'dark'] as const) {
      const colours = declarations(theme).filter(([name]) => isColourToken(name));
      const wanted = TABLE.map(([name, light, dark]) => [name, theme === 'light' ? light : dark]);
      expect([...colours].sort(), theme).toEqual(wanted.sort());
      expect(colourOf(theme, '--figure-background'), theme).toBe(colourOf(theme, '--color-bg'));
    }
  });

  const checks = (['light', 'dark'] as const).flatMap((theme) =>
    PAIRS.map(([fg, bg, limit, light, dark]) => ({
      theme,
      fg,
      bg,
      limit,
      listed: theme === 'light' ? light : dark,
    })),
  );

  it('SHELL-3.1 b: there are 26 checks', () => {
    expect(checks.length).toBe(26);
  });

  it.each(checks)(
    'SHELL-3.1 b: $fg on $bg in $theme is at least $limit',
    ({ theme, fg, bg, limit, listed }) => {
      const ratio = contrast(colourOf(theme, fg), colourOf(theme, bg));
      const message = `${fg} on ${bg} in ${theme}: ${ratio.toFixed(2)}`;
      expect(ratio, message).toBeGreaterThanOrEqual(limit);
      expect(Math.abs(ratio - listed), `${message}, listed ${listed}`).toBeLessThanOrEqual(0.02);
    },
  );

  it('SHELL-3.1 c: the joint is lighter than the segment in both themes', () => {
    for (const theme of ['light', 'dark'] as const) {
      expect(luminance(colourOf(theme, '--figure-joint')), theme).toBeGreaterThan(
        luminance(colourOf(theme, '--figure-segment')),
      );
    }
  });

  it('SHELL-3.1 d: the contrast function gives the known ratios', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 9);
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 9);
    expect(contrast('#5c5f63', '#5c5f63')).toBe(1);
    const below = contrast('#777777', '#ffffff');
    expect(below).toBeCloseTo(4.48, 2);
    expect(below).toBeLessThan(4.5);
    const above = contrast('#767676', '#ffffff');
    expect(above).toBeCloseTo(4.54, 2);
    expect(above).toBeGreaterThan(4.5);
  });

  it('SHELL-3.1 e: no stylesheet but tokens.css holds a colour literal', () => {
    const files = readdirSync(SRC_DIR, { recursive: true, encoding: 'utf8' })
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => file.endsWith('.css') && file !== 'styles/tokens.css');
    expect(files).toContain('styles/base.css');
    for (const file of files) {
      const css = stripComments(readFileSync(join(SRC_DIR, file), 'utf8'));
      expect(css.match(/#(?:[0-9a-f]{3,4}){1,2}\b/gi), file).toBeNull();
      expect(
        css.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/gi),
        file,
      ).toBeNull();
    }
  });
});
