import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { netKind, shouldCheck, versionLabel, validVersionFile } from '../js/core/appVersion.js';
import { buildFiles, contentId } from '../tools/make-version.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('version.json이 지금 파일과 맞다 (다르면 node tools/make-version.mjs 실행)', () => {
  const v = JSON.parse(read('version.json')); const files = buildFiles();
  assert.deepEqual(v.files, files); assert.ok(v.version.endsWith(contentId(files))); assert.ok(validVersionFile(v));
});

test('연결 종류: 와이파이·유선만 와이파이로 본다', () => {
  assert.deepEqual(['wifi', 'ethernet', 'cellular', 'none', 'bluetooth', 'unknown', undefined].map(netKind), ['wifi', 'wifi', 'mobile', 'mobile', 'mobile', 'unknown', 'unknown']);
});

test('새 버전 확인은 와이파이에서만, 걷는 중에는 안 함', () => {
  const nowMs = 10_000_000; const base = { saved: true, nowMs };
  assert.equal(shouldCheck({ ...base, kind: 'wifi' }), true);
  for (const kind of ['mobile', 'unknown']) assert.equal(shouldCheck({ ...base, kind }), false);
  assert.equal(shouldCheck({ ...base, kind: 'mobile', manual: true }), false);
  assert.equal(shouldCheck({ ...base, kind: 'unknown', manual: true }), true);
  assert.equal(shouldCheck({ ...base, kind: 'wifi', walking: true }), false);
  assert.equal(shouldCheck({ ...base, kind: 'wifi', lastCheckAt: nowMs - 60_000 }), false);
  assert.equal(shouldCheck({ saved: false, kind: 'mobile', nowMs }), true);       // 처음 저장
});

test('버전 이름과 목록 검사', () => {
  assert.equal(versionLabel('2026-12-05-ab12cd34'), '12월 5일 버전 (ab12)'); assert.equal(versionLabel(null), '알 수 없음');
  for (const bad of [null, {}, { version: 'a/b', files: {} }, { version: 'a', files: { 'index.html': 'x' } }]) assert.ok(!validVersionFile(bad));
});

// 서비스워커를 가짜 저장소로 돌려 본다
function worker(type, meta) {
  const scope = 'https://x.test/app/'; const stores = new Map(); const on = {};
  const open = async (n) => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n);
    return { match: async (u) => (m.has(u) ? new Response(m.get(u)) : undefined), put: async (u, r) => { m.set(u, await r.text()); }, delete: async (u) => m.delete(u) }; };
  const caches = { open, has: async (n) => stores.has(n), keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n) };
  stores.set('app-meta', new Map(Object.entries(meta).map(([k, v]) => [`${scope}__${k}`, v])));
  for (const v of ['v1', 'v2']) stores.set(`app-${v}`, new Map([[`${scope}index.html`, `page ${v}`], [`${scope}js/a.js`, `code ${v}`]]));
  const self = { registration: { scope }, navigator: { connection: type ? { type } : undefined }, addEventListener: (k, fn) => { on[k] = fn; } };
  vm.runInNewContext(read('sw.js'), { self, caches, Response, fetch: async () => new Response('net') });
  const get = async (path, mode = 'no-cors', cache = 'default') => { let out = null; on.fetch({ request: { url: scope + path, method: 'GET', mode, cache }, respondWith: (p) => { out = p; } }); return out && (await out).text(); };
  return { get, stores };
}

test('서비스워커: 저장된 앱을 열고, 없는 파일·새 버전 받기는 인터넷으로', async () => {
  const w = worker('cellular', { active: 'v1' });
  assert.equal(await w.get('', 'navigate'), 'page v1'); assert.equal(await w.get('js/a.js?x=1'), 'code v1');
  assert.equal(await w.get('js/none.js'), 'net'); assert.equal(await w.get('js/a.js', 'cors', 'no-store'), null); assert.equal(await w.get('design/x.html', 'navigate'), null);
  assert.equal(await worker('wifi', {}).get('', 'navigate'), 'net');
});

test('서비스워커: 와이파이에서 새로 열 때만 새 버전으로 바뀐다', async () => {
  for (const type of ['cellular', 'none', undefined]) { const w = worker(type, { active: 'v1', next: 'v2' }); assert.equal(await w.get('', 'navigate'), 'page v1'); assert.ok(w.stores.has('app-v2')); }
  const w = worker('wifi', { active: 'v1', next: 'v2' });
  assert.equal(await w.get('js/a.js'), 'code v1');                    // 쓰던 화면에는 섞이지 않는다
  assert.equal(await w.get('', 'navigate'), 'page v2'); assert.equal(await w.get('js/a.js'), 'code v2'); assert.ok(!w.stores.has('app-v1'));
  assert.equal(await worker(undefined, { active: 'v1', next: 'v2', go: 'v2' }).get('', 'navigate'), 'page v2');   // 직접 누름
});
