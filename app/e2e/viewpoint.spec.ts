/**
 * FIGURE-17: the follow-me view, in which both screens open with the figure
 * mirrored, the Mirror toggle and the Follow me button; and FIGURE-10.2, the
 * presets beside the mirroring. Cases from
 * `docs/changes/18-follow-me-view/test-design.md`.
 *
 * The figure's movement and meshes are left-right symmetric, so no picture can
 * tell whether it is mirrored. A probe of the winding order does: Three.js
 * draws a reflected mesh with the front faces clockwise.
 *
 * All cases but the one that plays on the real clock run on Playwright's
 * controlled clock, where one step of 250 ms draws at most one frame.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Locator, type Page, test } from './fixtures';
import {
  buttonOf,
  canvasOf,
  classCountsOf,
  clickBar,
  closeDrawer,
  dragCanvas,
  drawerOf,
  expectMinimums,
  imageDiffOf,
  installClock,
  linkOf,
  openApp,
  openDrawer,
  openOnClock,
  outputOf,
  readTime,
  rotate,
  rotationOf,
  scrub,
  setSpeed,
  shot,
} from './helpers';

// The theme whose pixel classes the measures use by default.
test.use({ colorScheme: 'dark' });

const lessonOf = (page: Page): Locator => page.locator('.lesson');
const mirrorOf = (page: Page): Locator => buttonOf(page, 'Mirror');

// ---------------------------------------------------------------------------
// The winding-order probe
// ---------------------------------------------------------------------------

interface Faces {
  cw: number;
  ccw: number;
}

/** A frame is 96 draws: the figure's 94 meshes, 30 of them in each hand, the ground and the grid. */
const FRAMES = {
  mirrored: { cw: 94, ccw: 2 },
  plain: { cw: 0, ccw: 96 },
} as const;

type FrameKind = keyof typeof FRAMES;

/** Counts the draws by the winding order of their front faces. Call it before `goto`. */
async function addProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen = { cw: 0, ccw: 0 };
    (window as unknown as { __faces: typeof seen }).__faces = seen;
    const proto = WebGL2RenderingContext.prototype;
    for (const name of ['drawArrays', 'drawElements'] as const) {
      const draw = proto[name] as (this: WebGL2RenderingContext, ...args: number[]) => void;
      proto[name] = function (this: WebGL2RenderingContext, ...args: number[]) {
        seen[this.getParameter(this.FRONT_FACE) === this.CW ? 'cw' : 'ccw'] += 1;
        draw.apply(this, args);
      };
    }
  });
}

const facesOf = (page: Page): Promise<Faces> =>
  page.evaluate(() => ({ ...(window as unknown as { __faces: Faces }).__faces }));

const resetFaces = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const seen = (window as unknown as { __faces: Faces }).__faces;
    seen.cw = 0;
    seen.ccw = 0;
  });

/** One step of the controlled clock, which draws the requested frame. */
async function step(page: Page, count = 1): Promise<void> {
  for (let i = 0; i < count; i++) await page.clock.fastForward(250);
}

/** The frames since the last reset, one or more, are all mirrored. */
async function expectOpensMirrored(page: Page): Promise<void> {
  await expect
    .poll(async () => {
      await step(page);
      return (await facesOf(page)).cw;
    })
    .toBeGreaterThanOrEqual(94);
  const { cw, ccw } = await facesOf(page);
  expect(cw, `${cw} clockwise and ${ccw} counter-clockwise draws`).toBe(47 * ccw);
}

/** `action` draws exactly one frame of this kind. */
async function expectFrame(
  page: Page,
  kind: FrameKind,
  action: () => Promise<unknown>,
): Promise<void> {
  await step(page);
  await resetFaces(page);
  await action();
  await step(page);
  expect(await facesOf(page), `a ${kind} frame`).toEqual(FRAMES[kind]);
}

/** Presses a button, opening the Movement screen's drawer first; one frame follows. */
async function pressGives(page: Page, name: string, kind: FrameKind): Promise<void> {
  await openDrawer(page);
  await expectFrame(page, kind, () => buttonOf(page, name).click());
}

