// 에너지 게이지·칸(500m)·속도 ⭐ (순수 함수). 시간(nowMs)은 인자로 주입한다.
// 제한 시간은 없다. 목표 거리를 최소 속도 이상으로 걸으면 성공, 안전 상한(maxDurationSec)을 넘기면 보상 없이 종료.
// 목표 거리를 slotM(기본 500m)마다 나눈 "칸"을 걸을 때마다 신호 포착 — 칸의 평균 속도가 그 칸의 ⭐를 정한다.
import { DEFAULTS } from './defaults.js';
import { dateKey } from './state.js';

// 칸 수 = 목표 거리 ÷ 보상 구간 (반올림, 1~maxSlots)
export function slotCount(distanceM, slotM = DEFAULTS.mission.slotM, maxSlots = DEFAULTS.mission.maxSlots) {
  return Math.min(maxSlots, Math.max(1, Math.round(distanceM / slotM)));
}

// 설정의 ⭐ 기준 속도로 등급표를 만든다 (확률은 기본 등급표에서 가져옴)
export function buildTiers(star1Kmh, star2Kmh, base = DEFAULTS.speedTiers) {
  const at = (stars) => base.find((t) => t.stars === stars);
  return [{ ...at(2), minKmh: star2Kmh }, { ...at(1), minKmh: star1Kmh }];
}

/**
 * 미션 규칙(설정) 검증: { ok, message }. 칸 수 상한, 최저 ≤ ⭐ < ⭐⭐ 순서.
 */
export function validateRule({ distanceM, slotM, minSpeedKmh, star1Kmh, star2Kmh }, maxSlots = DEFAULTS.mission.maxSlots) {
  if (Math.round(distanceM / slotM) > maxSlots) return { ok: false, message: `칸이 너무 많아요(최대 ${maxSlots}칸). 보상 구간을 늘리거나 목표 거리를 줄여요` };
  if (star1Kmh < minSpeedKmh) return { ok: false, message: '⭐ 속도는 최소 속도보다 낮을 수 없어요' };
  if (star2Kmh <= star1Kmh) return { ok: false, message: '⭐⭐ 속도는 ⭐ 속도보다 높아야 해요' };
  return { ok: true, message: '' };
}

// 아이가 정한 목표 속도(알람 기준). 최소 속도보다 낮거나 ⭐⭐ 속도보다 높을 수 없다(그 위로는 더 좋아지는 것이 없어 지치기만 한다).
export function targetKmhOf({ targetKmh, minSpeedKmh, star2Kmh }) {
  return Number.isFinite(targetKmh) ? Math.min(Math.max(minSpeedKmh, star2Kmh), Math.max(minSpeedKmh, targetKmh)) : minSpeedKmh;
}
// 한 단계 올리거나(1) 내린(-1) 목표 속도
export const stepTargetKmh = (settings, dir, step = DEFAULTS.mission.targetStepKmh) =>
  targetKmhOf({ ...settings, targetKmh: Math.round((targetKmhOf(settings) + dir * step) * 10) / 10 });

// 그 속도로 그만큼 걷는 데 걸리는 시간(분, 올림)
export const minutesFor = (meters, kmh) => Math.ceil((meters / 1000 / kmh) * 60 - 1e-9);

// 걷는 도중 목표 속도를 바꾼다. 새 기준으로 느림을 처음부터 다시 센다.
export const setWarnKmh = (m, warnKmh) => ({ ...clearSlow(m), warnKmh });

// 느림 경고 상태의 처음 값: 느려진 시각, 다시 제 속도가 된 시각, 멈춘 시각, 마지막 경고 시각, 이번 느림에서 울린 횟수
const NOT_SLOW = Object.freeze({ slowSince: null, okSince: null, stoppedSince: null, lastSlowWarnAt: null, slowWarnCount: 0 });
export const clearSlow = (m) => ({ ...m, ...NOT_SLOW });

