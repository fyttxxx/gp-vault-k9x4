// 自动生成的 Safari 友好混合秒开 Service Worker（build 93d997a463）
const CACHE_NAME = 'green-pitch-pwa-93d997a463';
const PRECACHE = ["./","index.html","styles.css?b=93d997a463","manifest.json","js/audio.js?b=93d997a463","js/cardExporter.js?b=93d997a463","js/cloud.js?b=93d997a463","js/config.js?b=93d997a463","js/engine.js?b=93d997a463","js/events.js?b=93d997a463","js/leaguePyramids.js?b=93d997a463","js/leagues.js?b=93d997a463","js/main.js?b=93d997a463","js/manager.js?b=93d997a463","js/managerUi.js?b=93d997a463","js/match.js?b=93d997a463","js/playerDb.js?b=93d997a463","js/realAssets.js?b=93d997a463","js/realPlayersData.js?b=93d997a463","js/realPlayersDataBatch3.js?b=93d997a463","js/realPlayersDataBatch4.js?b=93d997a463","js/realPlayersDataCompleteA.js?b=93d997a463","js/realPlayersDataCompleteB.js?b=93d997a463","js/realPlayersDataMore.js?b=93d997a463","js/realPlayersDataWorldC.js?b=93d997a463","js/storage.js?b=93d997a463","js/ui.js?b=93d997a463","assets/hero-stadium.jpg","assets/match-tunnel.jpg","assets/trophy-night.jpg"];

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

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'NUKE_CACHE_AND_UNREGISTER') {
    event.waitUntil((async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      } catch {}
      try { await self.registration.unregister(); } catch {}
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage({ ok: true });
      }
    })());
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;
  // version.json 与 sw.js 始终直连网络，杜绝检测更新失灵
  if (reqUrl.pathname.endsWith('/version.json') || reqUrl.pathname.endsWith('/sw.js')) return;

  const isNav = event.request.mode === 'navigate' || reqUrl.pathname.endsWith('/');
  if (isNav) {
    // 导航 HTML 网络优先（带 3.5s 超时回退离线缓存）：每次刷新都能立刻拿到带最新 ?b=<build> 的 index.html，不再假刷新！
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
      try {
        const netRes = await fetch(new Request(event.request.url, { cache: 'no-store' }), ctrl ? { signal: ctrl.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (netRes && netRes.status === 200 && netRes.type === 'basic') {
          cache.put('index.html', netRes.clone()).catch(() => {});
          return netRes;
        }
      } catch {
        if (timer) clearTimeout(timer);
      }
      const fallback = (await cache.match('index.html')) || (await cache.match('./'));
      if (fallback) return fallback;
      return fetch(event.request);
    })());
    return;
  }

  const hasBuildStamp = reqUrl.searchParams.has('b');
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // 严格按完整 URL（含 ?b=<build>）命中，彻底杜绝 ignoreSearch 跨版本混载！
    if (hasBuildStamp || reqUrl.pathname.includes('/assets/')) {
      const cached = await cache.match(event.request);
      if (cached) return cached;
    }
    try {
      const res = await fetch(hasBuildStamp ? event.request : new Request(event.request.url, { cache: 'no-store' }));
      if (res && res.status === 200 && res.type === 'basic') {
        cache.put(event.request, res.clone()).catch(() => {});
      }
      return res;
    } catch (err) {
      const fallback = await cache.match(event.request);
      if (fallback) return fallback;
      throw err;
    }
  })());
});
