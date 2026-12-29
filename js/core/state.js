// 상태 구조·마이그레이션·직렬화 (순수 함수 — 저장소 접근은 js/device/storage.js)
import { DEFAULTS, SCHEMA_VERSION, RULE_REV, defaultSettings } from './defaults.js';
import { withoutSim } from './ledger.js';
import { emptyCompanion } from './companions.js';
import { defaultLook } from './look.js';
import { emptyPhone, addCell, clearSimPhone } from './phoneTime.js';
import { emptyClaw, clearSimClaw } from './claw.js';
import { moneyLevel } from './level.js';

// v3에서 추가된 은행 칸의 빈 값
const emptyBankFields = () => ({
  withdrawRequest: null,        // 승인을 기다리는 출금 요청 { amount, ts, sim? }
  withdrawResult: null,         // 마지막 승인/거절 결과(아이에게 한 번 보여 줌) { status, amount, ts }
  goal: null,                   // 목표 저축 { name, amount, createdAt }
  interestSettledAt: null,      // 이자를 정산한 마지막 일요일 0시(ms). null이면 첫 실행 때 이번 주로 정한다
  coopHalves: [],               // 없어진 협동 보상(v2.10)의 옛 기록. 화면에는 나오지 않고 보관만 한다
});

export function createProfile(id, name, avatar) {
  return { id, name, avatar, ledger: [], collection: {}, missions: [], pending: null, ...emptyBankFields(), companion: emptyCompanion(), look: defaultLook(), phone: emptyPhone(), claw: emptyClaw(), buddies: [], levelFloor: 1 }; // levelFloor: 이보다 낮은 레벨로는 내려가지 않는다 · pending: 아직 터치해서 수집하지 않은 캐릭터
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
  // v2 → v3: 은행 완성(출금 요청·목표·이자 정산 시각·협동 반쪽) 칸 추가. 장부·도감은 건드리지 않는다.
  2: (s) => ({
    ...s,
    schemaVersion: 3,
    profiles: (s.profiles || []).map((p) => ({ ...emptyBankFields(), ...p })),
  }),
  // v3 → v4: 짝꿍(고른 친구·지어 준 이름) 칸 추가. 처음에는 지금처럼 비피.
  3: (s) => ({
    ...s,
    schemaVersion: 4,
    profiles: (s.profiles || []).map((p) => ({ companion: emptyCompanion(), ...p })),
  }),
  // v4 → v5: 내 캐릭터 모습(머리·옷·소품) 칸 추가. 처음에는 지금까지의 용사 차림. 이름·장부·도감은 그대로.
  4: (s) => ({
    ...s,
    schemaVersion: 5,
    profiles: (s.profiles || []).map((p) => ({ look: defaultLook(), ...p })),
  }),
  // v5 → v6: 협동 반쪽(치킨)을 폰 시간 배터리로 바꿈. 이번 주에 목표를 다 걸은 만큼 칸을 이어받는다. 장부·도감·기록은 그대로.
  5: (s, nowMs) => ({
    ...s,
    schemaVersion: 6,
    profiles: (s.profiles || []).map((p) => ({ phone: weekCells(p.missions || [], nowMs), ...p, pending: withoutHalf(p.pending) })),
  }),
  // v6 → v7: 황금열쇠·랜덤박스 칸 추가. 다른 것은 건드리지 않는다.
  6: (s) => ({
    ...s,
    schemaVersion: 7,
    profiles: (s.profiles || []).map((p) => ({ claw: emptyClaw(), ...p })),
  }),
  // v7 → v8: 레벨을 은행 돈 대신 걸은 거리로 정한다. 돈으로 이미 오른 레벨은 최소 레벨로 남긴다. 다른 것은 건드리지 않는다.
  7: (s) => ({
    ...s,
    schemaVersion: 8,
    profiles: (s.profiles || []).map((p) => ({ levelFloor: moneyLevel(p.ledger), ...p })),
  }),
  // v8 → v9: 보물 상자에서 만난 짝꿍 칸 추가. 다른 것은 건드리지 않는다.
  8: (s) => ({
    ...s,
    schemaVersion: 9,
    profiles: (s.profiles || []).map((p) => ({ buddies: [], ...p })),
  }),
};

