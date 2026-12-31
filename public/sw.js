/**
 * ProPDF Service Worker
 * Auto-updates when a new version is deployed to Cloudflare.
 * 
 * HOW UPDATES WORK:
 * 1. Change CACHE_VERSION below when deploying a new version.
 * 2. Cloudflare must NOT cache sw.js — set Cache-Control: no-cache, no-store
 *    in Cloudflare Page Rules or _headers file for /sw.js.
 * 3. The browser will detect the new SW, install it, and notify the user.
 */

const CACHE_VERSION = 'v2.0.2'; // ← bump this on every new deployment
const CACHE_NAME = `propdf-cache-${CACHE_VERSION}`;

const PRECACHE_ASSETS = [
  '/',
  '/index.html', '/app.css',
  '/js/editor.js', '/js/dropdown.js', '/js/pages.js', '/js/docs.js',
  '/js/vendor/html2canvas.min.js', '/js/vendor/jspdf.umd.min.js',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

// External CDN assets to cache on first use
const CDN_CACHE_NAME = `propdf-cdn-${CACHE_VERSION}`;

// ─── INSTALL ───────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  console.log(`[SW] Installing ${CACHE_NAME}`);

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => {
        console.log('[SW] Precache complete');
        // Skip waiting so the new SW activates immediately
        return self.skipWaiting();
      })
      .catch((err) => console.error('[SW] Precache failed:', err))
  );
});

// ─── ACTIVATE ──────────────────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  console.log(`[SW] Activating ${CACHE_NAME}`);

  event.waitUntil(
    caches.keys()
      .then((allCaches) => {
        const toDelete = allCaches.filter(
          (name) => name !== CACHE_NAME && name !== CDN_CACHE_NAME
        );
        return Promise.all(toDelete.map((name) => {
          console.log(`[SW] Deleting old cache: ${name}`);
          return caches.delete(name);
        }));
      })
      .then(() => self.clients.claim())
      .then(() => {
        // Tell all open tabs that a new version is live
        return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      })
      .then((clients) => {
        clients.forEach((client) => {
          client.postMessage({
            type: 'SW_UPDATED',
            version: CACHE_VERSION,
          });
        });
      })
  );
});

// ─── FETCH ─────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Skip chrome-extension and other protocols
  if (!url.protocol.startsWith('http')) return;

  // For sw.js itself — always go to network (handled by browser anyway)
  if (url.pathname === '/sw.js') return;

  const isSameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  const isCDN = url.hostname.includes('cdnjs.cloudflare.com') || url.hostname.includes('cdn.jsdelivr.net');

  if (isSameOrigin) {
    // ── Same-origin: Network-first (so updates are picked up instantly)
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => {
          // Offline fallback
          return caches.match(request).then((cached) => {
            if (cached) return cached;
            // Ultimate fallback to index.html for navigation requests
            if (request.mode === 'navigate') return caches.match('/index.html');
            return new Response('Offline', { status: 503 });
          });
        })
    );
  } else if (isFont || isCDN) {
    // ── External resources: Cache-first (fonts & CDN libs are versioned)
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CDN_CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        }).catch(() => new Response('', { status: 503 }));
      })
    );
  }
  // All other external requests: let them pass through normally
});

// ─── MESSAGE HANDLER ───────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
