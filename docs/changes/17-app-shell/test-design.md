# Test design: Design system and app shell

Part of the [change folder for #17](design.md).

The cases the tests of this change must cover, and everything two tasks must
agree on: token names and values, interfaces, accessible names, and how a test
sees a faded bar or an open drawer. T3, T4 and T6 write code to it; T5 writes
the unit tests (Vitest, `node`), T7 the e2e tests (Playwright). The ratios and
shades below were computed by hand; T5's tests recompute the ratios, and T7
checks the shades against real pixels.

## Tokens (T3)

`app/src/styles/tokens.css` has this layout, and nothing else:

1. `:root { ... }`: the light colours, the other tokens, and
   `color-scheme: light dark`.
2. `@media (prefers-color-scheme: dark) { :root { ... } }`: all twelve colour
   tokens again.
3. `@media (prefers-reduced-motion: reduce) { :root { ... } }`: the two
   durations as `0ms`.

A colour is a literal six-digit lowercase hex, never a `var()`, so a test can
parse the file. No other stylesheet holds a colour literal.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-bg` | `#f6f2e9` | `#14181f` | Page and bar |
| `--color-surface` | `#fffdf7` | `#1e242d` | Drawer, plain buttons, select |
| `--color-text` | `#22252a` | `#ece7dc` | Text |
| `--color-text-muted` | `#5c5f63` | `#a9adb3` | Secondary text |
| `--color-accent` | `#a63d2f` | `#e58a76` | Filled button, slider thumb, accent text |
| `--color-on-accent` | `#f6f2e9` | `#14181f` | Text on the accent |
| `--color-border` | `#85817a` | `#737b87` | Control boundaries, slider track |
| `--color-focus` | `#a63d2f` | `#e58a76` | Focus ring |
| `--figure-background` | `#f6f2e9` | `#14181f` | Canvas; equals `--color-bg` |
| `--figure-grid` | `#d5cfc2` | `#343b46` | Ground grid, decorative |
| `--figure-segment` | `#24474a` | `#1a8c8a` | Segments |
| `--figure-joint` | `#5f9088` | `#a3d9cf` | Joints, palms, face marker |

Other tokens:

- `--font-serif`: `"Source Serif 4", Georgia, serif`; `--font-sans`:
  `system-ui, sans-serif`.
- `--text-body` 1.125rem, `--text-caption` 1.5rem, `--text-heading` 2rem,
  `--text-title` 2.75rem.
- `--space-1` 0.25rem, `--space-2` 0.5rem, `--space-3` 0.75rem, `--space-4`
  1rem, `--space-6` 1.5rem, `--space-8` 2rem; `--radius` 0.5rem.
- `--target-size` 44px, `--bar-height` 56px.
- `--duration-fade` 300ms, `--duration-drawer` 200ms.

`app/src/styles/base.css` holds the `@font-face` and the element styles:

- Family `"Source Serif 4"`, `font-weight: 200 900`, `font-display: swap`,
  file `app/src/assets/fonts/source-serif-4-latin-wght-normal.woff2`.
- `h1`, `h2` and `.caption` use `--font-serif`; `body` uses `--font-sans`.
- `:focus-visible` has `outline: 3px solid var(--color-focus)` and
  `outline-offset: 2px`. That is 5 px, inside the 6 px a 44 px control leaves
  in the 56 px bar, so the ring never reaches the canvas.
- Sliders are drawn from the tokens, not with the browser's own track, whose
  contrast no test can compute.

T3 imports neither stylesheet: T6 imports `tokens.css`, then `base.css`, in
`main.tsx`. Until then the current page does not change.

## Interfaces

### `app/src/ui/theme.ts` (T3)

```ts
export type ThemeName = 'light' | 'dark';
export interface FigureColors {
  readonly background: number;
  readonly grid: number;
  readonly segment: number;
  readonly joint: number;
}
export interface Theme { readonly name: ThemeName; readonly figure: FigureColors }
export function parseHexColor(value: string): number;
export function readTheme(): Theme;
export function onThemeChange(listener: (theme: Theme) => void): () => void;
```

- `parseHexColor` trims, and accepts three or six hex digits in either case,
  since a CSS minifier may shorten a colour. Anything else throws an `Error`.
- `readTheme` reads the computed values of `document.documentElement` at each
  call. `onThemeChange` listens to `(prefers-color-scheme: dark)`, passes the
  new theme, and returns the function that stops it.
- No browser global is touched at import, so a `node` test can import it.
- `FigureColors` is declared here and not imported from `render/`, so T3 does
  not wait for T4. It has the shape of `ViewColors`.

### The view (T4)

In `render/types.ts`: `ViewColors`, with the four members above;
`ViewOptions.colors?: ViewColors`; `View.setColors(colors: ViewColors): void`.

- `setColors` recolours the existing materials (segments, joints, grid,
  ground), calls `setClearColor(background, 1)`, and requests one frame, also
  when the colours are the same. It is a no-op after `dispose`. Called inside
  `onFrame`, it is drawn in that frame.
- It replaces no material, and changes no pose, azimuth or playback.
- **The default stays today's four values** (`0x353538`, `0x5a5a5e`,
  `0x1a8c8a`, `0xa3d9cf`), exported from `colors.ts` as
  `DEFAULT_VIEW_COLORS` beside the four existing constants. The new dark
  background would be class `other` for the current e2e classifier, and the
  suite must pass until T7. From T6 on the app always passes colours, so only
  unit tests see the default. `colors.ts` does not repeat the new palette.
