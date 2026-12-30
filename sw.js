// 自动生成的原子预缓存秒开 Service Worker（build e9e6e0d57f）
const CACHE_NAME = 'green-pitch-pwa-e9e6e0d57f';
const PRECACHE = ["./","index.html","styles.css","manifest.json","js/audio.js","js/cardExporter.js","js/cloud.js","js/config.js","js/engine.js","js/events.js","js/leaguePyramids.js","js/leagues.js","js/main.js","js/manager.js","js/managerUi.js","js/match.js","js/playerDb.js","js/realAssets.js","js/realPlayersData.js","js/realPlayersDataBatch3.js","js/realPlayersDataBatch4.js","js/realPlayersDataCompleteA.js","js/realPlayersDataCompleteB.js","js/realPlayersDataMore.js","js/realPlayersDataWorldC.js","js/storage.js","js/ui.js","assets/hero-stadium.jpg","assets/match-tunnel.jpg","assets/trophy-night.jpg"];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(PRECACHE.map(async (u) => {
      const res = await fetch(new Request(u, { cache: 'reload' }));
      if (!res.ok) throw new Error('precache failed: ' + u + ' ' + res.status);
      await cache.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;
  // version.json 始终直连网络，便于检测更新
  if (reqUrl.pathname.endsWith('/version.json')) return;

  const isNav = event.request.mode === 'navigate' || reqUrl.pathname.endsWith('/');
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = isNav
      ? (await cache.match('index.html')) || (await cache.match('./'))
      : await cache.match(event.request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(event.request);
      if (res && res.status === 200 && res.type === 'basic') {
        cache.put(event.request, res.clone()).catch(() => {});
      }
      return res;
    } catch (err) {
      if (isNav) {
        const fallback = await cache.match('index.html');
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
