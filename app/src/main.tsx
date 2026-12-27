import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './ui/screens.css';
import { App } from './ui/App';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Shifu: the #app element is missing from index.html.');
}
createRoot(root).render(<App />);
