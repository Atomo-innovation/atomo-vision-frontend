// App environment (API URL + whether mocking is on)
import { env } from '@/config/env';

/** Remove any previously registered service workers (e.g. old MSW). */
const unregisterServiceWorkers = async () => {
  if (!('serviceWorker' in navigator)) return;

  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations.map((registration) => registration.unregister()),
  );
};

// Start MSW (Mock Service Worker) in the browser when enabled
export const enableMocking = async () => {
  // Only mock if .env has VITE_APP_ENABLE_API_MOCKING=true
  // We use import.meta.env directly here instead of the parsed `env` object
  // so that Vite can statically analyze this condition at build time and
  // completely tree-shake (dead-code eliminate) the MSW imports in production.
  if (import.meta.env.VITE_APP_ENABLE_API_MOCKING === 'true') {
    // Load the browser worker (intercepts fetch/XHR)
    const { worker } = await import('./browser');
    // Load mock DB helpers
    const { initializeDb } = await import('./db');
    // Restore users saved in localStorage from earlier sessions
    await initializeDb();
    // Begin intercepting API requests
    return worker.start();
  }

  // Mocking is off — clear leftover MSW workers so real API calls are not blocked
  // We don't await this so it doesn't block the initial React render (improves FCP)
  unregisterServiceWorkers().catch(console.error);
};