// params: { distanceM, minSpeedKmh, warnKmh?(알람 기준, 없으면 최소 속도), slotM?, maxDurationSec? }
export function createMission(params, nowMs, fb = DEFAULTS.feedback, tiers = DEFAULTS.speedTiers) {
  const slotM = params.slotM ?? DEFAULTS.mission.slotM;
  const slotsTotal = slotCount(params.distanceM, slotM);
  return {
    status: 'running',            // running | success | failed
    distanceM: params.distanceM,
    minSpeedKmh: params.minSpeedKmh,
    warnKmh: params.warnKmh ?? params.minSpeedKmh,
    maxDurationSec: params.maxDurationSec ?? DEFAULTS.mission.maxDurationSec,
    startedAt: nowMs,
    endedAt: null,
    effectiveM: 0,                // 최소 속도 이상으로 걸은 유효 거리
    effectiveSec: 0,              // 그 거리를 걸은 시간(충전 시간)
    slowM: 0,                     // 최소 속도보다 천천히 걸은 거리·시간. 목표에는 안 들어가고 평균 속도에만 넣는다(멈춘 시간은 뺀다)
    slowSec: 0,
    slotsTotal,
    slots: [],                    // 끝난 칸: [{ stars, avgKmh }]
    segStartM: 0,                 // 지금 칸이 시작된 유효 거리·충전 시간
    segStartSec: 0,
    segSlowM: 0,                  // 지금 칸에서 천천히 걸은 거리·시간
    segSlowSec: 0,
    avgKmh: null,                 // 끝났을 때의 전체 평균 속도
    lastAvgKmh: null,
    lastFixOkAt: nowMs,           // 유효 측정을 마지막으로 받은 시각(시작 시각으로 초기화)
    ...NOT_SLOW,
    lastTooFastAt: null,
    lastPulseAt: nowMs,
    gpsWeakFired: false,
    fb,
    tiers,
  };
}

export function gaugePct(m) {
  return Math.min(100, (m.effectiveM / m.distanceM) * 100);
}

export function elapsedSec(m, nowMs) {
  return ((m.endedAt ?? nowMs) - m.startedAt) / 1000;
}

// 칸 k(1부터)의 끝 거리. 마지막 칸은 정확히 목표 거리.
export const slotEndM = (m, k) => (m.distanceM * k) / m.slotsTotal;

// 전체 평균 속도(km/h): 천천히 걸은 구간도 넣고 멈춘 시간은 뺀다. 아직 충전이 없으면 null.
// 예전 버전에서 저장한 이어하기 기록에는 천천히 걸은 값이 없어 0으로 본다.
export function avgEffectiveKmh(m) {
  return m.effectiveSec > 0 ? ((m.effectiveM + (m.slowM || 0)) / (m.effectiveSec + (m.slowSec || 0))) * 3.6 : null;
}

// 지금 걷고 있는 칸의 평균 속도(화면 표시용). 걸은 시간이 minSecForStars 미만이면 null.
export function segmentAvgKmh(m) {
  const sec = m.effectiveSec - m.segStartSec + (m.segSlowSec || 0);
  if (sec < DEFAULTS.mission.minSecForStars) return null;
  return ((m.effectiveM - m.segStartM + (m.segSlowM || 0)) / sec) * 3.6;
}

// 평균 속도 → ⭐ 개수 (tiers는 높은 등급부터)
export function starsFor(avgKmh, tiers = DEFAULTS.speedTiers) {
  if (avgKmh == null) return 0;
  const t = tiers.find((x) => avgKmh >= x.minKmh);
  return t ? t.stars : 0;
}

function finish(m, status, nowMs) {
  return { ...m, status, endedAt: nowMs, avgKmh: avgEffectiveKmh(m) };
}

/**
 * 유효 거리가 prevM → m.effectiveM으로 늘었을 때 지나간 칸마다 slot 이벤트를 만든다.
 * 칸 경계의 충전 시간은 prevSec~현재 사이를 거리에 비례해 나눠 구한다. 시간이 없으면(강제 충전) ⭐ 0.
 */
function crossSlots(m, prevM, prevSec) {
  let next = m; const events = [];
  while (next.slots.length < next.slotsTotal) {
    const k = next.slots.length + 1;
    const end = slotEndM(next, k);
    if (next.effectiveM + 1e-9 < end) break;
    const frac = next.effectiveM > prevM ? Math.min(1, Math.max(0, (end - prevM) / (next.effectiveM - prevM))) : 1;
    const secAt = prevSec + frac * (next.effectiveSec - prevSec);
    const segSec = secAt - next.segStartSec;
    const avg = segSec > 0 ? ((end - next.segStartM + (next.segSlowM || 0)) / (segSec + (next.segSlowSec || 0))) * 3.6 : null;
    const stars = starsFor(avg, next.tiers);
    next = { ...next, slots: [...next.slots, { stars, avgKmh: avg }], segStartM: end, segStartSec: secAt, segSlowM: 0, segSlowSec: 0 };
    events.push({ type: 'slot', index: k, total: next.slotsTotal, stars, avgKmh: avg });
  }
  return { mission: next, events };
}

