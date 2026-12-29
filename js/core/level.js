// 레벨과 칭호: 지금까지 걸은 거리로 정한다 (순수 함수, 계획서 4.2).
// 걸은 기록에서 계산하므로 따로 저장하지 않는다. levelFloor만 저장한다(돈으로 레벨을 정하던 때에 오른 레벨이 내려가지 않게).
import { DEFAULTS } from './defaults.js';

// 기록 하나에서 걸은 거리(m). 다 걸었으면 목표 거리, 쉬다 만 날은 채운 칸까지.
// walkedM이 없는 예전 기록은 기본 칸 길이로 셈한다. 시뮬레이션은 세지 않는다.
export function walkedOf(m) {
  if (m.sim) return 0;
  if (m.status === 'success') return m.distanceM || 0;
  return m.walkedM ?? Math.min(m.distanceM || 0, (m.slots || 0) * DEFAULTS.mission.slotM);
}
export const totalWalkedM = (missions = []) => missions.reduce((sum, m) => sum + walkedOf(m), 0);

const reached = (table, value) => table.findLastIndex((need) => value >= need) + 1;

// { level, title, walkedM, next: null | { level, title, needM, leftM }, pct }
export function levelOf(profile) {
  const table = DEFAULTS.levels;
  const walkedM = totalWalkedM(profile.missions);
  const level = Math.min(table.length, Math.max(reached(table.map((l) => l.needM), walkedM), profile.levelFloor || 1));
  const now = { level, title: table[level - 1].title, walkedM };
  const up = table[level];
  if (!up) return { ...now, next: null, pct: 100 };
  return { ...now, next: { level: level + 1, title: up.title, needM: up.needM, leftM: up.needM - walkedM }, pct: Math.floor((walkedM / up.needM) * 100) };
}

// 이 미션을 걷기 전의 레벨(레벨 업 축하용)
export const levelBefore = (profile, runId) => levelOf({ ...profile, missions: profile.missions.filter((m) => m.runId !== runId) }).level;

// 예전 규칙(은행에 가장 많이 모았던 돈)으로 올랐던 레벨. 옮길 때 한 번만 쓴다.
export function moneyLevel(ledger = []) {
  let sum = 0; let peak = 0;
  for (const e of ledger) if (e.account === 'bank' && !e.sim) { sum += e.amount; peak = Math.max(peak, sum); }
  return reached(DEFAULTS.oldLevelWon, peak);
}
