// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/*
 * FIGURE-14.1 and the static parts of FIGURE-13.1: the pure layers (math,
 * skeleton, animation, movements, lessons) import no Three.js and no React, use
 * no browser global in code, and import only lower layers.
 */

const SRC = path.dirname(fileURLToPath(import.meta.url));
const LAYER_FOLDERS = ['math', 'skeleton', 'animation', 'movements', 'lessons'] as const;

const FORBIDDEN_GLOBALS = [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLCanvasElement',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'ResizeObserver',
  'matchMedia',
] as const;

/** What a layer may import, by folder. Test files may also use the shared test helpers. */
const ALLOWED_FOLDERS: Record<(typeof LAYER_FOLDERS)[number], readonly string[]> = {
  math: ['math'],
  skeleton: ['skeleton', 'math'],
  animation: ['animation', 'skeleton', 'math'],
  movements: ['movements', 'animation', 'skeleton', 'math'],
  lessons: ['lessons', 'movements', 'animation', 'skeleton', 'math'],
};

interface Scan {
  /** Module specifiers of the imports, exports-from, dynamic imports and requires. */
  readonly specifiers: string[];
  /** Forbidden global names found in code. */
  readonly globals: string[];
  /** The code with comments and the contents of strings and templates blanked. */
  readonly code: string;
}

/**
 * Returns the source with comments blanked (strings kept) and the source with
 * comments and string contents blanked. Template literals are strings, but the
 * code inside `${ }` is code. Newlines are kept so that positions line up.
 */
function blank(source: string): { withStrings: string; code: string } {
  let withStrings = '';
  let code = '';
  // Each frame is a template literal's text (kind 'template') or the code of a `${ }` in it.
  const frames: ({ kind: 'template' } | { kind: 'expression'; depth: number })[] = [];
  const space = (c: string) => (c === '\n' ? '\n' : ' ');
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    const top = frames[frames.length - 1];
    if (top?.kind === 'template') {
      if (c === '\\') {
        withStrings += c + (next ?? '');
        code += space(c) + space(next ?? '');
        i += 2;
      } else if (c === '`') {
        frames.pop();
        withStrings += c;
        code += c;
        i += 1;
      } else if (c === '$' && next === '{') {
        frames.push({ kind: 'expression', depth: 0 });
        withStrings += '${';
        code += '${';
        i += 2;
      } else {
        withStrings += c;
        code += space(c);
        i += 1;
      }
      continue;
    }
    if (c === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') {
        withStrings += ' ';
        code += ' ';
        i += 1;
      }
    } else if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end === -1 ? source.length : end + 2;
      for (; i < stop; i += 1) {
        withStrings += space(source[i]);
        code += space(source[i]);
      }
    } else if (c === "'" || c === '"') {
      withStrings += c;
      code += c;
      i += 1;
      while (i < source.length && source[i] !== c && source[i] !== '\n') {
        if (source[i] === '\\') {
          withStrings += source[i];
          code += ' ';
          i += 1;
        }
        withStrings += source[i];
        code += space(source[i]);
        i += 1;
      }
      withStrings += source[i] ?? '';
      code += source[i] ?? '';
      i += 1;
    } else if (c === '`') {
      frames.push({ kind: 'template' });
      withStrings += c;
      code += c;
      i += 1;
    } else {
      if (top?.kind === 'expression') {
        if (c === '{') {
          top.depth += 1;
        } else if (c === '}') {
          if (top.depth === 0) {
            frames.pop();
          } else {
            top.depth -= 1;
          }
        }
      }
      withStrings += c;
      code += c;
      i += 1;
    }
  }
  return { withStrings, code };
}

const IMPORT_PATTERNS: readonly RegExp[] = [
  // import ... from 'x', export ... from 'x' (also `import type`, `* as`, `{ a }`, default + named)
  /\b(?:import|export)\s+(?:type\s+)?(?:[\w$]+\s*,\s*)?(?:\*\s*(?:as\s+[\w$]+)?|\{[^}]*\}|[\w$]+)\s*from\s*['"]([^'"]+)['"]/g,
  // import 'x'
  /\bimport\s*['"]([^'"]+)['"]/g,
  // import('x')
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  // require('x')
  /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

function scanSource(source: string): Scan {
  const { withStrings, code } = blank(source);
  const specifiers: string[] = [];
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of withStrings.matchAll(pattern)) {
      specifiers.push(match[1]);
    }
  }
  const globals: string[] = [];
  for (const name of FORBIDDEN_GLOBALS) {
    if (new RegExp(`(?<![.\\w$])${name}(?![\\w$])`).test(code)) {
      globals.push(name);
    }
  }
  return { specifiers, globals, code };
}