- How `figure.ts` takes the colours is free; tests go through the view.

### The screens (T6)

Every name is exact. A test finds controls by role and name.

| Screen | Control | Role |
|---|---|---|
| Home | `Start lesson 1` | link, to `#/lesson/1` |
| Lesson | `Home` | link, to `#/` |
| Lesson, bar | `Play` or `Pause` (one button element), `Restart`, `More` | button |
| Lesson, drawer | `Speed` | combobox |
| Lesson, drawer | `Timeline`, `Rotation` | slider |
| Lesson, drawer | `Front`, `Side`, `Rear` | button |

- **Headings.** Home has the `h1` "Shifu". The Lesson screen has the `h1`
  "Wuji to Qi Shi" beside the Home link, floating at the top left. The
  heading lets pointer events through to the canvas.
- **Corners.** The Home link and heading are at least 8 px from every edge of
  the canvas, so the corner pixels, 2 px in, stay background.
- **DOM order,** which is the Tab order: `main`, holding the stage (canvas,
  Home link, `h1`), then the bar, then the drawer.
- **Stage.** `class="stage"`, `tabindex="-1"`, no focus ring. The screen's
  effect makes a new `<canvas>` for each view and removes it on cleanup: a
  canvas whose context was released cannot be used again.
- **Bar.** `role="group"`, `aria-label="Playback controls"`,
  `data-faded="true"` or `"false"`. Faded means `opacity: 0` and
  `pointer-events: none`, never `visibility` or `display`: the buttons stay in
  the Tab order.
- **Drawer.** `<section id="more-drawer" aria-label="More controls">`,
  `data-open="true"` or `"false"`. It is always mounted; closed, it is
  `visibility: hidden` and `inert`. "More" has `aria-expanded` and
  `aria-controls="more-drawer"`.
- **Drawer size.** Portrait: a sheet on top of the bar row, at most 40 % of
  the canvas height. Landscape: a panel at the right, 320 px wide, above the
  bar row. A press on the canvas does not close it.
- **Readout.** The `output` with `data-time` keeps its format and is in the
  drawer, so it can be read while the drawer is closed.
- **Fresh screen.** Each opening of the Lesson screen starts paused at 0,
  azimuth 0, speed 1, drawer closed.
- **Focus on navigation.** After a move inside the app, focus is on the new
  screen's `main` (`tabindex="-1"`, no ring), so Tab reaches its first control.
- **WebGL failure.** The stage shows today's message; the Home link and the
  heading stay; no bar and no drawer.
- **Animation frames** are requested only by the view. The fade uses a timer
  and CSS transitions; otherwise FIGURE-15.2 cannot be counted.

### When the bar fades (T6)

- **Input** is `pointerdown`, `pointermove`, `pointerup` or `keydown` anywhere
  in the window. A `pointermove` less than 1 px from the last input is not
  input: browsers send such events when the layout changes under a still
  mouse. A still mouse over the bar does not hold it.
