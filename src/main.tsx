import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/app/App';
import { router } from '@/app/router';
import { showStartupError } from '@/app/startupError';
import { fadeInAfterRestart } from '@/app/update/restartFade';
import { initLogging, installNavigationCapture, reactRootErrorOptions } from '@/shared/logging';
import { initWasm } from '@/wasm';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root container element not found in index.html');
}

// Desktop activity log: on before the first render so nothing from startup is
// missed. A no-op in the browser.
if (initLogging()) {
  installNavigationCapture(router);
}

try {
  await initWasm();
} catch (error) {
  // Without the calculator nothing can be priced, so the app does not open.
  showStartupError(container);
  throw error;
}
fadeInAfterRestart(container);

createRoot(container, reactRootErrorOptions).render(
  <StrictMode>
    <App />
  </StrictMode>
);