const isThree = (specifier: string) => specifier === 'three' || specifier.startsWith('three/');
const isReact = (specifier: string) => /^react(-dom)?(\/|$)/.test(specifier);

interface SourceFile {
  /** Path relative to `src`, with forward slashes. */
  readonly relative: string;
  readonly folder: string;
  readonly isTest: boolean;
  readonly source: string;
}

function listFiles(directory: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFiles(full));
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function toSourceFile(full: string): SourceFile {
  const relative = path.relative(SRC, full).split(path.sep).join('/');
  return {
    relative,
    folder: relative.split('/')[0],
    isTest: /\.test\.tsx?$/.test(relative),
    source: readFileSync(full, 'utf8'),
  };
}

function readFiles(folders: readonly string[]): SourceFile[] {
  return folders.flatMap((folder) => listFiles(path.join(SRC, folder)).map(toSourceFile));
}

const LAYER_FILES = readFiles(LAYER_FOLDERS);

describe('FIGURE-14.1: the pure layers', () => {
  it('FIGURE-14.1: no pure-layer file imports three or uses a browser global in code', () => {
    expect(LAYER_FILES.length).toBeGreaterThanOrEqual(28);
    for (const file of LAYER_FILES) {
      const scan = scanSource(file.source);
      expect(scan.specifiers.filter(isThree), `${file.relative} imports three`).toEqual([]);
      expect(scan.globals, `${file.relative} uses a browser global`).toEqual([]);
    }
  });

  it('FIGURE-14.1: no pure-layer file, tests included, imports React', () => {
    expect(LAYER_FILES.some((f) => f.folder === 'lessons')).toBe(true);
    for (const file of LAYER_FILES) {
      expect(
        scanSource(file.source).specifiers.filter(isReact),
        `${file.relative} imports React`,
      ).toEqual([]);
    }
  });

  it('FIGURE-14.1: each layer imports only lower layers; packages only in tests, only vitest and node:', () => {
    for (const file of LAYER_FILES) {
      const allowed = [...ALLOWED_FOLDERS[file.folder as keyof typeof ALLOWED_FOLDERS]];
      // A test may also use the shared helpers in src/testing (not a layer) and the movements
      // it checks the engine with: the layering rule is about shipped code. No lower layer may
      // import lessons, not even in a test.
      if (file.isTest) {
        allowed.push('testing', ...LAYER_FOLDERS.filter((folder) => folder !== 'lessons'));
      }
      for (const specifier of scanSource(file.source).specifiers) {
        if (specifier.startsWith('.')) {
          const target = path
            .relative(SRC, path.resolve(SRC, path.dirname(file.relative), specifier))
            .split(path.sep)[0];
          expect(allowed, `${file.relative} imports ${specifier}`).toContain(target);
        } else {
          expect(file.isTest, `${file.relative} imports the package ${specifier}`).toBe(true);
          expect(
            specifier === 'vitest' || specifier.startsWith('node:'),
            `${file.relative} imports the package ${specifier}`,
          ).toBe(true);
        }
      }
    }
  });

  it('FIGURE-14.1: every pure-layer test file is marked for the node environment', () => {
    const tests = LAYER_FILES.filter((f) => f.isTest);
    expect(tests.length).toBeGreaterThanOrEqual(14);
    for (const file of tests) {
      expect(
        file.source.split('\n').slice(0, 5).join('\n'),
        `${file.relative} lacks the environment marker`,
      ).toContain('// @vitest-environment node');
    }
  });

  it('FIGURE-14.1: the tests run in the node environment', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('FIGURE-14.1: the scanner reports three and browser globals', () => {
    const three = (s: string) => scanSource(s).specifiers.filter(isThree);
    expect(three("import * as T from 'three'")).toEqual(['three']);
    expect(three("import type { Scene } from 'three'")).toEqual(['three']);
    expect(three("const m = import('three')")).toEqual(['three']);
    expect(three('export * from "three/addons/controls/OrbitControls.js"')).toEqual([
      'three/addons/controls/OrbitControls.js',
    ]);
    expect(three("import 'three'")).toEqual(['three']);
    expect(three("const T = require('three')")).toEqual(['three']);
    expect(scanSource('const w = window.innerWidth').globals).toEqual(['window']);
    expect(scanSource("document.createElement('canvas')").globals).toEqual(['document']);
    expect(scanSource('x instanceof HTMLElement').globals).toEqual(['HTMLElement']);
    // biome-ignore lint/suspicious/noTemplateCurlyInString: fixture source text, not a template
    expect(scanSource('const t = `${document.title} a`').globals).toEqual(['document']);
  });

  it('FIGURE-14.1: the scanner reports React and react-dom, not names that start alike', () => {
    const react = (s: string) => scanSource(s).specifiers.filter(isReact);
    expect(react("import { useState } from 'react'")).toEqual(['react']);
    expect(react("import { createRoot } from 'react-dom/client'")).toEqual(['react-dom/client']);
    expect(react("import x from './react-like'")).toEqual([]);
  });

  it('FIGURE-14.1: the scanner ignores comments, strings, longer names and member names', () => {
    const quiet = (s: string) => {
      const scan = scanSource(s);
      return [...scan.specifiers.filter(isThree), ...scan.globals];
    };
    expect(quiet('// uses window')).toEqual([]);
    expect(quiet('/* document */ const a = 1')).toEqual([]);
    expect(quiet("const s = 'window'")).toEqual([]);
    // biome-ignore lint/suspicious/noTemplateCurlyInString: fixture source text, not a template
    expect(quiet('const t = `${a} document`')).toEqual([]);
    expect(quiet('const windowSize = 3')).toEqual([]);
    expect(quiet("import { a } from './three-things'")).toEqual([]);
    expect(quiet('foo.document')).toEqual([]);
    expect(quiet("// import * as T from 'three'")).toEqual([]);
  });
});

/** A test movement is a fixture, named `movements/test-*`. Takes a path relative to `src`. */
const isTestMovement = (relative: string) => relative.startsWith('movements/test-');

/** The test movements a file imports, as paths relative to `src`. */
function testMovementsImported(relative: string, source: string): string[] {
  return scanSource(source)
    .specifiers.filter((s) => s.startsWith('.'))
    .map((s) => path.posix.join(path.posix.dirname(relative), s))
    .filter(isTestMovement);
}

/*
 * The one import allowed: the sample lesson is itself a fixture, which only the
 * tests and the development server play.
 */
const SAMPLE_LESSON_FILE = 'lessons/sample-lesson.ts';
const SAMPLE_LESSON_MOVEMENTS: readonly string[] = ['movements/test-planted'];

describe('FIGURE-13.1: the engine does not know the movements', () => {
  const NON_TEST = LAYER_FILES.filter((f) => !f.isTest);
  const ENGINE = ['skeleton/skeleton.ts', 'skeleton/limits.ts', 'skeleton/ik.ts'];

  it('FIGURE-13.1: the engine code names no movement and imports no movement', () => {
    const files = NON_TEST.filter((f) => f.folder === 'animation' || ENGINE.includes(f.relative));
    expect(files.length).toBeGreaterThanOrEqual(6);
    for (const file of files) {
      const scan = scanSource(file.source);
      expect(scan.code, file.relative).not.toMatch(/wuji|qishi|wave|taichi/i);
      expect(
        scan.specifiers.filter((s) => s.includes('/movements/') || s.startsWith('../movements')),
        `${file.relative} imports a movement`,
      ).toEqual([]);
    }
  });

  it('FIGURE-13.1: no shipped file imports a test movement', () => {
    const shipped = listFiles(SRC)
      .map(toSourceFile)
      .filter((f) => !f.isTest && f.folder !== 'testing' && !isTestMovement(f.relative));
    expect(shipped.length).toBeGreaterThanOrEqual(10);
    expect(shipped.map((f) => f.relative)).toContain('movements/wuji-qishi.ts');
    for (const file of shipped) {
      const allowed = file.relative === SAMPLE_LESSON_FILE ? SAMPLE_LESSON_MOVEMENTS : [];
      expect(
        testMovementsImported(file.relative, file.source).filter((m) => !allowed.includes(m)),
        `${file.relative} imports a test movement`,
      ).toEqual([]);
    }
  });

  it('FIGURE-13.1: the check finds any test movement by its name, and nothing else', () => {
    const found = (relative: string, specifier: string) =>
      testMovementsImported(relative, `import { X } from '${specifier}'`);
    expect(found('ui/App.tsx', '../movements/test-wave')).toEqual(['movements/test-wave']);
    expect(found('ui/App.tsx', '../movements/test-steps.ts')).toEqual(['movements/test-steps.ts']);
    expect(found('main.tsx', './movements/test-later')).toEqual(['movements/test-later']);
    expect(found('movements/wuji-qishi.ts', './test-later')).toEqual(['movements/test-later']);
    expect(found('ui/App.tsx', '../movements/wuji-qishi')).toEqual([]);
    expect(found('ui/App.tsx', './test-wave')).toEqual([]);
    expect(found('ui/App.tsx', 'test-wave')).toEqual([]);
  });
});