/**
 * speed.addFix의 결과를 반영한다.
 * 반환: { mission, events } — events: [{type, ...}]
 *   slot(index,total,stars) · pulse · recovered · tooFast · success
 */
export function applyFix(m, result, nowMs) {
  if (m.status !== 'running' || !result.accepted) return { mission: m, events: [] };
  const fb = m.fb;
  const events = [];
  let next = { ...m, lastFixOkAt: nowMs, gpsWeakFired: false };

  if (result.tooFast) {
    // 탈것: 거리 인정 없음. 경고는 일정 간격으로만.
    next = clearSlow(next);
    next.lastAvgKmh = result.avgKmh;
    if (next.lastTooFastAt == null || nowMs - next.lastTooFastAt >= fb.tooFastRepeatSec * 1000) {
      next.lastTooFastAt = nowMs;
      events.push({ type: 'tooFast' });
    }
    return { mission: next, events };
  }

  if (result.avgKmh == null) return { mission: next, events }; // 준비 단계(측정 1개)

  next.lastAvgKmh = result.avgKmh;
  const fastEnough = result.avgKmh >= m.minSpeedKmh;                              // 거리가 올라가는 속도
  const onPace = fastEnough && result.avgKmh >= (m.warnKmh ?? m.minSpeedKmh);     // 아이가 정한 목표 속도(알람 기준)

  next.stoppedSince = result.avgKmh < fb.stoppedKmh ? (m.stoppedSince ?? nowMs) : null;

  if (fastEnough) {
    next.effectiveM = m.effectiveM + result.creditedM; // 게이지는 줄지 않음
    next.effectiveSec = m.effectiveSec + (result.dtSec || 0);
  } else if (result.avgKmh >= fb.stoppedKmh) {   // 천천히 걷는 중. 신호등 앞처럼 멈춘 시간은 넣지 않는다(재촉 금지)
    const sec = result.dtSec || 0;
    next.slowM = (m.slowM || 0) + result.creditedM; next.slowSec = (m.slowSec || 0) + sec;
    next.segSlowM = (m.segSlowM || 0) + result.creditedM; next.segSlowSec = (m.segSlowSec || 0) + sec;
  }

  if (onPace) {
    if (next.slowSince != null) {
      // 잠깐 빨라진 것으로는 풀지 않는다: 제 속도가 slowRecoverSec 동안 이어져야 회복
      if (next.okSince == null) next.okSince = nowMs;
      if (nowMs - next.okSince >= fb.slowRecoverSec * 1000) {
        if (next.slowWarnCount > 0) { next.lastPulseAt = nowMs; events.push({ type: 'recovered' }); }
        next = clearSlow(next);
      }
    }
    if (next.slowSince == null && nowMs - next.lastPulseAt >= fb.pulseEverySec * 1000) { // 느림이 풀리기 전에는 칭찬하지 않는다
      next.lastPulseAt = nowMs;
      events.push({ type: 'pulse' });
    }
  } else {
    next.okSince = null;
    if (next.slowSince == null) next.slowSince = nowMs;
  }

  const crossed = crossSlots(next, m.effectiveM, m.effectiveSec);
  next = crossed.mission; events.push(...crossed.events);

  if (next.slots.length >= next.slotsTotal) {
    next = finish(next, 'success', nowMs);
    events.push({ type: 'success' });
  }
  return { mission: next, events };
}

/**
 * 시간 경과 처리 (1초마다 호출). 느림 경고·신호 약함·안전 상한 종료.
 */
