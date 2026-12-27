// @vitest-environment node
/**
 * Every command under Testing in `CLAUDE.md` is a `run:` line of `app-ci.yml`,
 * with the same text and run from the repository root (#42). Gimli's Test stage
 * then takes CI's result for it; a command that differs is run a second time
 * locally, without any error.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const readRepoFile = (path: string) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');

/** The first backticked text of each bullet under the level-2 heading Testing. */
function listedCommands(claudeMd: string): string[] {
  const start = claudeMd.search(/^## Testing$/m);
  if (start === -1) {
    return [];
  }
  const section = claudeMd
    .slice(start)
    .replace(/^.*\n/, '')
    .split(/^#{1,2} /m)[0];
  return [...section.matchAll(/^- [^`\n]*`([^`\n]+)`/gm)].map((match) => match[1]);
}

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
  return found;
}

const CLAUDE_MD = readRepoFile('CLAUDE.md');
const APP_CI = readRepoFile('.github/workflows/app-ci.yml');

describe('the test commands in CLAUDE.md and app-ci.yml', () => {
  it('are the same, run from the repository root', () => {
    expect(listedCommands(CLAUDE_MD)).toContain('npm --prefix app run test:e2e');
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

  it('are reported when CLAUDE.md lists none', () => {
    expect(problems('# Shifu\n', APP_CI)).toEqual(['no test commands under Testing in CLAUDE.md']);
  });
});
