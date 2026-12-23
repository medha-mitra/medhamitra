import './lib/prefs';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { authService } from './services';
import { live } from './services/live/sync';
import { configured } from './lib/config';
import { SetupNeeded } from './app/setup-needed';

const root = createRoot(document.getElementById('root')!);

if (!configured) {
  // The site was built without the database address/key: say so plainly instead of a broken page.
  root.render(<StrictMode><SetupNeeded /></StrictMode>);
} else {
  // Load settings, categories, tests and quizzes from the database, and save every change back.
  live.start();
  // Restore the saved log-in before the first screen, so nobody sees a log-in flash.
  authService.init()
    .catch((e) => console.error('Log-in could not be restored:', e))
    .finally(() => root.render(<StrictMode><App /></StrictMode>));
}
