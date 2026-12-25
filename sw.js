// 폰에 저장해 둔 앱을 여는 서비스워커. 받는 일은 js/device/offline.js가 하고, 여기서는 저장된 것을 꺼내 준다.
// 저장소: app-meta(active: 쓰는 버전, next: 다 받아 둔 새 버전, go: 부모·아이가 바꾸기를 누른 버전), app-버전(파일들)
// 버전은 화면을 새로 열 때만 바뀐다. 그래서 쓰던 화면에 두 버전이 섞이지 않는다.
const META = 'app-meta';
const root = () => self.registration.scope;
const metaUrl = (key) => `${root()}__${key}`;

async function readMeta(key) {
  const hit = await (await caches.open(META)).match(metaUrl(key));
  return hit ? hit.text() : null;
}

// 다 받아 둔 새 버전으로 바꾼다: 지금 와이파이이거나, 바꾸기를 직접 눌렀을 때만
async function promote() {
  const next = await readMeta('next');
  if (!next) return;
  const type = self.navigator.connection && self.navigator.connection.type;
  if (type !== 'wifi' && type !== 'ethernet' && await readMeta('go') !== next) return;
  if (!await caches.has(`app-${next}`)) return;
  const meta = await caches.open(META);
  await meta.put(metaUrl('active'), new Response(next));
  await meta.delete(metaUrl('next')); await meta.delete(metaUrl('go'));
  for (const name of await caches.keys()) if (name.startsWith('app-') && name !== META && name !== `app-${next}`) await caches.delete(name);
}

async function answer(request, path) {
  try {
    if (request.mode === 'navigate') await promote();
    const version = await readMeta('active');
    if (version && await caches.has(`app-${version}`)) {
      const hit = await (await caches.open(`app-${version}`)).match(root() + path);
      if (hit) return hit;
    }
  } catch (e) { /* 저장소를 못 읽으면 인터넷에서 */ }
  return fetch(request);
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e; const url = request.url.split(/[?#]/)[0];
  if (request.method !== 'GET' || !url.startsWith(root()) || request.cache === 'no-store') return;   // no-store: 새 버전을 받는 요청
  const path = url.slice(root().length) || 'index.html';
  if (request.mode === 'navigate' && path !== 'index.html') return;
  e.respondWith(answer(request, path));
});