async function expectMirror(page: Page, pressed: boolean): Promise<void> {
  await expect(mirrorOf(page)).toHaveAttribute('aria-pressed', String(pressed));
}

// ---------------------------------------------------------------------------
// Opening the screens
// ---------------------------------------------------------------------------

/** The Movement screen on the controlled clock, paused at 0, with the probe. */
async function openMovementScreen(page: Page): Promise<void> {
  await addProbe(page);
  await openOnClock(page);
}

/** A lesson's page on the controlled clock, its first frame drawn; it plays. */
async function openPlaying(page: Page, address: string): Promise<void> {
  await addProbe(page);
  await installClock(page);
  await page.goto(address);
  await expect(canvasOf(page)).toBeVisible();
  await expect(lessonOf(page)).toBeVisible();
  await step(page);
}

/** The session screen, at the sample lesson. */
const openSession = (page: Page): Promise<void> => openPlaying(page, '/#/session');
/** The session screen, at lesson 1. */
const openLesson1 = (page: Page): Promise<void> => openPlaying(page, '/#/lesson/1');

async function pauseSession(page: Page): Promise<void> {
  await buttonOf(page, 'Pause').click();
  await expect(lessonOf(page)).toHaveAttribute('data-state', 'paused');
  await step(page);
}

/** Scrubs the Movement screen's Timeline to `t` seconds and draws that frame. */
async function lessonAt(page: Page, t: number): Promise<void> {
  await scrub(page, t);
  await expect(outputOf(page)).toHaveAttribute('data-time', t.toFixed(2));
  await step(page);
}

// ---------------------------------------------------------------------------
// The controls
// ---------------------------------------------------------------------------

const cameraControls = (page: Page): Locator[] => [
  rotationOf(page),
  buttonOf(page, 'Follow me'),
  buttonOf(page, 'Front'),
  buttonOf(page, 'Side'),
  buttonOf(page, 'Rear'),
  mirrorOf(page),
];

/** The computed values of which one at least must show that Mirror is pressed. */
const pressedLook = (page: Page): Promise<string[]> =>
  mirrorOf(page).evaluate((el) => {
    const style = getComputedStyle(el);
    return ['border-top-width', 'box-shadow', 'text-decoration-line', 'font-weight'].map(
      (property) => style.getPropertyValue(property),
    );
  });