- **Timer.** One `setTimeout` of 3000 ms, restarted by each input, and started
  when the bar becomes free to fade. At 2999 ms `data-faded` is `"false"`, at
  3000 ms `"true"`; the 300 ms transition starts then.
- **It stays** while playback is paused, the drawer is open,
  `document.activeElement` is in the bar, or a button of the bar is held down.
  If one of these starts while the bar is faded, the bar comes back. That
  includes the end of the movement.
- **The first press on a faded bar** only brings it back. Its `click` must be
  swallowed: on touch the browser sends the click after the bar has returned,
  and it would land on a button. A press that gives no click (another mouse
  button, a drag off the bar, a cancelled touch) swallows nothing later.

| Action | Focus afterwards | Bar |
|---|---|---|
| Mouse or touch on Play, Pause, Restart or "More" | The stage | Fades after 3 s when playing and the drawer is closed |
| Enter or Space on Play, Pause or Restart | Stays on the button | Stays |
| Tab into the bar | On the button | Stays; comes back if faded |
| Enter or Space on "More", opening or closing | "More" | Stays |
| Escape with the drawer open | "More" | Stays |
| Press on the canvas | The stage | Fades after 3 s when playing |

Closing the drawer with the keyboard puts focus on "More", which holds the bar
(SHELL-6.2). Closing it with a mouse or by touch does not, so the 3 s start at
that press.

## Shared conventions

### Unit tests (T5)

- Files start with `// @vitest-environment node`; each test name starts with
  its scenario ID.
- `tokens.test.ts` reads `tokens.css` as text, strips comments, and takes the
  light and dark sets from the blocks above.
- Contrast is `(L1 + 0.05) / (L2 + 0.05)`, the lighter first, with
  `L = 0.2126 R + 0.7152 G + 0.0722 B` and each channel `c = v / 255`
  linearised as `c / 12.92` for `c <= 0.04045`, else
  `((c + 0.055) / 1.055) ^ 2.4`.
- `view.test.ts` keeps its stubs. `createHarness` gets an optional `colors`.
  `LIGHT` and `DARK` are literals from the table, not read from the file.

### Pixel classes per theme (T7)

The palette is written in `helpers.ts` as literals. Lambert shading multiplies
a colour's linear value by about 0.25 to 1.2, so a class is a range of shades;
hue and saturation (HSV) hardly change. The first match wins.

| Class | Light | Dark |
|---|---|---|
| background | each channel within 4 of (246, 242, 233) | within 4 of (20, 24, 31) |
| grid | within 8 of (213, 207, 194) | within 8 of (52, 59, 70) |
| segment | h 175 to 195, s >= 0.44, v 0.10 to 0.36 | h 160 to 195, s >= 0.55, v >= 0.25 |
| joint | h 155 to 178, s 0.24 up to 0.44, v 0.25 to 0.68 | h 150 to 185, s 0.12 to 0.40, v >= 0.42 |
| other | the rest | the rest |

In light, lightness alone cannot separate a shaded joint (47, 75, 70) from a
lit segment (40, 78, 81); saturation does: joints 0.33 to 0.39, segments 0.50
to 0.61. In dark, `v >= 0.25` keeps an edge pixel that is a quarter segment
out of the class, which would widen the shanks of FIGURE-12.1.

These examples are a test, `FIGURE-1.1: the pixel classes sort the palette and
its shades`:

| Class | Light | Dark |
|---|---|---|
| background | (246,242,233) (243,245,230) | (20,24,31) (23,21,28) |
| grid | (213,207,194) (220,200,200) | (52,59,70) |
| segment | (36,71,74) (14,34,35) (40,78,81) | (26,140,138) (9,72,71) (29,152,150) |
| joint | (95,144,136) (47,75,70) (104,157,148) | (163,217,207) (85,116,110) (177,235,224) |
| other: edges | (89,114,114) (141,157,154) (133,169,160) | (22,53,58) |
| other: page colours | (34,37,42) (166,61,47) (133,129,122) | (236,231,220) (229,138,118) (115,123,135) |
| other: another palette's | (26,140,138) (163,217,207) (20,24,31) | (53,53,56) (90,90,94) (36,71,74) (246,242,233) |

**What T7 may tune** against real pixels: a hue bound by 5 degrees, a
saturation bound by 0.04, a value bound by 0.05, a grid tolerance up to 10.
Every example keeps its class. `MIN_FRACTION` is the same for both themes and
is not lowered. Anything beyond this is a deviation to report.

