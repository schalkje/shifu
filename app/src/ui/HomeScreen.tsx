/** The Home screen at `#/` (SHELL-1): the way into the lesson, and nothing else. */

import { Link } from 'react-router';

export function HomeScreen() {
  return (
    <main className="home" tabIndex={-1}>
      <h1>Shifu</h1>
      <p>Learn Tai Chi by following a calm figure, one movement at a time.</p>
      <Link className="button-primary" to="/lesson/1">
        Start lesson 1
      </Link>
    </main>
  );
}
