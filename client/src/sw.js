import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

// Inject Workbox precache manifest for versioned static assets & app shell
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

// Controlled activation: only skipWaiting when user clicks "Update Now"
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Strict security policy: NEVER cache sensitive auth, user, payment, booking, admin, or socket traffic
const SENSITIVE_API_PREFIXES = [
  '/api/v1/auth',
  '/api/v1/users',
  '/api/v1/bookings',
  '/api/v1/payments',
  '/api/v1/admin',
  '/api/v1/notifications',
  '/api/v1/support',
  '/socket.io',
];

registerRoute(
  ({ url }) => SENSITIVE_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)),
  new NetworkOnly()
);

// Public RailKit & settings APIs: Network-First with honest offline JSON error (never fake success)
registerRoute(
  ({ url, request }) =>
    request.method === 'GET' && url.pathname.startsWith('/api/v1/'),
  async (context) => {
    try {
      return await new NetworkOnly().handle(context);
    } catch {
      return new Response(
        JSON.stringify({
          success: false,
          offline: true,
          error: {
            code: 'OFFLINE',
            message: 'You are offline. Live railway search and server requests require an internet connection.',
          },
        }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  }
);

// Static images and PWA icons: Cache-First with size & age limits
registerRoute(
  ({ request, url }) =>
    request.destination === 'image' ||
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/icons/'),
  new CacheFirst({
    cacheName: 'railpulse-images-v1',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 50,
        maxAgeSeconds: 30 * 24 * 60 * 60,
      }),
    ],
  })
);

// Google Fonts stylesheets: Stale-While-Revalidate
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new StaleWhileRevalidate({ cacheName: 'railpulse-fonts-css-v1' })
);

registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'railpulse-fonts-files-v1',
    plugins: [new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 })],
  })
);

// HTML Page Navigations: Network-First -> Precached App Shell -> Custom /offline.html
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async (context) => {
    try {
      const response = await new NetworkFirst({
        cacheName: 'railpulse-pages-v1',
        networkTimeoutSeconds: 4,
      }).handle(context);
      if (response) return response;
    } catch {
      // Fall through to cached app shell or offline.html
    }

    const cachedIndex = await caches.match('/index.html');
    if (cachedIndex) return cachedIndex;

    const offlinePage = await caches.match('/offline.html');
    return (
      offlinePage ||
      new Response('Offline - Please check your internet connection.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain' },
      })
    );
  }
);

// Web Push Notifications
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'RailPulse Alert', body: event.data.text() };
  }

  const title = payload.title || 'RailPulse Tatkal Alert';
  const options = {
    body: payload.body || payload.message || 'New update on your RailPulse account.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: payload.url || payload.link || '/dashboard/notifications' },
    tag: payload.tag || 'railpulse-notification',
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
