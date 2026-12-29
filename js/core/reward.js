// 미션 보상 지급 (순수 함수). 칸을 채울 때마다 보상 1개를 바로 확보하고, 목표를 다 걸으면 '성공'으로 바꾼다.
// 기록 status: 'partial'(칸은 채웠지만 목표 전) → 'success'(목표 달성). 상점·폰 배터리는 success만 센다.
import { pendingItems } from './state.js';
import { addCell } from './phoneTime.js';
import { slotEndM } from './mission.js';
import { earnLeft } from './earnings.js';
import { makeEntry, append } from './ledger.js';

const recordOf = (profile, runId) => profile.missions.find((m) => m.runId === runId);

function putRecord(profile, mission, { nowMs, sim, status }) {
  const rec = {
    runId: mission.runId, startedAt: mission.startedAt, endedAt: nowMs, status, sim, distanceM: mission.distanceM,
    avgKmh: mission.avgKmh ?? null, slots: mission.slots.length, slotStars: mission.slots.map((x) => x.stars),
    walkedM: Math.round(slotEndM(mission, mission.slots.length)),   // 채운 칸까지 걸은 거리(레벨 계산용)
  };
  const exists = !!recordOf(profile, mission.runId);
  return exists ? profile.missions.map((m) => (m.runId === mission.runId ? rec : m)) : [...profile.missions, rec];
}

/**
 * 채운 칸 중 아직 보상을 주지 않은 칸의 보상을 뽑아 수집 대기(pending)에 넣는다.
 * 이미 준 칸 수를 미션과 기록 양쪽에서 확인하므로 앱이 꺼졌다 이어해도 두 번 주지 않는다.
 * roll(stars) → 보상 하나. 반환: { profile, mission }
 */
export function grantSlots(profile, mission, { nowMs, sim, roll }) {
  const given = Math.max(mission.awarded || 0, recordOf(profile, mission.runId)?.slots || 0);
  if (mission.slots.length <= given) return { profile, mission };
  const fresh = mission.slots.slice(given).map((s, i) => ({ ...roll(s.stars), slot: given + i + 1 }));
  const old = profile.pending;
  return {
    mission: { ...mission, awarded: mission.slots.length },
    profile: {
      ...profile,
      missions: putRecord(profile, mission, { nowMs, sim, status: 'partial' }),
      pending: { items: [...pendingItems(old), ...fresh], total: mission.slotsTotal, sim: sim || !!old?.sim },
    },
  };
}

// 목표 달성: 기록을 성공으로 바꾸고, 완주 보너스를 이번 주 상한 안에서 지갑에 넣고(같은 미션은 한 번만), 폰 배터리를 한 칸 채운다(phoneMinutes가 없으면 꺼 둔 것).
export function completeMission(profile, mission, { nowMs, sim, phoneMinutes = null, bonus = 0, weeklyEarnLimit = Infinity }) {
  const items = pendingItems(profile.pending);
  const before = recordOf(profile, mission.runId);
  const paid = before?.status === 'success' ? 0 : Math.min(bonus, earnLeft(profile.ledger, nowMs, weeklyEarnLimit, sim));
  const missions = putRecord(profile, mission, { nowMs, sim, status: 'success' })
    .map((m) => (m.runId === mission.runId ? { ...m, bonus: before?.bonus ?? paid } : m));
  return {
    ...profile,
    missions,
    ledger: paid > 0 ? append(profile.ledger, makeEntry({ type: 'finish', amount: paid, ts: nowMs, note: '완주 보너스', sim, account: 'wallet' })) : profile.ledger,
    phone: phoneMinutes ? addCell(profile.phone, { runId: mission.runId, ts: nowMs, sim }, phoneMinutes) : profile.phone,
    pending: items.length ? { items, total: mission.slotsTotal, sim, complete: true, avgKmh: mission.avgKmh } : null,
  };
}

// 수집 대기의 맨 앞 하나를 꺼낸 뒤의 pending. 여는 동안 새 칸이 채워져 늘어난 목록도 그대로 보존한다.
export function takeFirst(pending) {
  const rest = pendingItems(pending).slice(1);
  return rest.length ? { ...pending, items: rest } : null;
}
