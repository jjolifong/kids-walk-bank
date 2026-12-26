// 홈 그림 속 산책길 (순수 함수): 칸마다 서 있는 친구의 상태와 자리
import { dateKey, pendingItems } from './state.js';
import { slotCount } from './mission.js';

// 방금 연 칸에서 누구를 만났는지 마지막 기록에 적는다. 홈 그림에만 쓰는 덤이라, 없는 예전 기록도 그대로 읽힌다.
export function markMet(missions, slot, who) {
  if (!slot || !missions.length) return missions;
  const last = missions[missions.length - 1];
  return [...missions.slice(0, -1), { ...last, met: { ...last.met, [slot]: who } }];
}

/**
 * 산책길 칸 목록. state: 'todo'(아직) | 'waiting'(만났지만 안 열어 봄) | 'met'(만남).
 * mission: 이어 걸을 수 있는 미션(없으면 null). ended: 오늘은 더 못 걷거나 만날 친구가 남은 때.
 */
export function routeSpots(profile, { distanceM, slotM, nowMs, sim = false, mission = null, ended = false }) {
  const last = profile.missions[profile.missions.length - 1];
  const today = last && !!last.sim === sim && dateKey(last.endedAt) === dateKey(nowMs) ? last : null;
  const rec = mission ? (today?.runId === mission.runId ? today : null) : ended ? today : null;
  const total = mission?.slotsTotal ?? (rec ? slotCount(rec.distanceM, slotM) : slotCount(distanceM, slotM));
  const filled = Math.min(total, mission ? mission.slots.length : rec?.slots ?? 0);
  const waiting = new Set(pendingItems(profile.pending).map((x) => x.slot));
  return Array.from({ length: total }, (_, i) => {
    const n = i + 1;
    if (n > filled) return { n, state: 'todo', who: null };
    return waiting.has(n) ? { n, state: 'waiting', who: null } : { n, state: 'met', who: rec?.met?.[n] ?? null };
  });
}

// 길 위의 자리(%): 가까운 곳에서 깃발까지. h는 그림 높이
const PATH = [[69, 91, 17], [79, 77.5, 14], [80, 63.5, 11], [70, 55.5, 8.5]];
export function spotPlace(i, total) {
  const t = (total > 1 ? i / (total - 1) : 1) * (PATH.length - 1);
  const k = Math.min(PATH.length - 2, Math.floor(t)); const [a, b] = [PATH[k], PATH[k + 1]];
  const mix = (j) => a[j] + (b[j] - a[j]) * (t - k);
  return { x: mix(0), y: mix(1), h: mix(2) * Math.min(1, 5 / total) };
}
