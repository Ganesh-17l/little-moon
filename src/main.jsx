import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// One-time safe cleanup to retire any legacy service workers and caches
(async function cleanupLegacyOfflineShell() {
  try {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator && typeof navigator.serviceWorker.getRegistrations === 'function') {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.allSettled(registrations.map((registration) => registration.unregister()));
    }

    if ('caches' in window && typeof window.caches.keys === 'function') {
      const keys = await window.caches.keys();
      await Promise.allSettled(
        keys
          .filter((key) => key.toLowerCase().startsWith('little' + '-moon'))
          .map((key) => window.caches.delete(key))
      );
    }
  } catch {
    // Safely ignore cleanup errors in private or restricted WebView contexts
  }
})();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
