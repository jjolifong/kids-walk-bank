// 자동 백업 규칙: 언제 저장할지, 빈 게임이 좋은 백업을 덮지 않게 막을지 (순수 함수)
// meta는 이 폰의 백업 상태(게임 상태와 따로 보관): { mode, at, sig, records, paused, fail }
import { DEFAULTS } from './defaults.js';

const DAY_MS = 86400000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 요일마다 파일 하나. 다음 주 같은 요일에 덮어쓴다.
export const weekdayFileName = (nowMs) => `용돈은행_${WEEKDAYS[new Date(nowMs).getDay()]}.json`;
export const isWeekdayFile = (name) => WEEKDAYS.some((d) => name === `용돈은행_${d}.json`);

// 쌓인 기록의 양. 데이터가 지워졌는지 알아볼 때 쓴다.
export const recordCount = (state) => state.profiles.reduce((n, p) => n + p.ledger.length + p.missions.length + Object.keys(p.collection).length, 0);

// 내용이 바뀌었는지 비교하는 짧은 값
export function signature(state) {
  const { parent, ...rest } = state; const text = JSON.stringify(rest);
  let a = 5381; let b = 52711;
  for (let i = 0; i < text.length; i += 1) { const c = text.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; }
  return `${text.length}-${a.toString(36)}-${b.toString(36)}`;
}

// 기록이 갑자기 절반 아래로 줄었으면 지워진 것으로 본다
export const looksWiped = (now, last) => last > 0 && now < last * DEFAULTS.autoBackup.wipedRatio;

/**
 * 지금 저장할까? reason: 'deposit'(저금) | 'start'(출발) | 'manual'(부모가 누름)
 * 반환 { action: 'skip' | 'pause' | 'save', ask }  ask: 폴더 허용 창을 띄워도 되는가
 */
export function decideBackup(meta, state, nowMs, reason) {
  const cfg = DEFAULTS.autoBackup;
  if (!meta?.mode) return { action: 'skip', ask: false };
  const records = recordCount(state);
  if (meta.paused || looksWiped(records, meta.records || 0)) return { action: 'pause', ask: false };
  if (reason === 'manual') return { action: 'save', ask: true };
  if (!records || signature(state) === meta.sig) return { action: 'skip', ask: false };
  const age = nowMs - (meta.at || 0);
  if (meta.mode === 'download' && age < cfg.downloadEveryDays * DAY_MS) return { action: 'skip', ask: false };
  return { action: 'save', ask: reason === 'deposit' || age >= cfg.askAfterDays * DAY_MS };
}

export const afterSave = (meta, state, nowMs) => ({ ...meta, at: nowMs, sig: signature(state), records: recordCount(state), paused: false, fail: null });