export function tick(m, nowMs) {
  if (m.status !== 'running') return { mission: m, events: [] };
  const fb = m.fb;
  const events = [];
  let next = m;

  if (elapsedSec(m, nowMs) >= m.maxDurationSec) {
    return { mission: finish(m, 'failed', nowMs), events: [{ type: 'timeout' }] };
  }
  if (!m.gpsWeakFired && nowMs - m.lastFixOkAt >= fb.gpsWeakSec * 1000) {
    next = { ...clearSlow(next), gpsWeakFired: true };
    events.push({ type: 'gpsWeak' });
  }
  // 느림: 유효 측정이 계속 들어오는데 목표 속도(warnKmh) 미만인 상태가 오래 지속 (출발 직후에는 유예)
  // 완전히 멈춘 동안은 한 번만 울린다(신호등 앞에서 재촉 금지). 측정이 끊겼으면 느린지 알 수 없으니 울리지 않는다.
  const stopped = next.stoppedSince != null && nowMs - next.stoppedSince >= fb.stopConfirmSec * 1000;
  if (next.slowSince != null && next.okSince == null && !(stopped && next.slowWarnCount > 0) &&
      nowMs - next.lastFixOkAt <= fb.slowWarnSec * 1000 && nowMs - m.startedAt >= fb.slowGraceSec * 1000 &&
      nowMs - next.slowSince >= fb.slowWarnSec * 1000 &&
      (next.lastSlowWarnAt == null || nowMs - next.lastSlowWarnAt >= (next.slowWarnCount === 1 ? fb.slowFirstGapSec : fb.slowRepeatSec) * 1000 - fb.timerSlackMs)) {
    events.push({ type: 'slow', speak: next.slowWarnCount % fb.slowSpeakEvery === 0, repeat: next.slowWarnCount > 0 });
    next = { ...next, lastSlowWarnAt: nowMs, slowWarnCount: next.slowWarnCount + 1 };
  }
  return { mission: next, events };
}

// 강제 충전(부모 테스트 도구): 게이지를 pct%로 올린다. 시간 정보가 없어 칸의 ⭐는 0.
export function forceCharge(m, pct, nowMs) {
  if (m.status !== 'running') return { mission: m, events: [] };
  const target = Math.max(m.effectiveM, (m.distanceM * pct) / 100);
  let next = { ...m, effectiveM: target };
  const crossed = crossSlots(next, m.effectiveM, m.effectiveSec);
  next = crossed.mission; const events = [...crossed.events];
  if (next.slots.length >= next.slotsTotal) { next = finish(next, 'success', nowMs); events.push({ type: 'success' }); }
  return { mission: next, events };
}

// 사용자가 포기(중단)
export function abort(m, nowMs) {
  return m.status === 'running' ? finish(m, 'failed', nowMs) : m;
}

/* ---------- 이어하기: 진행 상황 저장·복원 (쉬었다가, 또는 앱이 닫혔다 열려도 그날 안에는 남은 거리를 잇는다) ---------- */

// 저장용 스냅샷. 설정에서 오는 fb·tiers는 복원할 때 현재 값으로 다시 붙인다.
export function snapshotMission(m, nowMs) {
  const { fb, tiers, ...rest } = m;
  return { v: 1, savedAt: nowMs, mission: rest };
}

// 쉬기: 그만하기·안전 상한으로 멈춘 미션을 이어 걸을 수 있는 저장본으로 만든다. 걸은 거리가 없으면 null.
export function pauseSnapshot(m, nowMs) {
  return m.effectiveM > 0 && m.status !== 'success' ? snapshotMission({ ...m, status: 'running', endedAt: null }, nowMs) : null;
}

// 이어할 수 있는 저장본인가: 진행 중이던 미션이고, 같은 날이거나 maxAgeSec 안에 저장한 것
export function isResumable(snap, nowMs, maxAgeSec = DEFAULTS.mission.resumeMaxAgeSec) {
  return !!snap && snap.v === 1 && !!snap.mission && snap.mission.status === 'running'
    && Number.isFinite(snap.savedAt) && nowMs >= snap.savedAt 
    && (dateKey(snap.savedAt) === dateKey(nowMs) || nowMs - snap.savedAt <= maxAgeSec * 1000);
}

// 복원: 닫혀 있던 시간은 걸은 시간에 넣지 않는다(안전 상한 계산용 시작 시각을 그만큼 밀어 줌).
// 신호·경고 타이머와 안전 상한은 지금부터 다시 센다.
export function restoreMission(snap, nowMs, fb = DEFAULTS.feedback, tiers = DEFAULTS.speedTiers) {
  const m = snap.mission;
  const elapsedMs = snap.savedAt - m.startedAt;
  return {
    ...m, fb, tiers,
    status: 'running', endedAt: null,
    startedAt: nowMs - elapsedMs,
    maxDurationSec: elapsedMs / 1000 + DEFAULTS.mission.maxDurationSec,
    lastFixOkAt: nowMs, lastPulseAt: nowMs,
    ...NOT_SLOW, lastTooFastAt: null, gpsWeakFired: false,
  };
}
