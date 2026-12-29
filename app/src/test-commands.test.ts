// @vitest-environment node
/**
 * Every command under Testing in `CLAUDE.md` is a `run:` line of `app-ci.yml`,
 * with the same text and run from the repository root (#42). Gimli's Test stage
 * then takes CI's result for it; a command that differs is run a second time
 * locally, without any error. Nothing in the workflow may skip a command or hide
 * its failure. That the end-to-end commands are the whole suite is checked in
 * `e2e-parts.test.ts`.
 */

import { describe, expect, it } from 'vitest';
import { listedCommands, listedE2eParts, readRepoFile } from './testing/test-commands';

/** What keeps CI from covering the listed commands; empty when it covers them all. */
function problems(claudeMd: string, workflow: string): string[] {
  const code = workflow.replace(/^\s*#.*$/gm, '');
  const runs = [...code.matchAll(/^\s*(?:- )?run: (.+)$/gm)].map((match) => match[1].trim());
  const commands = listedCommands(claudeMd);
  const found = commands
    .filter((command) => !runs.includes(command))
    .map((command) => `not a run line of app-ci.yml: ${command}`);
  if (commands.length === 0) {
    found.push('no test commands under Testing in CLAUDE.md');
  }
  if (/^\s*(?:- )?working-directory:/m.test(code)) {
    found.push('app-ci.yml sets a working-directory');
  }
  if (/^\s*(?:- )?continue-on-error:/m.test(code)) {
    found.push('app-ci.yml sets continue-on-error');
  }
  // Only the step that uploads the report, which runs no command, has a condition.
  const withoutUploads = code.replace(
    /^ {8}if: failure\(\)\n(?= {8}uses: actions\/upload-artifact@)/gm,
    '',
  );
  for (const [, condition] of withoutUploads.matchAll(/^\s*(?:- )?if: *(.*)$/gm)) {
    found.push(`app-ci.yml has a condition: ${condition}`);
  }
  return found;
}

const CLAUDE_MD = readRepoFile('CLAUDE.md');
const APP_CI = readRepoFile('.github/workflows/app-ci.yml');

describe('the test commands in CLAUDE.md and app-ci.yml', () => {
  it('are the same, run from the repository root', () => {
    expect(listedE2eParts(CLAUDE_MD)).toEqual([
      'npm --prefix app run test:e2e:chromium-1',
      'npm --prefix app run test:e2e:chromium-2',
      'npm --prefix app run test:e2e:webkit',
      'npm --prefix app run test:e2e:webkit-real-time',
      'npm --prefix app run test:e2e:chromium-real-time',
    ]);
    expect(problems(CLAUDE_MD, APP_CI)).toEqual([]);
  });

  it('are reported by name when CI writes one differently', () => {
    const changed = APP_CI.replace('run: npm --prefix app run lint\n', 'run: npm run lint\n');
    expect(changed).not.toBe(APP_CI);
    expect(problems(CLAUDE_MD, changed)).toEqual([
      'not a run line of app-ci.yml: npm --prefix app run lint',
    ]);
  });

  it('are reported when CI sets a working-directory', () => {
    const changed = APP_CI.replace(
      '    steps:\n',
      '    defaults:\n      run:\n        working-directory: app\n    steps:\n',
    );
    expect(changed).not.toBe(APP_CI);
    expect(problems(CLAUDE_MD, changed)).toEqual(['app-ci.yml sets a working-directory']);
  });

  it.each([
    ['a step', '      - name: End-to-end tests\n', '        '],
    ['a job', '    runs-on: ubuntu-latest\n', '    '],
  ])('are reported when %s may fail or be skipped', (_, line, indent) => {
    const add = (setting: string) => APP_CI.replace(line, `${line}${indent}${setting}\n`);
    expect(add('')).not.toBe(APP_CI);
    expect(problems(CLAUDE_MD, add('continue-on-error: true'))).toEqual([
      'app-ci.yml sets continue-on-error',
    ]);
    for (const condition of ['false', 'failure()']) {
      expect(problems(CLAUDE_MD, add(`if: ${condition}`))).toEqual([
        `app-ci.yml has a condition: ${condition}`,
      ]);
    }
  });

  it('are reported when CLAUDE.md lists none', () => {
    expect(problems('# Shifu\n', APP_CI)).toEqual(['no test commands under Testing in CLAUDE.md']);
  });
});
