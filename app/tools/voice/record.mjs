/**
 * Records the spoken cues of the shipped lessons (decisions 1, 2, 9, 10 and 11
 * of `docs/changes/58-recorded-voice/design.md`). Run it from the repository
 * root with `npm --prefix app run voice:record`, which installs the tools first.
 *
 * It makes the clips that are missing, or all of them with `--all`, writes
 * their list to `src/voice/recordings.json` and removes the clips no lesson
 * uses. With nothing missing it does not load the model and changes no file.
 */

import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const TOOL = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(TOOL, '../..');
const CLIPS = path.join(APP, 'public/voice');
const LIST = path.join(APP, 'src/voice/recordings.json');

/** The first is the app's default. */
const VOICES = [
  { id: 'bf_emma', name: 'Emma (UK)', lang: 'en-GB' },
  { id: 'af_heart', name: 'Heart (US)', lang: 'en-US' },
  { id: 'am_michael', name: 'Michael (US)', lang: 'en-US' },
];

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const REVISION = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';
/** A little slower than normal, as a teacher speaks. */
const SPEED = 0.92;

const SAMPLE_RATE = 24000;
const BITRATE = 48;
/** Quieter than this counts as silence at the ends of a clip. */
const SILENCE = 0.005;
/** The silence left at each end, so that no sound is clipped. */
const PADDING = 0.05 * SAMPLE_RATE;

const all = process.argv.includes('--all');

/** The spoken texts of the shipped lessons, each once, in order of first appearance. */
async function spokenTexts() {
  // The app's own Vite reads the lessons, which are TypeScript.
  const vite = await createServer({
    root: APP,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { SHIPPED_LESSONS } = await vite.ssrLoadModule('/src/lessons/shipped.ts');
    const cues = SHIPPED_LESSONS.flatMap((lesson) => lesson.segments).flatMap(
      (segment) => segment.cues,
    );
    return [...new Set(cues.filter((cue) => cue.speak).map((cue) => cue.text))];
  } finally {
    await vite.close();
  }
}

/** A changed text is another file, so that no browser plays the old one from its cache. */
function clipName(text) {
  const slug =
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40)
      .replace(/-$/, '') || 'cue';
  return `${slug}-${createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 8)}`;
}

const clipPath = (voice, file) => path.join(CLIPS, voice, `${file}.mp3`);

/** A file is there completely or not at all, also when the run stops half way. */
function writeWhole(target, data) {
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(`${target}.tmp`, data);
  renameSync(`${target}.tmp`, target);
}

/**
 * The length of one of our MP3s, from its frames: what a browser is given to
 * play, the encoder's padding included.
 */
function mp3Seconds(file) {
  const bytes = readFileSync(file);
  let frames = 0;
  let at = 0;
  while (at < bytes.length) {
    // MPEG-2 Layer III, 48 kbit/s, 24 kHz: 576 samples in 144 bytes, or 145.
    if (bytes[at] !== 0xff || bytes[at + 1] !== 0xf3 || (bytes[at + 2] & 0xfc) !== 0x64) {
      throw new Error(`${file}: no MP3 frame at byte ${at}; make it again with --all`);
    }
    at += 144 + ((bytes[at + 2] >> 1) & 1);
    frames += 1;
  }
  return Math.round((frames * 576 * 1000) / SAMPLE_RATE) / 1000;
}

/** Cuts the silence at both ends, which would delay the voice and lengthen the cue. */
function trim(audio) {
  const first = audio.findIndex((sample) => Math.abs(sample) > SILENCE);
  if (first < 0) {
    throw new Error('the model made only silence');
  }
  const last = audio.findLastIndex((sample) => Math.abs(sample) > SILENCE);
  return audio.slice(Math.max(0, first - PADDING), last + 1 + PADDING);
}

/** Loads the model and returns a function that records one text. */
async function createRecorder() {
  const [{ env }, { KokoroTTS }, { createMp3Encoder }] = await Promise.all([
    import('@huggingface/transformers'),
    import('kokoro-js'),
    import('wasm-media-encoders'),
  ]);
  // kokoro-js passes no revision, so it is set in the address. The cache is named
  // by revision, as the library's own would hand out whatever it got before.
  env.remotePathTemplate = `{model}/resolve/${REVISION}/`;
  env.cacheDir = path.join(TOOL, '.cache', REVISION);
  env.allowLocalModels = false;
  env.useBrowserCache = false;
  console.log(`Loading ${MODEL} at ${REVISION}`);
  const tts = await KokoroTTS.from_pretrained(MODEL, { dtype: 'q8', device: 'cpu' });

  return async (text, voice) => {
    const { audio, sampling_rate } = await tts.generate(text, { voice, speed: SPEED });
    if (sampling_rate !== SAMPLE_RATE) {
      throw new Error(`the model made ${sampling_rate} Hz, not ${SAMPLE_RATE}`);
    }
    // One encoder for each clip, as it carries state from one call to the next.
    const encoder = await createMp3Encoder();
    encoder.configure({ sampleRate: SAMPLE_RATE, channels: 1, bitrate: BITRATE });
    // Each result is a view of the encoder's memory: copy it before the next call.
    const body = Buffer.from(encoder.encode([trim(audio)]));
    return Buffer.concat([body, Buffer.from(encoder.finalize())]);
  };
}

/** Removes every file under `folder` that is not wanted, and the folders left empty. */
function removeOthers(folder, wanted) {
  let removed = 0;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      removed += removeOthers(full, wanted);
      if (readdirSync(full).length === 0) {
        rmdirSync(full);
      }
    } else if (!wanted.has(full)) {
      rmSync(full);
      console.log(`removed ${path.relative(APP, full)}`);
      removed += 1;
    }
  }
  return removed;
}

const texts = await spokenTexts();
const wanted = texts.flatMap((text) =>
  VOICES.map((voice) => ({ text, voice: voice.id, path: clipPath(voice.id, clipName(text)) })),
);
const missing = all ? wanted : wanted.filter((clip) => !existsSync(clip.path));

if (missing.length > 0) {
  const record = await createRecorder();
  for (const [index, clip] of missing.entries()) {
    writeWhole(clip.path, await record(clip.text, clip.voice));
    console.log(
      `made ${index + 1}/${missing.length}: ${clip.voice} ${mp3Seconds(clip.path)} s "${clip.text}"`,
    );
  }
}

const removed = existsSync(CLIPS) ? removeOthers(CLIPS, new Set(wanted.map((c) => c.path))) : 0;

const clips = Object.fromEntries(
  texts.map((text) => {
    const file = clipName(text);
    const seconds = VOICES.map(({ id }) => [id, mp3Seconds(clipPath(id, file))]);
    return [text, { file, seconds: Object.fromEntries(seconds) }];
  }),
);
const list = `${JSON.stringify({ voices: VOICES, clips }, null, 2)}\n`;
const changed = !existsSync(LIST) || readFileSync(LIST, 'utf8') !== list;
if (changed) {
  writeWhole(LIST, list);
}

console.log(
  `${missing.length} made, ${wanted.length - missing.length} kept, ${removed} removed; ` +
    `${path.relative(APP, LIST)} ${changed ? 'written' : 'unchanged'}`,
);
