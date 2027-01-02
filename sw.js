// Service worker: keeps a copy of the app on the device so it works offline.
// No network calls are made for anything except this site's own files.
//
// VERSION must match js/version.js, and PRECACHE must list every file the app needs.
// A unit test (tests/sw.test.js) checks both.

const VERSION = '0.6.0';
const CACHE = `nvt-${VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/app.js',
  './js/config.js',
  './js/display.js',
  './js/store.js',
  './js/update.js',
  './js/version.js',
  './js/logic/color.js',
  './js/logic/dither.js',
  './js/logic/evaluation.js',
  './js/logic/crowdtest.js',
  './js/logic/program.js',
  './js/logic/progress.js',
  './js/logic/backup.js',
  './js/logic/calendar.js',
  './js/logic/measures.js',
  './js/logic/profile.js',
  './js/logic/gabor.js',
  './js/logic/layout.js',
  './js/logic/optotype.js',
  './js/logic/buttons.js',
  './js/logic/session.js',
  './js/logic/staircase.js',
  './js/logic/timing.js',
  './js/logic/units.js',
  './js/ui/audio.js',
  './js/ui/dom.js',
  './js/ui/flash.js',
  './js/ui/prep.js',
  './js/ui/render.js',
  './js/ui/stimuli.js',
  './js/ui/trial.js',
  './js/views/bench.js',
  './js/views/bench-gabor.js',
  './js/views/bench-letter.js',
  './js/views/bench-pixels.js',
  './js/views/bench-timing.js',
  './js/views/calibrate.js',
  './js/views/evaluate.js',
  './js/views/crowded.js',
  './js/views/run-session.js',
  './js/views/practice.js',
  './js/views/setup.js',
  './js/views/progress.js',
  './js/ui/chart.js',
  './js/ui/files.js',
  './js/ui/flow.js',
  './js/views/help.js',
  './js/views/home.js',
  './js/views/results.js',
  './js/views/train.js',
  './js/views/train-text.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('nvt-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    if (request.mode === 'navigate') {
      const shell = await cache.match('./index.html');
      if (shell) return shell;
    }
    return fetch(request);
  })());
});
