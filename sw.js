// 轻量 PWA Service Worker（网络优先，离线回退缓存，确保代码更新立即生效）
const CACHE_NAME = 'green-pitch-pwa-3f29f055c5';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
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
  const isCode = /\.(html|js|css|json)$/i.test(reqUrl.pathname) || reqUrl.pathname.endsWith('/');
  const fetchReq = isCode ? new Request(event.request, { cache: 'no-cache' }) : event.request;
  event.respondWith(
    fetch(fetchReq)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