### e2e helpers (T7)

- **Theme.** Playwright's default colour scheme is light. `openApp(page,
  theme = 'dark')` calls `emulateMedia({ colorScheme: theme })`, then opens
  `/#/lesson/1` and waits for the figure. The existing specs so stay in dark.
  `classifyRgb` and every measure take the theme, default `'dark'`;
  `shankWidth` takes its background from it.
- **Drawer.** `openDrawer` and `closeDrawer` do nothing if it is already so.
  `scrub`, `rotate`, `preset` and `setSpeed` open it first, and so does
  `pauseAt`. Reading a slider's value needs it open; `readTime` does not.
- **Screenshots.** A canvas screenshot also captures what lies over it.
  `shot` closes the drawer, waits for `data-open="false"` and for its
  transition, and leaves it closed. `shotAsIs` takes the canvas as it is.
  Close the drawer before `dragCanvas` too.
- **The Home link and heading** are in every shot, always the same, and none
  of their colours is a figure class. If text edges give figure pixels
  anyway, `figureBounds` may skip the box of those two elements, nothing more.
- **The bar.** `clickBar(page, name)` first moves the mouse over the canvas to
  two different points, waits for `data-faded="false"`, then clicks.
  Playwright's `click` waits until its timeout on a faded button, and a
  playing movement fades the bar after 3 s, so the existing playback tests
  need it. `toBeVisible` is true at `opacity: 0`: never use it for fading.
- **Faded** is `data-faded="true"`, then `opacity` `0` by polling.
  **Open** is `data-open="true"` and the drawer visible.
- **Evidence.** With `SHIFU_EVIDENCE=1` the pictures go to
  `docs/changes/17-app-shell/evidence/`, with the theme in the name, not over
  those of #5.

### The controlled clock (T7)

`page.clock` also controls `requestAnimationFrame` and `performance.now`, but
not CSS transitions.

- Before `goto`: `clock.install({ time })`, then `clock.pauseAt` one second
  later. The clock stands still unless a step moves it.
- `advance(page, ms)` is `clock.fastForward(ms)`, then
  `page.waitForTimeout(50)` (real time), so React has rendered. After `goto`,
  call `advance(page, 100)` twice for the first frames.
- **Just before and at 3 s:** `advance(2999)`, check; `advance(1)`, check. All
  events of one click happen at one clock time.
- `fastForward` runs each due callback once and the view caps a step at 250 ms,
  so one `advance` moves the movement at most 0.25 s, however long it is. A
  case with fewer than 20 steps cannot reach the end at 12 s.
- `settle`, and so `pauseAt`, hangs on this clock: do not use them there.
- Touch cases run in a `describe` with `test.use({ hasTouch: true })` and use
  `locator.tap()` or `touchscreen.tap()`.

### Trial break

T5 sets the light `--color-text-muted` to `#8a8d91`, too light for the paper
(2.98:1). SHELL-3.1 case b must fail and name `--color-text-muted` on
`--color-bg` in light. T5 reverts it and reports the failure.

## Cases

### SHELL-1.1: Addresses

Implemented by: T7, in `shell.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Open `/#/`; open `/#/lesson/1` | Home: `h1` "Shifu", link `Start lesson 1`, no canvas. Lesson: one canvas with the label, `Play`, `h1` "Wuji to Qi Shi", no `Start lesson 1` |
| b | normal | Reload on each | The same screen and the same hash |
| c | normal | Home, `Start lesson 1`, browser back, forward | Home at `#/`, then the lesson at `#/lesson/1` |
| d | edge | Open `/` without a hash; open `/?player` | Home for both |

### SHELL-1.2: Unknown addresses

Implemented by: T7, in `shell.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | failure | Open `/#/nope`, `/#/lesson`, `/#/lesson/2`, `/#/lesson/abc`, `/#/lesson/1/more` | Home, hash `#/`, no page error, for each |
| b | edge | On `#/lesson/1`, set `location.hash = '#/nope'`; then browser back | Home; then the lesson. The unknown entry was replaced, otherwise back would show Home again |

### SHELL-1.3: To the lesson and back