/** The order of the camera controls, their states, and the look of pressed Mirror. */
async function expectControls(page: Page): Promise<void> {
  const controls = cameraControls(page);
  for (const control of controls) await expect(control).toBeVisible();
  for (let i = 1; i < controls.length; i++) {
    const before = await controls[i - 1].elementHandle();
    const follows = await controls[i].evaluate(
      (el, previous) =>
        previous !== null &&
        (previous.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      before,
    );
    expect(follows, `control ${i} comes after control ${i - 1}`).toBe(true);
  }
  for (const control of controls.slice(1, -1)) {
    expect(await control.getAttribute('aria-pressed')).toBeNull();
  }
  await expectMirror(page, true);
  const pressed = await pressedLook(page);
  await mirrorOf(page).click();
  await expectMirror(page, false);
  await expect.poll(() => pressedLook(page)).not.toEqual(pressed);
}

// ---------------------------------------------------------------------------
// The presets beside the mirroring
// ---------------------------------------------------------------------------

test.describe('presets and mirroring', () => {
  for (const { mirrored, kind } of [
    { mirrored: true, kind: 'mirrored' },
    { mirrored: false, kind: 'plain' },
  ] as const) {
    test(`FIGURE-10.2: Front and Side leave the figure ${kind}`, async ({ page }) => {
      await openMovementScreen(page);
      await openDrawer(page);
      if (!mirrored) await pressGives(page, 'Mirror', 'plain');
      await expectMirror(page, mirrored);
      for (const [name, azimuth] of [
        ['Front', '0'],
        ['Side', '90'],
      ]) {
        await pressGives(page, name, kind);
        await expect(rotationOf(page)).toHaveValue(azimuth);
        await expectMirror(page, mirrored);
      }
    });
  }
});

// ---------------------------------------------------------------------------
// FIGURE-17.1: the screens open in the follow-me view
// ---------------------------------------------------------------------------

test.describe('opening', () => {
  for (const [screen, open] of [
    ['the Movement screen', openMovementScreen],
    ['the session screen', openSession],
    ['lesson 1', openLesson1],
  ] as const) {
    test(`FIGURE-17.1: ${screen} opens from the front, mirrored`, async ({ page }) => {
      await open(page);
      await expectOpensMirrored(page);
      await openDrawer(page);
      await expect(rotationOf(page)).toHaveValue('0');
      await expectMirror(page, true);
      for (const name of ['Follow me', 'Front', 'Side', 'Rear']) {
        expect(await buttonOf(page, name).getAttribute('aria-pressed'), name).toBeNull();
      }
    });

    test(`FIGURE-17.1: on ${screen} the controls are in order and pressed Mirror looks different`, async ({
      page,
    }) => {
      await open(page);
      await openDrawer(page);
      await expectControls(page);
    });
  }

  test('FIGURE-17.1: the Movement screen opens mirrored again after Rear and Home', async ({
    page,
  }) => {
    await openMovementScreen(page);
    await pressGives(page, 'Rear', 'plain');
    await linkOf(page, 'Home').click();
    await expect(linkOf(page, 'Start lesson 1')).toBeVisible();
    await resetFaces(page);
    await page.goBack();
    await expect(canvasOf(page)).toBeVisible();
    await expectOpensMirrored(page);
    await openDrawer(page);
    await expect(rotationOf(page)).toHaveValue('0');
    await expectMirror(page, true);
  });

  test('FIGURE-17.1: the session screen opens mirrored again after a reload', async ({ page }) => {
    await openSession(page);
    await openDrawer(page);
    await mirrorOf(page).click();
    await expectMirror(page, false);
    await page.reload();
    await expect(canvasOf(page)).toBeVisible();
    await openDrawer(page);
    await expectMirror(page, true);
    await expectOpensMirrored(page);
  });

  test('FIGURE-17.1: a change of the colour scheme keeps the figure mirrored', async ({ page }) => {
    await openMovementScreen(page);
    await openDrawer(page);
    await step(page);
    await resetFaces(page);
    await page.emulateMedia({ colorScheme: 'light' });
    await expectOpensMirrored(page);
    await expectMirror(page, true);
  });
});

// ---------------------------------------------------------------------------
// FIGURE-17.2: the Mirror toggle
// ---------------------------------------------------------------------------

/** Presses Mirror twice on a mirrored figure; neither the view nor the time moves. */
async function expectToggles(page: Page, azimuth: string, time: string): Promise<void> {
  for (const [kind, pressed] of [
    ['plain', false],
    ['mirrored', true],
  ] as const) {
    await pressGives(page, 'Mirror', kind);
    await expectMirror(page, pressed);
    await expect(rotationOf(page)).toHaveValue(azimuth);
    await expect(outputOf(page)).toHaveAttribute('data-time', time);
  }
}

test.describe('mirror toggle', () => {
  test('FIGURE-17.2: Mirror turns the mirroring off and on again', async ({ page }) => {
    await openMovementScreen(page);
    await openDrawer(page);
    await expectMirror(page, true);
    await expect(rotationOf(page)).toHaveValue('0');
    await expect(outputOf(page)).toHaveAttribute('data-time', '0.00');
    await expectToggles(page, '0', '0.00');
  });

  test('FIGURE-17.2: Mirror keeps a turned view and a time in the movement', async ({ page }) => {
    await openMovementScreen(page);
    await lessonAt(page, 6);
    await rotate(page, 45);
    await step(page);
    await expectToggles(page, '45', '6.00');
  });

  test('FIGURE-17.2: the mirrored and unmirrored figure give the same picture, not inside out', async ({
    page,
  }) => {
    await openMovementScreen(page);
    await lessonAt(page, 6);
    let mirrored = true;
    for (const azimuth of [0, 45, 90]) {
      await rotate(page, azimuth);
      await step(page);
      const before = await shot(page);
      await pressGives(page, 'Mirror', mirrored ? 'plain' : 'mirrored');
      mirrored = !mirrored;
      await expectMirror(page, mirrored);
      const after = await shot(page);
      expect(await imageDiffOf(page, before, after, 24), `at ${azimuth}`).toBeLessThanOrEqual(50);
      for (const png of [before, after]) {
        expectMinimums(await classCountsOf(page, png), ['segment', 'joint']);
      }
    }
  });

  test('FIGURE-17.2: turning the camera and the drawer leave Mirror off', async ({ page }) => {
    await openMovementScreen(page);
    await pressGives(page, 'Mirror', 'plain');
    await rotate(page, 200);
    await step(page);
    await expectMirror(page, false);
    await resetFaces(page);
    await dragCanvas(page, 120, 0);
    await step(page);
    await openDrawer(page);
    await expect(rotationOf(page)).not.toHaveValue('200');
    await expectMirror(page, false);
    await closeDrawer(page);
    await openDrawer(page);
    await expectMirror(page, false);
    const { cw, ccw } = await facesOf(page);
    expect(cw).toBe(0);
    expect(ccw).toBeGreaterThanOrEqual(40);
  });

  test('FIGURE-17.2: Mirror leaves the movement playing', { tag: '@real-time' }, async ({
    page,
  }) => {
    await openApp(page);
    // Half speed: the actions take a part of the 16 s of the movement on a slow machine.
    await setSpeed(page, '0.5');
    await clickBar(page, 'Play');
    const times = [await readTime(page)];
    for (const pressed of [false, true]) {
      await openDrawer(page);
      await mirrorOf(page).click();
      times.push(await readTime(page));
      await expectMirror(page, pressed);
      await expect(buttonOf(page, 'Pause')).toBeVisible();
      times.push(await readTime(page));
    }
    expect(times, `${times.join(', ')}`).toEqual([...times].sort((a, b) => a - b));
    const last = times[times.length - 1];
    await expect.poll(() => readTime(page)).toBeGreaterThan(last);
  });

  test('FIGURE-17.2: Mirror leaves a paused session where it is', async ({ page }) => {
    await openSession(page);
    await step(page, 8);
    await pauseSession(page);
    const state = () =>
      lessonOf(page).evaluate((el) =>
        ['data-time', 'data-state', 'data-segment'].map((name) => el.getAttribute(name)),
      );
    const before = await state();
    for (const [kind, pressed] of [
      ['plain', false],
      ['mirrored', true],
    ] as const) {
      await pressGives(page, 'Mirror', kind);
      await expectMirror(page, pressed);
      await expect(rotationOf(page)).toHaveValue('0');
      expect(await state()).toEqual(before);
    }
  });

  test('FIGURE-17.2: Mirror leaves a playing session playing', async ({ page }) => {
    await openSession(page);
    await step(page, 8);
    const time = Number(await lessonOf(page).getAttribute('data-time'));
    await openDrawer(page);
    await resetFaces(page);
    await mirrorOf(page).click();
    await step(page);
    await expect(lessonOf(page)).toHaveAttribute('data-time', (time + 0.25).toFixed(2));
    expect(await facesOf(page)).toEqual(FRAMES.plain);
    await expect(lessonOf(page)).toHaveAttribute('data-state', 'playing');
    await expect(rotationOf(page)).toHaveValue('0');
  });

  test('FIGURE-17.2: Space and Enter toggle Mirror, which keeps the focus', async ({ page }) => {
    await openMovementScreen(page);
    const tabTo = async (target: Locator) => {
      for (let i = 0; i < 16; i++) {
        if (await target.evaluate((el) => el === document.activeElement)) return;
        await page.keyboard.press('Tab');
      }
      await expect(target).toBeFocused();
    };
    await tabTo(buttonOf(page, 'More'));
    await page.keyboard.press('Enter');
    await expect(drawerOf(page)).toHaveAttribute('data-open', 'true');
    await expect(drawerOf(page)).toBeVisible();
    await tabTo(mirrorOf(page));
    for (const [key, kind, pressed] of [
      ['Space', 'plain', false],
      ['Enter', 'mirrored', true],
    ] as const) {
      await expectFrame(page, kind, () => page.keyboard.press(key));
      await expectMirror(page, pressed);
      await expect(mirrorOf(page)).toBeFocused();
      await expect(mirrorOf(page)).toHaveCSS('outline-style', 'solid');
      await expect(mirrorOf(page)).toHaveCSS('outline-width', '3px');
      await expect(mirrorOf(page)).toHaveCSS('outline-color', 'rgb(229, 138, 118)');
    }
  });

  test('FIGURE-17.2: screenshots of the mirrored, unmirrored and rear views and the controls', async ({
    page,
  }, testInfo) => {
    const evidenceDir =
      process.env.SHIFU_EVIDENCE === '1'
        ? // The config file is in app/; the change folder is beside app/.
          path.resolve(
            path.dirname(testInfo.config.configFile ?? ''),
            '../docs/changes/18-follow-me-view/evidence',
          )
        : null;
    const keep = async (file: string, png: Buffer) => {
      await testInfo.attach(file, { body: png, contentType: 'image/png' });
      if (evidenceDir !== null) {
        mkdirSync(evidenceDir, { recursive: true });
        writeFileSync(path.join(evidenceDir, file), png);
      }
    };
    const picture = async (file: string) => {
      const png = await shot(page);
      expectMinimums(await classCountsOf(page, png), ['segment', 'joint']);
      await keep(file, png);
    };

    await openMovementScreen(page);
    await expectOpensMirrored(page);
    await picture('viewpoint-mirrored.png');
    await pressGives(page, 'Mirror', 'plain');
    await picture('viewpoint-unmirrored.png');
    await pressGives(page, 'Rear', 'plain');
    await picture('viewpoint-rear.png');
    await pressGives(page, 'Follow me', 'mirrored');
    await expectMirror(page, true);
    await keep('viewpoint-controls.png', await page.screenshot({ animations: 'disabled' }));
  });
});

// ---------------------------------------------------------------------------
// FIGURE-17.3: Rear and Follow me
// ---------------------------------------------------------------------------

/** A press of `name` gives this azimuth, state of Mirror and kind of frame. */
async function expectView(
  page: Page,
  name: string,
  azimuth: string,
  mirrored: boolean,
): Promise<void> {
  await pressGives(page, name, mirrored ? 'mirrored' : 'plain');
  await expect(rotationOf(page)).toHaveValue(azimuth);
  await expectMirror(page, mirrored);
}

test.describe('rear and follow me', () => {
  test('FIGURE-17.3: Rear shows the figure from behind unmirrored, and Follow me brings back the follow-me view', async ({
    page,
  }) => {
    await openMovementScreen(page);
    await expectView(page, 'Rear', '180', false);
    await expectView(page, 'Follow me', '0', true);
  });

  test('FIGURE-17.3: Follow me works from any view, and a second time', async ({ page }) => {
    await openMovementScreen(page);
    await pressGives(page, 'Mirror', 'plain');
    await rotate(page, 137);
    await expect(rotationOf(page)).toHaveValue('137');
    await expectMirror(page, false);
    await expectView(page, 'Follow me', '0', true);
    await expectView(page, 'Follow me', '0', true);
  });

  test('FIGURE-17.3: Mirror mirrors the view from behind, after Rear pressed twice', async ({
    page,
  }) => {
    await openMovementScreen(page);
    await expectView(page, 'Rear', '180', false);
    await expectView(page, 'Rear', '180', false);
    await expectView(page, 'Mirror', '180', true);
  });

  test('FIGURE-17.3: in the session, Enter on Rear and on Follow me do the same', async ({
    page,
  }) => {
    await openSession(page);
    await pauseSession(page);
    await openDrawer(page);
    for (const [name, azimuth, mirrored] of [
      ['Rear', '180', false],
      ['Follow me', '0', true],
    ] as const) {
      await buttonOf(page, name).focus();
      await expectFrame(page, mirrored ? 'mirrored' : 'plain', () => page.keyboard.press('Enter'));
      await expect(rotationOf(page)).toHaveValue(azimuth);
      await expectMirror(page, mirrored);
    }
  });
});
