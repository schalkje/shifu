// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PlaybackSpeed } from '../animation/types';
import { SHIPPED_LESSONS } from '../lessons/shipped';
import type { Cue, Lesson, LessonSegment } from '../lessons/types';
import { TEST_PLANTED } from '../movements/test-planted';
import type { StickPlusJointName } from '../skeleton/types';
import { cuesThatDoNotFit, longestRecording, type SecondsOf } from './fit';
import recordings from './recordings.json';
import type { Recordings } from './types';

/** Made-up lengths, in seconds. */
const LENGTHS = new Map([
  ['We will raise and lower the arms.', 3.1],
  ['Raise and lower the arms.', 2.3],
  ['Breathe in as the arms rise.', 2.7],
  ['Keep the shoulders relaxed.', 1.9],
  ['Hold here and breathe softly.', 2.3],
  ['Now move along with the figure.', 2.7],
  ['Breathe in, arms up.', 1.9],
  ['Breathe out, arms down.', 1.9],
  ['Stand still.', 1.1],
]);
const secondsOf: SecondsOf = (text) => LENGTHS.get(text);

const cue = (at: number, text: string, speak = true): Cue => ({
  at,
  text,
  breath: 'none',
  speak,
});

/** A lesson of these segments on a movement of 12 s. */
const lesson = (...segments: LessonSegment[]): Lesson<StickPlusJointName> => ({
  id: 'fixture',
  title: 'Fixture',
  movement: { ...TEST_PLANTED, duration: 12 },
  segments,
});

const explain = (duration: number, ...cues: Cue[]): LessonSegment => ({
  kind: 'explain',
  time: 0,
  duration,
  cues,
});

/** A range of 2 s of the movement. */
const demonstrate = (speed: PlaybackSpeed, ...cues: Cue[]): LessonSegment => ({
  kind: 'demonstrate',
  from: 0,
  to: 2,
  speed,
  repeat: 1,
  cues,
});

describe('the cues fit their time', () => {
  it.each(SHIPPED_LESSONS)('VOICE-5.1 a: every spoken cue of $id fits', (shipped) => {
    expect(cuesThatDoNotFit(shipped, longestRecording(recordings))).toEqual([]);
  });

  it('VOICE-5.1 b: finds the three cues that did not fit', () => {
    const before = lesson(
      explain(
        3,
        cue(0, 'We will raise and lower the arms.'),
        cue(1.5, 'Watch the figure first.', false),
      ),
      {
        kind: 'demonstrate',
        from: 2,
        to: 6,
        speed: 0.5,
        repeat: 2,
        cues: [cue(2.5, 'Breathe in as the arms rise.'), cue(5, 'Keep the shoulders relaxed.')],
      },
      { kind: 'hold', time: 6, duration: 2, cues: [cue(0.5, 'Hold here and breathe softly.')] },
      {
        kind: 'practise',
        repeat: 2,
        cues: [
          cue(0, 'Now move along with the figure.'),
          cue(2, 'Breathe in, arms up.'),
          cue(6, 'Breathe out, arms down.'),
          cue(10, 'Stand still.'),
        ],
      },
    );

    expect(cuesThatDoNotFit(before, secondsOf)).toEqual([
      {
        segment: 0,
        cue: 0,
        text: 'We will raise and lower the arms.',
        needed: 3.1,
        available: 3,
      },
      { segment: 2, cue: 0, text: 'Hold here and breathe softly.', needed: 2.3, available: 1.5 },
      { segment: 3, cue: 0, text: 'Now move along with the figure.', needed: 2.7, available: 2 },
    ]);
  });

  it('VOICE-5.1 d: a cue that takes exactly its time fits, and no less', () => {
    const stand = cue(0, 'Stand still.');

    expect(cuesThatDoNotFit(lesson(explain(1.1, stand)), secondsOf)).toEqual([]);
    expect(cuesThatDoNotFit(lesson(explain(1.09, stand)), secondsOf)).toMatchObject([
      { needed: 1.1, available: 1.09 },
    ]);
  });

  it('VOICE-5.1 e: a demonstration at a lower speed gives more time', () => {
    const five = cue(0, 'Raise and lower the arms.');

    expect(cuesThatDoNotFit(lesson(demonstrate(0.5, five)), secondsOf)).toEqual([]);
    expect(cuesThatDoNotFit(lesson(demonstrate(1, five)), secondsOf)).toMatchObject([
      { available: 2 },
    ]);
  });

  it('VOICE-5.1 f: the time runs to the next spoken cue, past a silent one', () => {
    const six = cue(0, 'Breathe in as the arms rise.');
    const silent = cue(1, 'Watch the figure first.', false);
    const withNextAt = (at: number) => lesson(explain(10, six, silent, cue(at, 'Stand still.')));

    expect(cuesThatDoNotFit(withNextAt(3), secondsOf)).toEqual([]);
    expect(cuesThatDoNotFit(withNextAt(2), secondsOf)).toMatchObject([{ cue: 0, available: 2 }]);
  });

  it('VOICE-5.1 g: a silent cue needs no time', () => {
    const silent = cue(0, 'Watch the figure first.', false);

    expect(cuesThatDoNotFit(lesson(explain(1, silent)), () => undefined)).toEqual([]);
  });

  it('VOICE-5.1 h: a practice cue has until the end of its repetition, listed once', () => {
    const practise: LessonSegment = {
      kind: 'practise',
      repeat: 2,
      cues: [cue(11, 'Stand still.')],
    };

    expect(cuesThatDoNotFit(lesson(practise), secondsOf)).toMatchObject([{ available: 1 }]);
  });

  it('VOICE-5.1 i: a spoken cue without a recording does not fit', () => {
    const unrecorded = lesson(explain(10, cue(0, 'Not recorded.')));

    expect(cuesThatDoNotFit(unrecorded, () => undefined)).toEqual([
      {
        segment: 0,
        cue: 0,
        text: 'Not recorded.',
        needed: Number.POSITIVE_INFINITY,
        available: 10,
      },
    ]);
  });
});

describe('the longest recording of a text', () => {
  /** The made-up list of the test design. */
  const list: Recordings = {
    voices: [
      { id: 'bf_emma', name: 'Emma (UK)', lang: 'en-GB' },
      { id: 'af_heart', name: 'Heart (US)', lang: 'en-US' },
      { id: 'am_michael', name: 'Michael (US)', lang: 'en-US' },
    ],
    clips: {
      'One.': { file: 'one-00000001', seconds: { bf_emma: 1, af_heart: 1.2, am_michael: 1.1 } },
      'Two.': { file: 'two-00000002', seconds: { bf_emma: 2, af_heart: 2, am_michael: 2 } },
    },
  };

  it('VOICE-5.1 j: is the longest over the voices, and none for an unlisted text', () => {
    const longest = longestRecording(list);

    expect(['One.', 'Two.', 'Gone.', 'constructor'].map(longest)).toEqual([
      1.2,
      2,
      undefined,
      undefined,
    ]);
  });

  it('VOICE-5.1 k: is unknown when a voice has no length', () => {
    const partly: Recordings = {
      ...list,
      clips: { 'One.': { file: 'one-00000001', seconds: { bf_emma: 1, af_heart: 1.2 } } },
    };

    expect(longestRecording(partly)('One.')).toBeUndefined();
  });
});
