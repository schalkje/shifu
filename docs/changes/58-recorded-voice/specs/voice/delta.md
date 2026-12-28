# Delta: voice

Part of the [change folder for #58](../../design.md). Changes the
[voice spec](../../../../specs/voice/spec.md). The format is in
[Gimli's change folders README](https://github.com/schalkje/Gimli/blob/v0.3.0/docs/changes/README.md#spec-deltas).

"Speech" in this spec now means the recording of a cue. The list "Implemented
by" also names `app/tools/voice/` and `app/public/voice/`, and the spec links
[ADR 0014](../../../../adr/0014-recorded-voice.md).

## ADDED

#### Scenario VOICE-2.3: Putting the page away

- **WHEN** the page is hidden or closed while the session plays, for example by locking the phone or switching to another app
- **THEN** the session pauses and speech stops
- **AND** back on the page, the session stays paused until the user plays it

#### Scenario VOICE-5.2: Every spoken cue is recorded

- **WHEN** the spoken cues of the shipped lessons are compared with the recordings
- **THEN** each has a recording of exactly its text in every voice

## MODIFIED

### Requirement VOICE-1: Spoken cues

While a session plays, the app SHALL speak each cue marked to be spoken, when
it starts and with the words of its caption. It SHALL play a recording made
beforehand, not the browser's speech.

#### Scenario VOICE-1.1: Each cue once

- **WHEN** a cue marked to be spoken becomes active while the session plays
- **THEN** the recording of its caption text in the chosen voice is played once
- **AND** it is played again on each repetition, and a cue not marked is never spoken

### Requirement VOICE-3: Voice settings

The user SHALL be able to mute the voice and to choose one of three: Emma (UK),
Heart (US) and Michael (US). The app SHALL remember both.

#### Scenario VOICE-3.2: Choosing a voice

- **WHEN** the user chooses a voice
- **THEN** the next cue is spoken with it, and it is still chosen after a reload
- **AND** without a choice, or when the chosen voice is not one of the three, it is Emma

#### Scenario VOICE-4.1: No speech

- **WHEN** a recording is missing, does not load or may not be played
- **THEN** the session plays with its captions and shows no error, and the next cue is tried
- **AND** in a browser that cannot play audio there are no voice controls

#### Scenario VOICE-5.1: The shipped lessons

- **WHEN** the length of each spoken cue's recording is compared with its time at the segment's speed
- **THEN** none is longer, in any of the voices

## REMOVED

None.

## Retired by this change

None.
