// @vitest-environment node
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SHIPPED_LESSONS } from '../lessons/shipped';
import recordings from './recordings.json';
import type { Recordings } from './types';

const { voices, clips }: Recordings = recordings;
const VOICE_IDS = ['bf_emma', 'af_heart', 'am_michael'];
const FOLDER = fileURLToPath(new URL('../../public/voice/', import.meta.url));

/** The texts of the spoken cues of the shipped lessons, each once. */
const SPOKEN = [
  ...new Set(
    SHIPPED_LESSONS.flatMap(({ segments }) =>
      segments.flatMap(({ cues }) => cues.filter(({ speak }) => speak).map(({ text }) => text)),
    ),
  ),
];

/** The name of a text's clip: its slug and the first 8 hex digits of its SHA-256. */
function fileName(text: string): string {
  const slug =
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40)
      .replace(/-$/, '') || 'cue';
  return `${slug}-${createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 8)}`;
}

/** An ID3 tag, or the frame sync of MPEG audio. */
const isMp3 = (bytes: Buffer): boolean =>
  bytes.toString('latin1', 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);

describe('every spoken cue is recorded', () => {
  it('VOICE-5.2 a: the list has the three voices, Emma first', () => {
    expect(voices).toEqual([
      { id: 'bf_emma', name: 'Emma (UK)', lang: 'en-GB' },
      { id: 'af_heart', name: 'Heart (US)', lang: 'en-US' },
      { id: 'am_michael', name: 'Michael (US)', lang: 'en-US' },
    ]);
  });

  it('VOICE-5.2 b: every spoken text is in the list, with a length for each voice', () => {
    expect(SPOKEN.length).toBeGreaterThan(0);

    const problems = SPOKEN.flatMap((text) => {
      if (!Object.hasOwn(clips, text)) {
        return [`${text}: not in the list`];
      }
      const { file, seconds } = clips[text];
      const found: string[] = [];
      if (file !== fileName(text)) {
        found.push(`${text}: the file is ${file}, not ${fileName(text)}`);
      }
      if (Object.keys(seconds).sort().join() !== [...VOICE_IDS].sort().join()) {
        found.push(`${text}: lengths for ${Object.keys(seconds).join()}`);
      }
      for (const [id, length] of Object.entries(seconds)) {
        if (!(length > 0)) {
          found.push(`${text}: the length for ${id} is ${length}`);
        }
      }
      return found;
    });

    expect(problems).toEqual([]);
  });

  it('VOICE-5.2 c: every text has in each voice an MP3 of the listed length', () => {
    expect(SPOKEN.length).toBeGreaterThan(0);

    const problems = SPOKEN.flatMap((text) =>
      VOICE_IDS.flatMap((id) => {
        const path = join(FOLDER, id, `${clips[text]?.file}.mp3`);
        if (!existsSync(path)) {
          return [`${text}, ${id}: no file`];
        }
        const bytes = readFileSync(path);
        if (bytes.length === 0 || !isMp3(bytes)) {
          return [`${text}, ${id}: not an MP3`];
        }
        // 48 kbit/s is 6000 bytes a second.
        const length = bytes.length / 6000;
        return Math.abs(length - clips[text].seconds[id]) <= 0.1
          ? []
          : [`${text}, ${id}: ${length} s, listed ${clips[text].seconds[id]} s`];
      }),
    );

    expect(problems).toEqual([]);
  });

  it('VOICE-5.2 d: the list and the folder hold nothing else', () => {
    expect(SPOKEN.length).toBeGreaterThan(0);

    const files = readdirSync(FOLDER, { recursive: true, withFileTypes: true })
      .filter((entry) => !entry.isDirectory())
      .map((entry) => relative(FOLDER, join(entry.parentPath, entry.name)).replaceAll('\\', '/'));

    expect(Object.keys(clips).sort()).toEqual([...SPOKEN].sort());
    expect(files.sort()).toEqual(
      VOICE_IDS.flatMap((id) => SPOKEN.map((text) => `${id}/${clips[text].file}.mp3`)).sort(),
    );
  });

  // Cases a to d hold for any list, so also for one that misses a lesson.
  it('VOICE-5.2 e: the lessons recorded are the lessons, the sample lesson and the Flows', () => {
    expect(SHIPPED_LESSONS.map(({ id }) => id).sort()).toEqual([
      'flow-lesson-1',
      'flow-lesson-2',
      'flow-main-1',
      'flow-main-2',
      'lesson-1',
      'lesson-2',
      'sample-wuji-qishi',
    ]);
  });
});
