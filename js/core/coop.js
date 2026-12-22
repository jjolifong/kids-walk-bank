// 형제 협동 보상 "반쪽"(예: 치킨 반쪽) — 순수 함수.
// 폰마다 매주 1개까지. 칸마다 작은 확률로 나오고, 그 주 N번째 성공 미션에서는 꼭 나온다.
// 서버가 없으므로 두 폰의 반쪽을 맞추는 일은 부모가 눈으로 확인한다.
import { DEFAULTS } from './defaults.js';
import { weekStart, addWeeks } from './state.js';

// 이번 주 성공 미션 수. 실제 미션은 실제 기록만, 시뮬레이션 미션은 모든 기록을 센다(집에서 시험할 수 있게).
export function successesThisWeek(missions, nowMs, sim = false) {
  const from = weekStart(nowMs); const to = addWeeks(from, 1);
  return missions.filter((m) => (sim || !m.sim) && m.status === 'success' && m.endedAt >= from && m.endedAt < to).length;
}

// 이번 주 반쪽을 이미 찾았나. 시뮬레이션으로 찾은 것은 실제 미션을 막지 않는다.
export function halfThisWeek(halves, nowMs, sim = false) {
  const week = weekStart(nowMs);
  return halves.find((x) => x.weekStart === week && (sim || !x.sim)) || null;
}

// 아직 쓰지 않은 반쪽
export const unusedHalves = (halves) => halves.filter((x) => !x.usedAt);

/**
 * 성공한 미션 한 번에서 반쪽이 나올 칸 번호(0부터). 안 나오면 -1.
 * missions는 이번 미션을 넣기 전의 기록.
 */
export function rollHalfSlot(rng, slotCount, { missions, halves, nowMs, sim = false, cfg = DEFAULTS.coop }) {
  if (slotCount < 1 || halfThisWeek(halves, nowMs, sim)) return -1;
  for (let i = 0; i < slotCount; i++) if (rng() * 100 < cfg.chancePct) return i;
  return successesThisWeek(missions, nowMs, sim) + 1 >= cfg.guaranteeAt ? slotCount - 1 : -1;
}

// 보상 목록의 해당 칸 바로 뒤에 반쪽을 끼운다. 친구·돈 주머니는 그대로다(추가 보상).
export function withHalf(items, slot, nowMs) {
  if (slot < 0) return items;
  return [...items.slice(0, slot + 1), { kind: 'half', weekStart: weekStart(nowMs), stars: 0 }, ...items.slice(slot + 1)];
}

export function addHalf(halves, week, nowMs, sim = false) {
  return [...halves, { id: `${week}-${nowMs}`, weekStart: week, foundAt: nowMs, usedAt: null, ...(sim ? { sim: true } : {}) }];
}

export function useHalf(halves, id, nowMs) {
  return halves.map((x) => (x.id === id && !x.usedAt ? { ...x, usedAt: nowMs } : x));
}

// 폰 한 대가 한 주에 반쪽을 찾을 확률 (예산용): 하루 dailyLimit번, 성공률 successRate
export function weeklyHalfChance(slotCount, dailyLimit, successRate, cfg = DEFAULTS.coop) {
  const n = 7 * dailyLimit; let miss = 0; let prob = (1 - successRate) ** n;   // prob = 정확히 k번 성공할 확률
  if (successRate >= 1) return n >= cfg.guaranteeAt ? 1 : 1 - (1 - cfg.chancePct / 100) ** (slotCount * n);
  for (let k = 0; k <= n; k++) {
    if (k < cfg.guaranteeAt) miss += prob * (1 - cfg.chancePct / 100) ** (slotCount * k);
    prob *= ((n - k) / (k + 1)) * (successRate / (1 - successRate));
  }
  return 1 - miss;
}
