// 상태 구조·마이그레이션·직렬화 (순수 함수 — 저장소 접근은 js/device/storage.js)
import { SCHEMA_VERSION, RULE_REV, defaultSettings } from './defaults.js';

export function createProfile(id, name, avatar) {
  return { id, name, avatar, ledger: [], collection: {}, missions: [], pending: null }; // pending: 아직 터치해서 수집하지 않은 캐릭터
}

export function createInitialState(nowMs) {
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: nowMs,
    settings: defaultSettings(),
    parent: { pinHash: null },       // SHA-256 해시만 저장
    activeProfileId: 'p1',
    profiles: [createProfile('p1', '용사', '🦖')],
  };
}

// 구버전 → 현재 버전. 단계 함수를 차례로 적용한 뒤 누락 필드를 보정한다.
// 구조를 바꿀 때는 여기에 (from → to) 단계 함수를 추가한다.
const MIGRATIONS = {
  // v1 → v2: 지갑/은행 분리. 기존 장부는 모두 은행 돈으로 옮긴다(잔고 보존).
  1: (s) => ({
    ...s,
    schemaVersion: 2,
    profiles: (s.profiles || []).map((p) => ({
      ...p,
      ledger: (p.ledger || []).map((e) => ({ ...e, account: e.account || 'bank' })),
    })),
  }),
};

export function migrate(raw, nowMs) {
  if (!raw || typeof raw !== 'object') return createInitialState(nowMs);
  let s = raw;
  if (!Number.isInteger(s.schemaVersion)) throw new Error('schemaVersion missing');
  if (s.schemaVersion > SCHEMA_VERSION) throw new Error('state is newer than this app');
  while (s.schemaVersion < SCHEMA_VERSION) {
    const step = MIGRATIONS[s.schemaVersion];
    if (!step) throw new Error('no migration from ' + s.schemaVersion);
    s = step(s);
  }
  // 누락 필드 보정 (기존 데이터는 그대로 유지)
  return {
    ...s,
    settings: fixSettings(s.settings),
    parent: { pinHash: null, ...(s.parent || {}) },
    profiles: (s.profiles || []).map((p) => ({ ledger: [], collection: {}, missions: [], pending: null, ...p })),
  };
}

// 설정 보정: 기본값으로 누락을 채우고, 미션 규칙이 개정되면(ruleRev) 거리·하루 횟수만 새 기본값으로 한 번 바꾼다.
// 구조 변경이 아니라 설정 값 변경이라 schemaVersion은 그대로 둔다. 기본급(wage)은 폐지되어 버린다.
function fixSettings(saved) {
  const base = defaultSettings();
  const merged = { ...base, ...(saved || {}) };
  const rev = (saved && saved.ruleRev) || 0;
  if (rev < 2) { merged.distanceM = base.distanceM; merged.dailyMissionLimit = base.dailyMissionLimit; }  // 2km 목표 개정
  if (rev < 3 && merged.minSpeedKmh === 4) merged.minSpeedKmh = base.minSpeedKmh;                           // 최저 속도 3.5 개정(바꾼 값은 유지)
  merged.ruleRev = RULE_REV;
  delete merged.wage; delete merged.preset;
  return merged;
}

// 저장 문자열의 schemaVersion (읽을 수 없으면 null) — 마이그레이션 전 백업 판단용
export function versionOf(text) {
  try { const v = JSON.parse(text).schemaVersion; return Number.isInteger(v) ? v : null; } catch (e) { return null; }
}

export function serialize(state) {
  return JSON.stringify(state);
}

export function parse(text, nowMs) {
  return migrate(JSON.parse(text), nowMs);
}

export function activeProfile(state) {
  return state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
}

// 불변 업데이트: 활성 프로필을 fn으로 바꾼 새 상태
export function updateActiveProfile(state, fn) {
  const id = activeProfile(state).id;
  return { ...state, profiles: state.profiles.map((p) => (p.id === id ? fn(p) : p)) };
}

// 로컬 날짜 키 (하루 미션 횟수 계산용)
export function dateKey(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 오늘 성공한 실제(시뮬 제외) 미션 횟수 — 중도 포기·안전 상한 종료는 세지 않는다
export function missionsToday(profile, nowMs) {
  const key = dateKey(nowMs);
  return profile.missions.filter((m) => !m.sim && m.status === 'success' && dateKey(m.endedAt) === key).length;
}

// 수집 대기 중인 보상 목록. 예전 모양({charId,…})도 읽는다.
export function pendingItems(pending) {
  if (!pending) return [];
  if (Array.isArray(pending.items)) return pending.items;
  if (pending.charId) return [{ kind: 'char', charId: pending.charId, stars: pending.stars || 0 }];
  return [];
}

// 상점은 오늘 미션을 성공한 날만 열린다. 부모 모드에서는 항상 열림(테스트용).
export function isShopOpen(profile, nowMs, parentUnlocked = false) {
  return parentUnlocked || missionsToday(profile, nowMs) >= 1;
}
