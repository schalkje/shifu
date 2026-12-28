import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './ui/screens.css';
import { App } from './ui/App';
import { appAudio, unlockOnFirstPress } from './voice/recorded';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Shifu: the #app element is missing from index.html.');
}

// Here and not on the session screen, so that the press on Home that opens a
// lesson already lets its first cues play (decision 4 of
// `docs/changes/58-recorded-voice/design.md`).
const audio = appAudio();
if (audio) {
  unlockOnFirstPress({
    target: window,
    audio,
    silence: `${import.meta.env.BASE_URL}silence.wav`,
  });
}

createRoot(root).render(<App />);