Implemented by: T7, in `shell.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | On Home, press `Start lesson 1`; press `Home` | Hash `#/lesson/1` and the figure drawn; then `#/` and Home |
| b | edge | Play, scrub to 5, `Home`, `Start lesson 1` | `data-time` `0.00`, `Play`, drawer closed |
| c | edge | An init script wraps `HTMLCanvasElement.prototype.getContext` and keeps each distinct WebGL context. Open and leave the lesson 20 times | Contexts with `isContextLost()` false: 1 on each lesson, 0 on each Home, by polling. 20 were made. After one more opening the figure is drawn. No page error. (Browsers drop the oldest context after 16, so the count at Home is what shows a leak) |
| d | failure | `getContext` returns `null` for `webgl` and `webgl2`; open the lesson | The text "Shifu needs WebGL to draw the figure, and this browser could not start it.", no canvas, no `Play`; `Home` leads to Home |

### SHELL-2.1: The theme follows the system

Implemented by: T7, in `theme.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Both screens, opened in light and in dark | Computed `body` background and colour: light `rgb(246, 242, 233)` and `rgb(34, 37, 42)`; dark `rgb(20, 24, 31)` and `rgb(236, 231, 220)` |
| b | normal | Open in light, set `window.__mark = 1`, `emulateMedia` dark, then light, on both screens | The colours follow each time; `window.__mark` is still 1, so there was no reload |
| c | edge | Computed `color-scheme` of the root | `light dark`, so native parts follow too |

### SHELL-2.2: The figure follows the theme

Implemented by: T5, in `view.test.ts` (a to f) and `tokens.test.ts` (g); T7, in
`theme.spec.ts` (h to j).

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `createHarness({ colors: LIGHT })` | First `setClearColor` is `[0xf6f2e9, 1]`. At least 14 meshes `0x24474a`, at least 17 `0x5f9088`; the object `grid` `0xd5cfc2`; the mesh `ground` `0xf6f2e9` |
| b | normal | That view, idle; `setColors(DARK)` | Last `setClearColor` is `[0x14181f, 1]`. Each mesh that was `0x24474a` is `0x1a8c8a`, each `0x5f9088` is `0xa3d9cf`, the meshes `leftPalm`, `rightPalm` and `face` among them; grid `0x343b46`, ground `0x14181f`. No material keeps a `LIGHT` value |
| c | edge | `setColors(DARK)`, then `setColors(LIGHT)` | The state of case a; the same material objects as at the start |
| d | edge | Pose at 6 s, azimuth 120, `setColors(DARK)` | Every `matrixWorld` in the figure and `getAzimuth()` unchanged |
| e | edge | No `colors` given | `DEFAULT_VIEW_COLORS`: `0x353538`, `0x5a5a5e`, `0x1a8c8a`, `0xa3d9cf` |
| f | failure | `setColors(DARK)` after `dispose` | No throw, no renderer call, no frame request |
| g | edge | `parseHexColor` of `#1a8c8a`, ` #1A8C8A `, `#fff`; of the empty string, `red`, `#12345`, `rgb(1, 2, 3)` | `0x1a8c8a`, `0x1a8c8a`, `0xffffff`; the other four throw |
| h | normal | Lesson in dark, `pauseAt` 6, change to light, `settle`, `shot` | The minimums of background, grid, segment and joint with the light classes; `data-time` `6.00` and Rotation unchanged. Back to dark: the same with the dark classes |
| i | edge | The picture of h in light, against a page opened in light and paused at 6 | `imageDiffOf` with tolerance 2 is at most 20 |
| j | edge | Change the theme while playing | `Pause` still shown and the time still rises |

### SHELL-3.1: Every pair meets its limit

Implemented by: T5, in `tokens.test.ts`. The ratios are a check on the test
(tolerance 0.02); the assertion is the limit.

