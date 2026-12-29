// @vitest-environment node
/**
 * The end-to-end commands under Testing in `CLAUDE.md`, which CI spreads over
 * machines (`test-commands.test.ts`), are together the whole suite: every
 * test of `npm run test:e2e` is in exactly one of them (#85). Playwright only
 * lists the tests here, which needs no browser and no server.
 */

import { exec } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, describe, expect, it } from 'vitest';
import { listedE2eParts, readRepoFile } from './testing/test-commands';

const WHOLE_SUITE = 'npm --prefix app run test:e2e';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

interface Suite {
  title: string;
  specs?: {
    title: string;
    file: string;
    line: number;
    column: number;
    tests: { projectName: string }[];
  }[];
  suites?: Suite[];
}

interface Report {
  errors: { message?: string }[];
  suites: Suite[];
}

/** Every test of a report, by project, place and full title. */
function testsOf(report: Report): string[] {
  if (report.errors.length > 0) {
    throw new Error(`Playwright reported: ${report.errors.map((e) => e.message).join('; ')}`);
  }
  const collect = (suite: Suite, titles: string[]): string[] => [
    ...(suite.specs ?? []).flatMap((spec) =>
      spec.tests.map(
        (test) =>
          `[${test.projectName}] ${spec.file}:${spec.line}:${spec.column} ${[...titles, spec.title].join(' › ')}`,
      ),
    ),
    ...(suite.suites ?? []).flatMap((child) => collect(child, [...titles, child.title])),
  ];
  const tests = report.suites.flatMap((suite) => collect(suite, []));
  if (tests.length === 0) {
    throw new Error('Playwright listed no tests');
  }
  return tests;
}

/** The tests a command would run. Rejects when the command fails. */
async function listTests(command: string): Promise<string[]> {
  // Listings that run at the same time and fill one empty cache can report wrong
  // line numbers, so each has its own.
  const cache = await mkdtemp(join(tmpdir(), 'shifu-e2e-parts-'));
  try {
    const { stdout } = await promisify(exec)(`${command} -- --list --reporter=json`, {
      cwd: ROOT,
      env: {
        ...process.env,
        PLAYWRIGHT_TRANSFORM_CACHE_DIR: cache,
        // Without it npm prints the script's name in front of the report.
        npm_config_loglevel: 'silent',
      },
      maxBuffer: 64 * 1024 * 1024,
    });
    return testsOf(JSON.parse(stdout));
  } finally {
    await rm(cache, { recursive: true, force: true });
  }
}

/** What keeps the parts from being the whole suite; empty when they are. */
function differences(whole: string[], parts: string[][]): string[] {
  const all = new Set(whole);
  const counts = new Map<string, number>();
  for (const test of parts.flat()) {
    counts.set(test, (counts.get(test) ?? 0) + 1);
  }
  return [
    ...whole.filter((test) => !counts.has(test)).map((test) => `in no part: ${test}`),
    ...[...counts].filter(([, count]) => count > 1).map(([test]) => `in several parts: ${test}`),
    ...[...counts.keys()]
      .filter((test) => !all.has(test))
      .map((test) => `not in the whole suite: ${test}`),
  ];
}

describe('the end-to-end commands in CLAUDE.md', () => {
  let whole: string[] = [];
  let parts: string[][] = [];

  beforeAll(async () => {
    const commands = listedE2eParts(readRepoFile('CLAUDE.md'));
    [whole, ...parts] = await Promise.all([WHOLE_SUITE, ...commands].map(listTests));
  }, 60_000);

  it('run every test of the suite exactly once', () => {
    expect(parts.length).toBeGreaterThan(1);
    expect(differences(whole, parts)).toEqual([]);
  });

  it('are reported when a part is left out', () => {
    for (const left of parts) {
      const found = differences(
        whole,
        parts.filter((part) => part !== left),
      );
      expect(found).toEqual(
        whole.filter((test) => left.includes(test)).map((test) => `in no part: ${test}`),
      );
    }
  });

  it('are reported when a part is listed twice', () => {
    expect(differences(whole, [...parts, parts[0]]).sort()).toEqual(
      parts[0].map((test) => `in several parts: ${test}`).sort(),
    );
  });

  it('are reported when a project is in no part', () => {
    const added = '[firefox] home.spec.ts:1:1 a test';
    expect(differences([...whole, added], parts)).toEqual([`in no part: ${added}`]);
  });
});

describe('listing the tests', () => {
  it('fails when the command fails', async () => {
    await expect(listTests('npm --prefix app run test:e2e:none')).rejects.toThrow();
  }, 60_000);

  it('fails on an error in the report', () => {
    expect(() => testsOf({ errors: [{ message: 'no such file' }], suites: [] })).toThrow(
      'Playwright reported: no such file',
    );
  });

  it('fails when there are no tests', () => {
    expect(() => testsOf({ errors: [], suites: [] })).toThrow('Playwright listed no tests');
  });
});
