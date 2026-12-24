// 자동 백업 폴더: 부모가 고른 폴더에 파일을 덮어쓴다. 폰 안에서만 쓰고 어디로도 보내지 않는다.
// 시뮬레이션이면 브라우저 안의 연습 폴더를 쓴다(진짜 백업이 아님).
const DB = 'dragonRadar.backup'; const STORE = 'folder'; const KEY = 'handle';
const META_KEY = 'dragonRadar.autoBackup';

function db(run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, 'readwrite'); const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => { open.result.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error); };
    };
  });
}

export const folderSupported = () => 'showDirectoryPicker' in window;

// 폴더 고르기(버튼을 누른 순간에만 열 수 있다). 취소하면 null.
export async function pickFolder({ sim = false } = {}) {
  let dir;
  if (sim) dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('sim-backup', { create: true });
  else {
    try { dir = await window.showDirectoryPicker({ id: 'pocket-bank', mode: 'readwrite', startIn: 'documents' }); } catch (e) { if (e.name === 'AbortError') return null; throw e; }
  }
  return dir;
}
export const rememberFolder = (dir) => db((s) => s.put(dir, KEY));
export const forgetFolder = () => db((s) => s.delete(KEY));
export async function loadFolder() { try { return (await db((s) => s.get(KEY))) || null; } catch (e) { return null; } }

// 쓸 수 있나. ask이면 허용 창을 띄운다.
export async function canWrite(dir, ask) {
  if (!dir.queryPermission) return true;
  const opt = { mode: 'readwrite' };
  if (await dir.queryPermission(opt) === 'granted') return true;
  return ask && await dir.requestPermission(opt) === 'granted';
}

export async function writeFile(dir, name, text) {
  const file = await dir.getFileHandle(name, { create: true });
  const out = await file.createWritable();
  try { await out.write(text); await out.close(); } catch (e) { try { await out.abort(); } catch (e2) { /* 무시 */ } throw e; }
  if (await (await file.getFile()).text() !== text) throw new Error('verify');     // 제대로 써졌는지 다시 읽어 본다
}

// 조건에 맞는 파일의 글자들 [{ name, text }]
export async function readFiles(dir, match) {
  const out = [];
  for await (const [name, f] of dir.entries()) if (f.kind === 'file' && match(name)) out.push({ name, text: await (await f.getFile()).text() });
  return out;
}

// 이 폰의 백업 상태. 게임 상태(state)와 따로 두어 백업·복원에 섞이지 않게 한다.
export function loadMeta() { try { return JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch (e) { return {}; } }
export function saveMeta(meta) { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* 무시 */ } }