| Text or control | On | Limit | Light | Dark |
|---|---|---|---|---|
| `--color-text` | `--color-bg` | 4.5 | 13.76 | 14.43 |
| `--color-text` | `--color-surface` | 4.5 | 15.11 | 12.66 |
| `--color-text-muted` | `--color-bg` | 4.5 | 5.74 | 7.89 |
| `--color-text-muted` | `--color-surface` | 4.5 | 6.31 | 6.92 |
| `--color-accent` | `--color-bg` | 4.5 | 5.64 | 6.97 |
| `--color-accent` | `--color-surface` | 4.5 | 6.20 | 6.12 |
| `--color-on-accent` | `--color-accent` | 4.5 | 5.64 | 6.97 |
| `--color-border` | `--color-bg` | 3 | 3.47 | 4.16 |
| `--color-border` | `--color-surface` | 3 | 3.81 | 3.65 |
| `--color-focus` | `--color-bg` | 3 | 5.64 | 6.97 |
| `--color-focus` | `--color-surface` | 3 | 6.20 | 6.12 |
| `--figure-segment` | `--figure-background` | 3 | 9.06 | 4.37 |
| `--figure-joint` | `--figure-background` | 3 | 3.22 | 11.34 |

The styles use no other pair. Large text uses the pairs above, so it meets 4.5
as well. The grid is decoration and has no limit.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | The colour tokens of both blocks | Exactly the twelve names in each, with the values of the token table; `--figure-background` equals `--color-bg` |
| b | normal | The 13 pairs in both themes | 26 checks, each at least its limit. A failure names the pair, the theme and the ratio |
| c | normal | Luminance of joint and segment | The joint is lighter in both (FIGURE-1) |
| d | edge | The contrast function: black on white; a colour on itself; `#777777` and `#767676` on white | 21; 1; 4.48, below 4.5; 4.54, above it |
| e | failure | Every `.css` file under `app/src` except `tokens.css`, comments stripped | No hex colour and no `rgb(`, `hsl(`, `hwb(`, `lab(`, `lch(`, `oklab(`, `oklch(`, `color(` or `color-mix(`. At least `base.css` was read |

### SHELL-4.1: Three sizes

Implemented by: T7, in `shell.spec.ts`. Each case runs at 390 x 844, 844 x 390
and 1440 x 900.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Home; the lesson with the drawer closed, and open | `scrollWidth <= clientWidth` on the root. On the lesson `scrollHeight <= clientHeight` too; Home may scroll down |
| b | normal | Every control of the table in "The screens", the drawer's with it open, after `scrollIntoViewIfNeeded` | Its box is inside the viewport, and `elementFromPoint` at its centre is the control or inside it |
| c | normal | The same controls | Width and height at least 44 (tolerance 0.01). For a slider this is the `input` itself |
| d | edge | On the lesson, change the size from 390 x 844 to 844 x 390 with the drawer open | The drawer stays open; a, b and c hold |

### SHELL-4.2: The figure is large

Implemented by: T7, in `shell.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | The canvas box at the three sizes | Height at least 506.4, 312 and 540 px (60 %, 80 %, 60 %) |
| b | edge | The same boxes | The height is the viewport's minus 56, within 1 px: 788, 334 and 844. The width is the viewport's |
| c | edge | The drawer opened | The box does not change |

### SHELL-5.1: The drawer opens and closes

Implemented by: T7, in `bar.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Press `More` | `data-open` `true`, `aria-expanded` `true`; Speed `1`, Timeline `0`, Rotation `0`, Front, Side, Rear and the readout `0.0 / 12.0 s` visible |
| b | normal | Press `More` again: with the mouse; by touch; with Enter | `data-open` `false`, `aria-expanded` `false`; focus on the stage, the stage, and `More` |
| c | normal | Open, focus Timeline, Escape; open, press the canvas, Escape | Closed and `More` focused, both times |
| d | normal | Paused at 0, at the three sizes: `shotAsIs` with the drawer closed and open | Segment plus joint pixels with it open are at least half of those with it closed |
| e | edge | Closed, focus on `More`, Tab | No control of the drawer gets focus, and none is found by role |
| f | edge | While playing, open and close | `Pause` is shown throughout and the time never falls |
| g | edge | Escape with the drawer closed | Still closed, still `#/lesson/1` |

### SHELL-6.1: Fade and return

