/**
 * Service Worker for Agent Orchestrator Dashboard
 * Provides offline support, caching, and PWA capabilities
 */

const CACHE_VERSION = 'v2';
const CACHE_NAME = `agent-orchestrator-${CACHE_VERSION}`;

// Static assets to cache immediately
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
];

// Dynamic cache for API responses and state files
const DYNAMIC_CACHE = `${CACHE_NAME}-dynamic`;
const WORKSPACE_CACHE = `${CACHE_NAME}-workspace`;

// Maximum age for cached data
const CACHE_MAX_AGE = {
  workspace: 2 * 60 * 1000,  // 2 minutes for workspace files
  api: 5 * 60 * 1000,         // 5 minutes for API responses
  static: 24 * 60 * 60 * 1000 // 24 hours for static assets
};

/**
 * Install event - cache static assets
 */
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('[SW] Static assets cached successfully');
        return self.skipWaiting(); // Activate immediately
      })
      .catch((error) => {
        console.error('[SW] Failed to cache static assets:', error);
      })
  );
});

/**
 * Activate event - clean up old caches
 */
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');
  
  const currentCaches = [CACHE_NAME, DYNAMIC_CACHE, WORKSPACE_CACHE];
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name.startsWith('agent-orchestrator-') && !currentCaches.includes(name))
            .map((name) => {
              console.log('[SW] Deleting old cache:', name);
              return caches.delete(name);
            })
        );
      })
      .then(() => {
        console.log('[SW] Service worker activated');
        return self.clients.claim(); // Take control of all pages immediately
      })
  );
});

/**
 * Determine caching strategy based on request
 */
function getCachingStrategy(url) {
  // Workspace API requests - network-first with cache fallback
  if (url.pathname.startsWith('/api/workspace/')) {
    return 'network-first';
  }
  
  // Gateway API - network-only (real-time data)
  if (url.pathname.startsWith('/api/gateway/')) {
    return 'network-only';
  }
  
  // Static assets (JS, CSS, images) - cache-first
  if (url.pathname.match(/\.(js|css|png|jpg|jpeg|svg|woff2?)$/)) {
    return 'cache-first';
  }
  
  // HTML pages - network-first
  if (url.pathname === '/' || url.pathname.endsWith('.html')) {
    return 'network-first';
  }
  
  // Default: network-first
  return 'network-first';
}

/**
 * Get appropriate cache name and max age for request
 */
function getCacheInfo(url) {
  if (url.pathname.startsWith('/api/workspace/')) {
    return { name: WORKSPACE_CACHE, maxAge: CACHE_MAX_AGE.workspace };
  }
  
  if (url.pathname.match(/\.(js|css|png|jpg|jpeg|svg|woff2?)$/)) {
    return { name: CACHE_NAME, maxAge: CACHE_MAX_AGE.static };
  }
  
  return { name: DYNAMIC_CACHE, maxAge: CACHE_MAX_AGE.api };
}

/**
 * Cache-first strategy: check cache, fallback to network
 */
async function cacheFirst(request, cacheInfo) {
  const cached = await caches.match(request);
  
  if (cached) {
    // Check cache age
    const cachedAt = cached.headers.get('sw-cached-at');
    if (cachedAt) {
      const age = Date.now() - parseInt(cachedAt, 10);
      if (age <= cacheInfo.maxAge) {
        return cached;
      }
    }
  }
  
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cacheResponse(request, response.clone(), cacheInfo.name);
    }
    return response;
  } catch (error) {
    if (cached) {
      console.log('[SW] Serving stale cache due to network error');
      return cached;
    }
    throw error;
  }
}

/**
 * Network-first strategy: try network, fallback to cache
 */
async function networkFirst(request, cacheInfo) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cacheResponse(request, response.clone(), cacheInfo.name);
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) {
      console.log('[SW] Network failed, serving cached response');
      return cached;
    }
    throw error;
  }
}

/**
 * Cache a response with timestamp
 */
async function cacheResponse(request, response, cacheName) {
  try {
    const cache = await caches.open(cacheName);
    const headers = new Headers(response.headers);
    headers.set('sw-cached-at', Date.now().toString());
    
    const cachedResponse = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: headers,
    });
    
    await cache.put(request, cachedResponse);
  } catch (error) {
    console.warn('[SW] Failed to cache response:', error);
  }
}

/**
 * Fetch event - smart caching strategy
 */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip WebSocket connections
  if (url.protocol === 'ws:' || url.protocol === 'wss:') {
    return;
  }

  // Skip Chrome extensions
  if (url.protocol === 'chrome-extension:') {
    return;
  }

  const strategy = getCachingStrategy(url);
  const cacheInfo = getCacheInfo(url);

  event.respondWith(
    (async () => {
      try {
        if (strategy === 'network-only') {
          return await fetch(request);
        } else if (strategy === 'cache-first') {
          return await cacheFirst(request, cacheInfo);
        } else {
          return await networkFirst(request, cacheInfo);
        }
      } catch (error) {
        // Network failed and no cache - show offline page
        const accept = request.headers.get('accept') || '';
        if (accept.includes('text/html')) {
          return createOfflinePage();
        }
        return new Response('Offline', { 
          status: 503, 
          statusText: 'Service Unavailable' 
        });
      }
    })()
  );
});

/**
 * Create offline fallback page
 */
function createOfflinePage() {
  const html = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Agent Orchestrator - Offline</title>
        <style>
          body {
            margin: 0;
            padding: 0;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: #0f172a;
            color: #e2e8f0;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
          }
          .container {
            text-align: center;
            padding: 2rem;
            max-width: 500px;
          }
          .icon {
            font-size: 4rem;
            margin-bottom: 1rem;
          }
          h1 {
            font-size: 2rem;
            margin-bottom: 1rem;
            color: #f1f5f9;
          }
          p {
            color: #94a3b8;
            margin-bottom: 2rem;
            line-height: 1.6;
          }
          button {
            background: #0ea5e9;
            color: white;
            border: none;
            padding: 0.75rem 1.5rem;
            border-radius: 0.5rem;
            font-size: 1rem;
            cursor: pointer;
            transition: background 0.2s;
          }
          button:hover {
            background: #0284c7;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="icon">📡</div>
          <h1>You're Offline</h1>
          <p>
            The dashboard is currently unavailable because you're not connected to the internet.
            We'll automatically reconnect when your connection is restored.
          </p>
          <button onclick="window.location.reload()">Try Again</button>
        </div>
      </body>
    </html>
  `;

  return new Response(html, {
    headers: { 'Content-Type': 'text/html' },
  });
}

/**
 * Message event - handle messages from clients
 */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys()
        .then((cacheNames) => {
          return Promise.all(
            cacheNames.map((name) => caches.delete(name))
          );
        })
        .then(() => {
          return self.clients.matchAll();
        })
        .then((clients) => {
          clients.forEach((client) => {
            client.postMessage({ type: 'CACHE_CLEARED' });
          });
        })
    );
  }
});