const weekCells = (missions, nowMs) => missions
  .filter((m) => !m.sim && m.status === 'success' && m.endedAt >= weekStart(nowMs) && m.endedAt <= nowMs)
  .reduce((ph, m) => addCell(ph, { runId: m.runId ?? m.endedAt, ts: m.endedAt }, DEFAULTS.phone.minutes), emptyPhone());

// 아직 열지 않은 반쪽을 수집 대기에서 뺀다
function withoutHalf(pending) {
  if (!Array.isArray(pending?.items)) return pending ?? null;
  const items = pending.items.filter((x) => x.kind !== 'half');
  return items.length ? { ...pending, items } : null;
}

export function migrate(raw, nowMs) {
  if (!raw || typeof raw !== 'object') return createInitialState(nowMs);
  let s = raw;
  if (!Number.isInteger(s.schemaVersion)) throw new Error('schemaVersion missing');
  if (s.schemaVersion > SCHEMA_VERSION) throw new Error('state is newer than this app');
  while (s.schemaVersion < SCHEMA_VERSION) {
    const step = MIGRATIONS[s.schemaVersion];
    if (!step) throw new Error('no migration from ' + s.schemaVersion);
    s = step(s, nowMs);
  }
  // 누락 필드 보정 (기존 데이터는 그대로 유지)
  return {
    ...s,
    settings: fixSettings(s.settings),
    parent: { pinHash: null, ...(s.parent || {}) },
    profiles: (s.profiles || []).map((p) => ({ ledger: [], collection: {}, missions: [], pending: null, ...emptyBankFields(), companion: emptyCompanion(), look: defaultLook(), phone: emptyPhone(), claw: emptyClaw(), buddies: [], levelFloor: 1, ...p })),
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
  if (rev < 4 && merged.pouchChancePct === 10) merged.pouchChancePct = base.pouchChancePct;                 // 돈 주머니 → 보물 상자 15%(바꾼 값은 유지)
  if (rev < 5) {                                                                                             // 형제 사이 돈 차이 줄이기(바꾼 값은 유지)
    if (merged.finishBonus === 230) merged.finishBonus = base.finishBonus;
    if (merged.starBonus === 50) merged.starBonus = base.starBonus;
  }
  merged.ruleRev = RULE_REV;
  delete merged.wage; delete merged.preset;
  delete merged.coopOn; delete merged.coopName; delete merged.coopSide;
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

// 그 시각이 속한 주의 시작 = 일요일 0시(기기 시간대)
export function weekStart(ms) {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()).getTime();
}

// n주 뒤의 같은 시각(서머타임이 있어도 0시 유지)
export function addWeeks(ms, n) {
  const d = new Date(ms); d.setDate(d.getDate() + 7 * n);
  return d.getTime();
}

// 시뮬레이션으로 생긴 거래·기록·요청을 모두 지운 프로필 (부모 테스트 도구)
export function clearSimData(profile, nowMs) {
  return {
    ...profile,
    ledger: withoutSim(profile.ledger, nowMs),
    missions: profile.missions.filter((m) => !m.sim),
    withdrawRequest: profile.withdrawRequest?.sim ? null : profile.withdrawRequest,
    coopHalves: profile.coopHalves.filter((x) => !x.sim),
    phone: clearSimPhone(profile.phone),
    claw: clearSimClaw(profile.claw),
    buddies: profile.buddies.filter((x) => !x.sim),
  };
}

// 오늘 성공한 실제(시뮬 제외) 미션 횟수 — 중도 포기·안전 상한 종료는 세지 않는다
export function missionsToday(profile, nowMs) {
  const key = dateKey(nowMs);
  return profile.missions.filter((m) => !m.sim && m.status === 'success' && dateKey(m.endedAt) === key).length;
}

// 오늘 쓴 미션 횟수(하루 상한 계산용): 성공 + 한 칸이라도 보상을 받고 멈춘 미션. 한 칸만 걷고 반복하는 것을 막는다.
export function missionsUsedToday(profile, nowMs) {
  const key = dateKey(nowMs);
  return profile.missions.filter((m) => !m.sim && (m.status === 'success' || m.status === 'partial') && dateKey(m.endedAt) === key).length;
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