Implemented by: T7, in `bar.spec.ts`, with the controlled clock. "Faded" as a
start means: `Play` with the mouse, `advance(3000)`, `data-faded` `true`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `Play` with the mouse; `advance(2999)`; `advance(1)` | `data-faded` `false`; then `true`, and `opacity` reaches `0` |
| b | normal | The canvas box and its `width` and `height` before `Play` and when faded | Equal |
| c | normal | Faded; then, each in its own run: a mouse move over the canvas; a mouse press on it; a tap on it; the key `ArrowLeft` | `data-faded` `false`, `opacity` reaches `1`, `Pause` shown |
| d | edge | `Play`; `advance(2000)`; a mouse move; `advance(2999)`; `advance(1)` | `false`, `false`, then `true`: the input restarted the 3 s |
| e | edge | Faded, then a mouse move, `advance(2999)`, `advance(1)` | `false`, then `true` again |
| f | failure | Faded; click the mouse at the centre of the Pause button. In another run, tap there | The bar is back, `Pause` still shown and the movement still playing. A second click or tap there pauses |
| g | edge | Paused, scrub to 11.5, close the drawer, `Play` with the mouse, `advance(3000)`; then `advance(250)`, at most five times | Faded; then `Play` is shown, `data-time` is `12.00` and `data-faded` `false` |
| h | edge | Faded; right-click at the centre of the Pause button, then `click()` on it from script. Faded again; press there, release over the canvas, `advance(500)`, then `click()` | The script's click pauses, both times |

### SHELL-6.2: When it stays

Implemented by: T7, in `bar.spec.ts`, with the controlled clock. "Stays" means
`data-faded` `false` after `advance(3000)` and again after `advance(10000)`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Never played, one mouse move | Stays |
| b | normal | Played, then paused with the mouse | Stays |
| c | normal | Playing, the drawer open, focus moved to the stage by a press on the canvas | Stays |
| d | normal | Playing by mouse, then Tab until `Pause` has focus | Stays |
| e | normal | Focus `Play` by Tab, press Enter | `Pause` shown and focused; stays |
| f | edge | From e, Shift+Tab, so that `Home` has focus; `advance(2999)`; `advance(1)` | `false`, then `true` |
| g | edge | Faded; call `focus()` on the Pause button, without input | `data-faded` `false`; stays |
| h | edge | Playing; open and close the drawer with Enter on `More`; then press the canvas and `advance(3000)` | Stays while `More` has focus; faded after the press |
| i | edge | Playing by mouse; hold the mouse button down on `Pause`, then release it | Stays while held; the release pauses |

### SHELL-6.3: Focus after a press

Implemented by: T7, in `bar.spec.ts`, with the controlled clock.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Paused, click `Play`, leave the mouse there | `document.activeElement` is the stage; `false` at 2999 ms, `true` at 3000 ms |
| b | normal | Paused, tap `Play` | The same |
| c | edge | Click `Restart` | The same, playing from 0 |
| d | edge | Focus on `Play` by Tab, then click it with the mouse | The same: the press takes the focus away |
| e | normal | Playing; open and close the drawer with `More`, with the mouse; in another run, by touch | Focus on the stage; from the closing press, `false` at 2999 ms, `true` at 3000 ms |

Enter on `Play` is SHELL-6.2 case e.

### SHELL-6.4: Reduced motion

Implemented by: T7, in `bar.spec.ts`, with the controlled clock. A
`MutationObserver` on `data-faded` and `data-open` records, at the change, the
computed `opacity` of the bar or `visibility` of the drawer, and the number of
`getAnimations()` of that element.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | `reducedMotion: 'reduce'`; the bar fades and comes back | Every `transition-duration` of the bar is `0s`. Recorded: `0` and no animation; then `1` and none |
| b | normal | The same; the drawer opens and closes | Every `transition-duration` is `0s`. Recorded: `visible` and no animation; then `hidden` and none |
| c | edge | `reducedMotion: 'no-preference'`; the bar fades | Recorded `opacity` above `0` with at least one animation; `transition-duration` `0.3s`. This shows that a can fail |

### SHELL-7.1: The font is the app's own

Implemented by: T7, in `theme.spec.ts`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | Record every `request` while opening Home, the lesson and its drawer, and `#/session` | Each URL has the origin of `baseURL`, or the scheme `data:` or `blob:` |
| b | normal | The same visit | At least one `.woff2` response with status 200 from that origin; a face in `document.fonts` with family `Source Serif 4` and status `loaded` |
| c | normal | Computed `font-family` of both `h1`s, of `.caption` on `#/session`, and of `body` | The first three start with `"Source Serif 4"`; `body` does not name it |
| d | failure | Abort every `.woff2` request | The headings are visible, and still no request to another origin |

### SHELL-8.1: Keyboard only

