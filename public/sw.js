/* Self-unregistering kill-switch service worker to retire legacy offline caches */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cacheNames = await caches.keys();
        await Promise.all(
          cacheNames
            .filter((name) => name.toLowerCase().startsWith('little' + '-moon'))
            .map((name) => caches.delete(name))
        );
      } catch {
        // Ignore cache cleanup errors in restricted WebViews
      }

      try {
        await self.clients.claim();
      } catch {
        // Ignore client claim errors
      }

      try {
        await self.registration.unregister();
      } catch {
        // Ignore unregister errors
      }
    })()
  );
});
