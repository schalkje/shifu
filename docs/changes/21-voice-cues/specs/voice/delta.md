# Delta: voice

Part of the [change folder for #21](../../design.md). A new capability:
`docs/specs/voice/spec.md`, prefix `VOICE`. The format is in
[`docs/changes/README.md`](../../../README.md).

## ADDED

### Requirement VOICE-1: Spoken cues

While a session plays, the app SHALL speak each cue marked to be spoken, when
it starts and with the words of its caption.

#### Scenario VOICE-1.1: Each cue once

- **WHEN** a cue marked to be spoken becomes active while the session plays
- **THEN** its caption text is spoken once
- **AND** it is spoken again on each repetition, and a cue not marked is never spoken

#### Scenario VOICE-1.2: Speech never falls behind

- **WHEN** a cue starts while another is still being spoken
- **THEN** the one before is cut off
- **AND** the session's time is the same as without speech

### Requirement VOICE-2: Speech stops with the session

The app SHALL stop speaking at once when the session stops or moves on.

#### Scenario VOICE-2.1: Pause and resume

- **WHEN** the user pauses while a cue is being spoken, and resumes
- **THEN** speech stops at the pause, and the cue is spoken again from its start
- **AND** a cue that was finished before the pause, or is no longer the caption, is not spoken again

#### Scenario VOICE-2.2: Moving on and leaving

- **WHEN** the user goes to another segment or exits, the segment or the session ends, or the screen is left
- **THEN** speech stops

### Requirement VOICE-3: Voice settings

The user SHALL be able to mute the voice and, where the device has several
English voices, choose one. The app SHALL remember both.

#### Scenario VOICE-3.1: Mute

- **WHEN** the user presses "Mute"
- **THEN** speech stops, no cue is spoken until it is pressed again, and the captions stay
- **AND** pressed again, the cue on screen is spoken from its start, unless it was finished
- **AND** the setting is the same after a reload

#### Scenario VOICE-3.2: Choosing a voice

- **WHEN** the device has at least two English voices
- **THEN** the user can choose one, the next cue is spoken with it, and it is still chosen after a reload
- **AND** with fewer than two there is no choice to make

### Requirement VOICE-4: Captions are enough

The session SHALL work without speech.

#### Scenario VOICE-4.1: No speech

- **WHEN** the browser has no speech or no English voice, or speaking fails
- **THEN** the session plays with its captions and shows no error
- **AND** without speech or an English voice there are no voice controls

### Requirement VOICE-5: Cues fit their time

Every spoken cue of a lesson the app ships SHALL be short enough for the time
until the next spoken cue or the end of its segment or repetition.

#### Scenario VOICE-5.1: The shipped lessons

- **WHEN** the speaking time of each spoken cue is estimated
- **THEN** none is longer than its time at the segment's speed

## MODIFIED

None.

## REMOVED

None.

## Retired by this change

None.
