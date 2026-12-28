# Voice

Part of the [Shifu specs](../README.md).

- **Prefix:** `VOICE`
- **Implemented by:** `app/src/voice/`, `app/src/ui/`, `app/tools/voice/`,
  `app/public/voice/`.

The app speaks the cues of a session, so you can follow it without reading.
"Speech" in this spec means the recording of a cue; why it is recorded is in
[ADR 0014](../../adr/0014-recorded-voice.md). Cues, captions and sessions are in
the [lessons spec](../lessons/spec.md).

## Requirements

### Requirement VOICE-1: Spoken cues

While a session plays, the app SHALL speak each cue marked to be spoken, when
it starts and with the words of its caption. It SHALL play a recording made
beforehand, not the browser's speech.

#### Scenario VOICE-1.1: Each cue once

- **WHEN** a cue marked to be spoken becomes active while the session plays
- **THEN** the recording of its caption text in the chosen voice is played once
- **AND** it is played again on each repetition, and a cue not marked is never spoken

**Verified by:** [`voice.test.ts`](../../../app/src/voice/voice.test.ts), [`recorded.test.ts`](../../../app/src/voice/recorded.test.ts), [`voice.spec.ts`](../../../app/e2e/voice.spec.ts)

#### Scenario VOICE-1.2: Speech never falls behind

- **WHEN** a cue starts while another is still being spoken
- **THEN** the one before is cut off
- **AND** the session's time is the same as without speech

**Verified by:** [`voice.test.ts`](../../../app/src/voice/voice.test.ts)

### Requirement VOICE-2: Speech stops with the session

The app SHALL stop speaking at once when the session stops or moves on.

#### Scenario VOICE-2.1: Pause and resume

- **WHEN** the user pauses while a cue is being spoken, and resumes
- **THEN** speech stops at the pause, and the cue is spoken again from its start
- **AND** a cue that was finished before the pause, or is no longer the caption, is not spoken again

**Verified by:** [`voice.test.ts`](../../../app/src/voice/voice.test.ts), [`voice.spec.ts`](../../../app/e2e/voice.spec.ts)

#### Scenario VOICE-2.2: Moving on and leaving

- **WHEN** the user goes to another segment or exits, the segment or the session ends, or the screen is left
- **THEN** speech stops

**Verified by:** [`voice.test.ts`](../../../app/src/voice/voice.test.ts), [`voice.spec.ts`](../../../app/e2e/voice.spec.ts)

#### Scenario VOICE-2.3: Putting the page away

- **WHEN** the page is hidden or closed while the session plays, for example by locking the phone or switching to another app
- **THEN** the session pauses and speech stops
- **AND** back on the page, the session stays paused until the user plays it

**Verified by:** [`voice.spec.ts`](../../../app/e2e/voice.spec.ts)

### Requirement VOICE-3: Voice settings

The user SHALL be able to mute the voice and to choose one of three: Emma (UK),
Heart (US) and Michael (US). The app SHALL remember both.

#### Scenario VOICE-3.1: Mute

- **WHEN** the user presses "Mute"
- **THEN** speech stops, no cue is spoken until it is pressed again, and the captions stay
- **AND** pressed again, the cue on screen is spoken from its start, unless it was finished
- **AND** the setting is the same after a reload

**Verified by:** [`voice.test.ts`](../../../app/src/voice/voice.test.ts), [`settings.test.ts`](../../../app/src/voice/settings.test.ts), [`voice.spec.ts`](../../../app/e2e/voice.spec.ts)

#### Scenario VOICE-3.2: Choosing a voice

- **WHEN** the user chooses a voice
- **THEN** the next cue is spoken with it, and it is still chosen after a reload
- **AND** without a choice, or when the chosen voice is not one of the three, it is Emma

**Verified by:** [`voice.test.ts`](../../../app/src/voice/voice.test.ts), [`voice.spec.ts`](../../../app/e2e/voice.spec.ts)

### Requirement VOICE-4: Captions are enough

The session SHALL work without speech.

#### Scenario VOICE-4.1: No speech

- **WHEN** a recording is missing, does not load or may not be played
- **THEN** the session plays with its captions and shows no error, and the next cue is tried
- **AND** in a browser that cannot play audio there are no voice controls

**Verified by:** [`voice.test.ts`](../../../app/src/voice/voice.test.ts), [`recorded.test.ts`](../../../app/src/voice/recorded.test.ts), [`voice.spec.ts`](../../../app/e2e/voice.spec.ts)

### Requirement VOICE-5: Cues fit their time

Every spoken cue of a lesson the app ships SHALL be short enough for the time
until the next spoken cue or the end of its segment or repetition.

#### Scenario VOICE-5.1: The shipped lessons

- **WHEN** the length of each spoken cue's recording is compared with its time at the segment's speed
- **THEN** none is longer, in any of the voices

**Verified by:** [`fit.test.ts`](../../../app/src/voice/fit.test.ts)

#### Scenario VOICE-5.2: Every spoken cue is recorded

- **WHEN** the spoken cues of the shipped lessons are compared with the recordings
- **THEN** each has a recording of exactly its text in every voice

**Verified by:** [`recordings.test.ts`](../../../app/src/voice/recordings.test.ts)

## Retired scenario IDs

None.
