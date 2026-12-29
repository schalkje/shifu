/** What the checks of the test commands in `CLAUDE.md` share. */

import { readFileSync } from 'node:fs';

/** A file of the repository, by its path from the root, with `\n` line ends. */
export function readRepoFile(path: string): string {
  return readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8').replaceAll(
    '\r\n',
    '\n',
  );
}

/** The first backticked text of each bullet under the level-2 heading Testing. */
export function listedCommands(claudeMd: string): string[] {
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

/** The listed commands that run end-to-end tests: the parts of the suite. */
export function listedE2eParts(claudeMd: string): string[] {
  return listedCommands(claudeMd).filter((command) => / run test:e2e(:|$)/.test(command));
}