Implemented by: T7, in `bar.spec.ts`. The mouse is not used. "Ring" means
`outline-style` `solid`, `outline-width` `3px`, and `outline-color`
`rgb(166, 61, 47)` in light or `rgb(229, 138, 118)` in dark.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | In both themes: open Home, Tab, Enter | `Start lesson 1` focused with the ring; the lesson opens |
| b | normal | Then Tab four times | `Home`, `Play`, `Restart`, `More`, each with the ring |
| c | normal | Enter on `More`, then Tab | `More` stays focused; then Speed, Timeline, Rotation, Front, Side, Rear, each with the ring |
| d | normal | Use them: Space on `Play`, again on `Pause`; Enter on `Restart`, then on `Pause`; ArrowDown on Speed; ArrowRight on Rotation; Enter on Side; ArrowRight on Timeline while paused at 0 | `Pause`, `Play`; playing from 0, `Play`; Speed `2`; Rotation `1`; Rotation `90`; `data-time` `0.01` |
| e | normal | Escape, then Shift+Tab back to `Home`, Enter | `More` focused with the ring; then the Home screen |
| f | edge | Click `Play` with the mouse | Neither the stage nor the button shows a ring |

### FIGURE-1.1: The figure is drawn

Implemented by: T5, in `view.test.ts` (a); T7, in `stickplus.spec.ts` (b to d),
at 1280 x 720 through `openApp`.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | The existing unit tests e and f | They pass unchanged, on the default colours. The themed colours are SHELL-2.2 a |
| b | normal | The three existing e2e tests (palette, corners and bounds, no errors), in light and in dark | The same limits with the theme's classes: the four minimums, corners `background`, `other` at most 0.15, the figure 2 px or more from each edge |
| c | normal | The examples in "Pixel classes per theme" | Each triple has its class, in both themes |
| d | edge | A picture in light, with the dark classes | Its background count is 0, so a wrong theme fails |

### FIGURE-2.2: Directions are visible from the presets

Implemented by: T7, in `stickplus.spec.ts`. The unit tests d to g stay as they
are.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | The three existing e2e tests, in light and in dark | The same limits: pictures differ in at least 300 pixels; the face marker has at least 12 joint pixels from the front, and at least 3 times those from the rear; from the side the face and the toes are to the left |

### FIGURE-15.2: Changes draw one frame

Implemented by: T5, in `view.test.ts` (j to m); T7, in `playback.spec.ts`
(n, o).

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| j | normal | `setColors(LIGHT)` added to the list of existing case a | One pending frame, one render at the next tick, none after |
| k | edge | Idle; `setColors(DARK)`, `setColors(LIGHT)`, `setAzimuth(10)` before a tick; in another run, `setColors` with the colours already set | One request and one render, both times |
| l | edge | `setColors` inside `onFrame` | One render, nothing pending |
| m | edge | Animating; `setColors` between two ticks | One render per tick, no extra request |
| n | normal | The existing `requestAnimationFrame` counter; lesson paused, wait 250 ms; `emulateMedia` light, wait 250 ms; back to dark, wait 250 ms | The count rises by exactly 1 each time |
| o | normal | The existing scrub, rotation, preset and resize tests, the drawer opened before the count | The same counts as now |

### LESSON-9.1: The lesson plays on load

Implemented by: T7, in `lesson.spec.ts`. The page and the cue times are those
of the test design of #20.

| Case | Kind | Given (fixture) | Expected |
|---|---|---|---|
| a | normal | The existing cases of `lesson.spec.ts`, opened at `/#/session` | The same results: the captions at their times, the figure moving, `completed` at `49.00` |
| b | edge | `/#/session` | No Timeline, no Speed, no `More`; Rotation, Front, Side and Rear shown |
| c | edge | The links on Home | None leads to `#/session` |
| d | edge | `/#/session` in light and in dark, controlled clock, at 1 s | The background, segment and joint minimums with the theme's classes |

This replaces case d of #20's LESSON-9.1, which compares `/` with `/?player`;
`/?player` is SHELL-1.1 case d.

## Checks outside the test files

- The e2e suite runs on Vite's dev server. T9 also opens the production build
  (`vite preview`) once in each theme: a minifier may rewrite the colours that
  `readTheme` parses.
- Between T6 and T7 the old e2e suite fails, since the page has changed.
