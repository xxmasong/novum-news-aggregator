// Keeps the public pages and an offline page available. For the app: pages
// and story lists go to the network first and fall back to the last copy, so
// the app opens offline and saved stories (kept by the app in IndexedDB) can
// be read; hashed build files are served from cache.
const CACHE = 'novum-site-v4';
const APP = 'novum-app-v1';
const IMAGES = 'novum-saved-images'; // filled by the app when a story is saved
const KEEP = [CACHE, APP, IMAGES];
const SHELL = ['/', '/offline.html', '/site/landing.css?v=3', '/site/theme.js', '/site/landing.js', '/site/icon.svg'];
const APP_SHELL = '/__app-shell';
const NOT_APP = ['/login', '/demo', '/logout', '/healthz', '/offline.html'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k) && k.startsWith('novum-')).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

const put = (name, key, res) => caches.open(name).then((c) => c.put(key, res));

// Keeps the app's page (the front door adds its account script to it,
// never to the landing page or the sign-in form) as the offline shell.
const keepAppPage = (res) => {
  if (!res.ok || res.redirected || !/text\/html/.test(res.headers.get('content-type') || '')) return;
  res.clone().text().then((html) => {
    if (html.includes('/site/account.js')) put(APP, APP_SHELL, new Response(html, { headers: { 'content-type': 'text/html' } }));
  }).catch(() => undefined);
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Pictures of saved stories, from any origin.
  if (req.destination === 'image') {
    e.respondWith(caches.open(IMAGES).then((c) => c.match(req.url)).then((hit) => hit || fetch(req)));
    return;
  }
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    const appPath = !NOT_APP.includes(url.pathname);
    e.respondWith(fetch(req).then((res) => {
      if (appPath) keepAppPage(res);
      return res;
    }).catch(() => (appPath ? caches.open(APP).then((c) => c.match(APP_SHELL)) : Promise.resolve(undefined))
      .then((hit) => hit || caches.match('/offline.html'))));
    return;
  }
  if (url.pathname.startsWith('/site/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res;
    })));
    return;
  }
  // Hashed build files never change under the same name.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.open(APP).then((c) => c.match(req)).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) put(APP, req, res.clone());
      return res;
    })));
    return;
  }
  // Story lists and pages: network first, last good copy offline.
  if (url.pathname.startsWith('/api/news/stories')) {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) put(APP, req, res.clone());
      return res;
    }).catch(() => caches.open(APP).then((c) => c.match(req)).then((hit) => hit || Response.error())));
  }
});
