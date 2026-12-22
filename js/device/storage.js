// localStorage 저장·불러오기. 불러오기에 실패해도 기존 데이터는 지우지 않고 따로 보관한다.
import { createInitialState, parse, serialize, versionOf } from '../core/state.js';
import { SCHEMA_VERSION } from '../core/defaults.js';

const KEY = 'dragonRadar.state';

export function loadState(nowMs = Date.now()) {
  let text = null;
  try { text = localStorage.getItem(KEY); } catch (e) { return { state: createInitialState(nowMs), warning: '저장소를 쓸 수 없어요(저장 안 됨)' }; }
  if (text == null) return { state: createInitialState(nowMs), warning: null };
  // 구조가 바뀌는 업데이트 직전에 원본을 한 번 복사해 둔다 (아이 데이터 보호)
  const v = versionOf(text);
  if (v != null && v < SCHEMA_VERSION) {
    try { localStorage.setItem(`${KEY}.backup.v${v}`, text); } catch (e) { /* 무시 */ }
  }
  try {
    return { state: parse(text, nowMs), warning: null };
  } catch (e) {
    // 아이 데이터 보호: 읽지 못한 원본을 백업 키로 옮겨 둔다.
    const backupKey = `${KEY}.unreadable.${nowMs}`;
    try { localStorage.setItem(backupKey, text); } catch (e2) { /* 무시 */ }
    return { state: createInitialState(nowMs), warning: `저장된 데이터를 읽지 못해 새로 시작했어요. 원본은 '${backupKey}'에 보관됨 (${e.message})` };
  }
}

export function saveState(state) {
  try { localStorage.setItem(KEY, serialize(state)); return true; } catch (e) { return false; }
}

// 백업에서 복원하기 직전의 상태를 한 벌 남겨 둔다(가장 최근 1개). 남기지 못하면 false → 복원하지 않는다.
const UNDO_KEY = `${KEY}.beforeRestore`;
export function saveBeforeRestore(state) { try { localStorage.setItem(UNDO_KEY, serialize(state)); return true; } catch (e) { return false; } }
export function loadBeforeRestore(nowMs = Date.now()) { try { const t = localStorage.getItem(UNDO_KEY); return t ? parse(t, nowMs) : null; } catch (e) { return null; } }

// 글자를 파일로 내려받기 (기기 안에서만 처리, 전송 없음)
export function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// 브라우저의 자동 정리를 막도록 영구 저장소 요청 (실패해도 무방)
export async function requestPersist() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; }
}

// PIN → SHA-256 16진 문자열. crypto.subtle은 https/localhost에서만 있다.
export async function hashPin(pin) {
  if (!globalThis.crypto || !crypto.subtle) throw new Error('이 주소에서는 PIN을 안전하게 저장할 수 없어요(https 또는 localhost 필요)');
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dragon-radar:' + pin));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// 걷는 중인 미션의 임시 저장(이어하기용). 상태(state)와 별도 칸이라 구조 버전과 무관하다.
const CP_KEY = 'dragonRadar.activeMission';
export function saveCheckpoint(snap) { try { localStorage.setItem(CP_KEY, JSON.stringify(snap)); return true; } catch (e) { return false; } }
export function loadCheckpoint() { try { const t = localStorage.getItem(CP_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
export function clearCheckpoint() { try { localStorage.removeItem(CP_KEY); } catch (e) { /* 무시 */ } }
