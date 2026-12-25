// 앱 전체를 폰에 저장해 데이터 없이 열리게 한다. 새 버전은 뒤에서 모두 받아 확인한 다음에만 '바꿀 준비'로 표시한다.
// 우리 사이트의 파일만 받으며, 돈·도감(localStorage)은 건드리지 않는다.
import { DEFAULTS } from '../core/defaults.js';
import { netKind, shouldCheck, validVersionFile } from '../core/appVersion.js';

const META = 'app-meta';
const root = new URL('../../', import.meta.url).href;
const metaUrl = (key) => `${root}__${key}`;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const isText = (path) => !path.endsWith('.png');

async function readMeta(key) { const hit = await (await caches.open(META)).match(metaUrl(key)); return hit ? hit.text() : null; }
async function writeMeta(key, value) { await (await caches.open(META)).put(metaUrl(key), new Response(value)); }

// 파일 지문. 글자 파일은 줄바꿈 차이를 없앤 뒤 잰다(tools/make-version.mjs와 같은 방법)
async function digest(path, res) {
  const data = isText(path) ? new TextEncoder().encode((await res.text()).replace(/\r\n/g, '\n')) : await res.arrayBuffer();
  return hex(await crypto.subtle.digest('SHA-256', data));
}

async function complete(version) {
  if (!version || !await caches.has(`app-${version}`)) return false;
  const cache = await caches.open(`app-${version}`); const list = await cache.match(`${root}version.json`);
  if (!list) return false;
  return (await cache.keys()).length === Object.keys((await list.json()).files).length + 1;
}

// 모든 파일을 받아 지문이 맞을 때만 끝난다. 하나라도 틀리면 통째로 버린다.
async function download(info, onProgress) {
  const name = `app-${info.version}`; await caches.delete(name);
  const cache = await caches.open(name); const paths = Object.keys(info.files); let done = 0;
  try {
    const work = async () => {
      for (let path = paths.shift(); path; path = paths.shift()) {
        const res = await fetch(`${root}${path}?v=${info.version}`, { cache: 'no-store' });
        if (!res.ok || await digest(path, res.clone()) !== info.files[path]) throw new Error(`mismatch ${path}`);
        await cache.put(root + path, res); done += 1; onProgress(done);
      }
    };
    await Promise.all(Array.from({ length: DEFAULTS.offline.parallel }, work));
    await cache.put(`${root}version.json`, new Response(JSON.stringify(info)));
  } catch (e) { paths.length = 0; await caches.delete(name); throw e; }
}

// isWalking(): 걷는 중에는 확인하지 않는다
export function createOffline({ isWalking, now = () => Date.now() }) {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('offline');   // PC에서 고칠 때는 끄고, ?offline으로 시험
  const supported = 'serviceWorker' in navigator && 'caches' in window && !!crypto.subtle && !local;
  // status: off(지원 안 함) | none(저장 안 됨) | saving | ready
  let state = { status: supported ? 'none' : 'off', version: null, next: null };
  let lastCheckAt = 0; let running = null; let installEvent = null; const listeners = new Set();
  const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((fn) => fn(state)); };
  const kind = () => netKind(navigator.connection?.type);

  async function refresh() {
    const version = await readMeta('active'); const next = await readMeta('next');
    const ok = await complete(version);
    set({ status: ok ? 'ready' : 'none', version: ok ? version : null, next: await complete(next) ? next : null });
  }

  // 결과: 'new'(받아 둠) | 'latest' | 'saved'(처음 저장) | 'mobile' | 'failed' | 'skip'
  async function run(manual) {
    if (!supported) return 'skip';
    await refresh();
    const saved = state.status === 'ready';
    if (manual && saved && kind() === 'mobile') return 'mobile';
    if (!shouldCheck({ saved, kind: kind(), manual, walking: isWalking(), lastCheckAt, nowMs: now() })) return 'skip';
    lastCheckAt = now();
    try {
      const info = await (await fetch(`${root}version.json?t=${now()}`, { cache: 'no-store' })).json();
      if (!validVersionFile(info)) return 'failed';
      if (info.version === state.version) return 'latest';
      if (info.version === state.next) return 'new';
      if (!saved) set({ status: 'saving' });
      await download(info, () => {});
      if (!saved) { await writeMeta('active', info.version); await refresh(); return 'saved'; }
      await writeMeta('next', info.version); await refresh(); return 'new';
    } catch (e) { await refresh(); return 'failed'; }
  }
  const check = (manual = false) => { running ??= run(manual).catch(() => 'failed').finally(() => { running = null; }); return running; };

  // 받아 둔 새 버전으로 바꾼다(화면을 새로 연다). 와이파이가 아니면 바꾸지 않는다.
  async function apply() {
    if (!state.next || kind() === 'mobile') return false;
    await writeMeta('go', state.next); location.reload(); return true;
  }

  function start() {
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; set({}); });
    window.addEventListener('appinstalled', () => { installEvent = null; set({}); });
    if (!supported) return;
    navigator.serviceWorker.register(`${root}sw.js`, { scope: root }).then(() => check()).catch(() => set({ status: 'off' }));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    window.addEventListener('online', () => check());
    navigator.connection?.addEventListener?.('change', () => check());
  }

  return {
    start, check, apply, kind,
    get state() { return state; },
    // 새 버전으로 지금 바꿀 수 있나 (홈 안내용)
    canApply: () => !!state.next && kind() !== 'mobile',
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    installed: () => matchMedia('(display-mode: standalone)').matches,
    canInstall: () => !!installEvent,
    async install() { const e = installEvent; installEvent = null; if (e) { await e.prompt(); await e.userChoice; } set({}); },
  };
}

// 그림을 못 받았으면 조금 뒤 다시 받는다(폰에 저장되기 전, 연결이 약할 때)
export function retryImages(doc = document) {
  const tries = new WeakMap();
  doc.addEventListener('error', (e) => {
    const img = e.target; if (img?.tagName !== 'IMG' || !/^https?:/.test(img.src)) return;
    const n = tries.get(img) || 0; const wait = DEFAULTS.offline.imageRetrySec[n];
    if (wait == null) return;
    tries.set(img, n + 1); setTimeout(() => { if (img.isConnected) img.src = img.getAttribute('src'); }, wait * 1000);
  }, true);
}
