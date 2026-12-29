// 백업 파일 만들기·읽기 (순수 함수). 파일은 부모가 직접 보관하며 어디로도 전송하지 않는다.
import { migrate, activeProfile, dateKey } from './state.js';
import { LEDGER_TYPES, ACCOUNTS, balance } from './ledger.js';
import { CHARACTER_POOL } from './characters.js';
import { PRIZES } from './look.js';
import { COMPANIONS } from './companions.js';

const APP_ID = 'dragon-radar-bank';

// PIN 해시는 넣지 않는다(4자리라서 파일이 새면 알아낼 수 있음).
export function makeBackup(state, nowMs) {
  const { pinHash, ...parent } = state.parent;
  return JSON.stringify({ app: APP_ID, kind: 'backup', exportedAt: nowMs, state: { ...state, parent } }, null, 1);
}

export function backupFileName(nowMs) {
  return `용돈은행_백업_${dateKey(nowMs)}.json`;
}

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const knownChar = (id) => CHARACTER_POOL.some((c) => c.id === id);
const knownBuddy = (id) => COMPANIONS.some((c) => c.id === id);
const posInt = (n) => Number.isInteger(n) && n > 0;

function validItem(x) {
  if (!isObj(x)) return false;
  if (x.kind === 'pouch' && x.buddy !== undefined && !knownBuddy(x.buddy)) return false;
  return x.kind === 'pouch' ? posInt(x.amount) || knownChar(x.charId) : x.kind === 'char' && knownChar(x.charId);
}

const validCells = (list) => Array.isArray(list) && list.every((c) => isObj(c) && Number.isFinite(c.runId));
const validPhone = (x) => isObj(x) && validCells(x.cells) && Array.isArray(x.coupons)
  && x.coupons.every((c) => isObj(c) && typeof c.id === 'string' && posInt(c.minutes) && validCells(c.cells));

const validIds = (list) => Array.isArray(list) && list.every((x) => isObj(x) && typeof x.id === 'string');
const validClaw = (x) => isObj(x) && validIds(x.keys) && validIds(x.items) && x.items.every((i) => PRIZES.some((p) => p.id === i.id)) && Number.isInteger(x.misses) && x.misses >= 0
  && (x.prize === null || (isObj(x.prize) && (x.prize.kind === 'item' ? PRIZES.some((p) => p.id === x.prize.id) : x.prize.kind === 'phone' ? posInt(x.prize.minutes) : x.prize.kind === 'char' && knownChar(x.prize.charId))));

function validProfile(p) {
  return isObj(p) && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.avatar === 'string'
    && Array.isArray(p.ledger) && p.ledger.every((e) => isObj(e) && LEDGER_TYPES.includes(e.type) && ACCOUNTS.includes(e.account) && Number.isInteger(e.amount) && Number.isFinite(e.ts))
    && isObj(p.collection) && Object.entries(p.collection).every(([id, n]) => knownChar(id) && posInt(n))
    && Array.isArray(p.missions) && p.missions.every((m) => isObj(m) && Number.isFinite(m.endedAt))
    && (p.pending === null || (isObj(p.pending) && (Array.isArray(p.pending.items) ? p.pending.items.every(validItem) : knownChar(p.pending.charId))))
    && (p.withdrawRequest === null || (isObj(p.withdrawRequest) && posInt(p.withdrawRequest.amount) && Number.isFinite(p.withdrawRequest.ts)))
    && (p.withdrawResult === null || (isObj(p.withdrawResult) && posInt(p.withdrawResult.amount)))
    && (p.goal === null || (isObj(p.goal) && typeof p.goal.name === 'string' && posInt(p.goal.amount)))
    && (p.interestSettledAt === null || Number.isFinite(p.interestSettledAt))
    && Array.isArray(p.coopHalves) && p.coopHalves.every((x) => isObj(x) && Number.isFinite(x.weekStart))
    && validPhone(p.phone) && validClaw(p.claw) && validIds(p.buddies) && p.buddies.every((x) => knownBuddy(x.id)) && posInt(p.levelFloor);
}

/**
 * 백업 글자 → 복원할 상태. 지금 기기의 PIN은 그대로 둔다. 예전 구조의 백업은 마이그레이션한다.
 * 문제가 있으면 Error('not-backup' | 'newer' | 'broken')를 던지고, 호출한 쪽은 지금 상태를 바꾸지 않는다.
 */
export function readBackup(text, currentState, nowMs) {
  let file;
  try { file = JSON.parse(text); } catch (e) { throw new Error('not-backup'); }
  if (!isObj(file) || file.app !== APP_ID || file.kind !== 'backup' || !isObj(file.state)) throw new Error('not-backup');
  let state;
  try { state = migrate(file.state, nowMs); } catch (e) { throw new Error(/newer/.test(e.message) ? 'newer' : 'broken'); }
  if (!Array.isArray(state.profiles) || !state.profiles.length || !state.profiles.every(validProfile)) throw new Error('broken');
  return { state: { ...state, parent: { ...state.parent, pinHash: currentState.parent.pinHash } }, exportedAt: file.exportedAt };
}

// 복원 전에 부모가 비교할 요약
export function summarize(state) {
  const p = activeProfile(state);
  return {
    name: p.name, wallet: balance(p.ledger, 'wallet'), bank: balance(p.ledger, 'bank'),
    friends: Object.values(p.collection).reduce((a, b) => a + b, 0),
    missions: p.missions.filter((m) => !m.sim && m.status === 'success').length,
  };
}
