const CACHE = 'ryutech-office-v7.2';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // 외부 요청(Cloudflare Workers 실시간 상태 API 등)은 캐시하지 않고 항상 네트워크로 보냄
  if (url.origin !== location.origin || url.hostname.endsWith('.workers.dev')) return;

  // 서비스워커 스크립트 자체는 항상 네트워크에서 새로 받음(자동 업데이트)
  if (url.pathname.endsWith('/sw.js')) return;

  // HTML 화면과 매니페스트는 네트워크 우선(cache: 'no-store'), 오프라인일 때만 캐시 사용
  const isFresh = e.request.mode === 'navigate'
    || url.pathname === '/office' || url.pathname === '/office/'
    || url.pathname.endsWith('/office/index.html')
    || url.pathname.endsWith('/manifest.webmanifest');
  if (isFresh) {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' }).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./')))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }))
  );
});
