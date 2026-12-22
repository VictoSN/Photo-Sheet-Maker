import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root element');

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA service worker (production builds only, so dev never serves stale code).
// Updates: sw.js is always revalidated against the network, the registration
// rechecks hourly while open, and when a new worker takes control the page
// reloads once so installed apps pick up new deploys without reinstalling.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        `${import.meta.env.BASE_URL}sw.js`,
        { updateViaCache: 'none' },
      );
      window.setInterval(() => {
        void registration.update();
      }, 60 * 60 * 1000);
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloading) return;
        reloading = true;
        window.location.reload();
      });
    } catch {
      // Offline support is a progressive enhancement. Failure is silent.
    }
  });
}
