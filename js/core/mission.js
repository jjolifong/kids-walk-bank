// 에너지 게이지·성공/실패 판정 (순수 함수). 시간(nowMs)은 인자로 주입한다.
import { DEFAULTS } from './defaults.js';

export function createMission(preset, nowMs, fb = DEFAULTS.feedback) {
  return {
    status: 'running',            // running | success | failed
    distanceM: preset.distanceM,
    timeLimitSec: preset.timeLimitSec,
    minSpeedKmh: preset.minSpeedKmh,
    startedAt: nowMs,
    endedAt: null,
    effectiveM: 0,                // 최소 속도 이상으로 걸은 유효 거리
    lastAvgKmh: null,
    lastFixOkAt: nowMs,           // 유효 측정을 마지막으로 받은 시각(시작 시각으로 초기화)
    slowSince: null,
    lastSlowWarnAt: null,
    lastTooFastAt: null,
    lastPulseAt: nowMs,
    milestonesDone: [],
    oneMinuteFired: false,
    gpsWeakFired: false,
    fb,
  };
}

export function gaugePct(m) {
  return Math.min(100, (m.effectiveM / m.distanceM) * 100);
}

export function remainingSec(m, nowMs) {
  const end = m.endedAt ?? nowMs;
  return Math.max(0, m.timeLimitSec - (end - m.startedAt) / 1000);
}

function finish(m, status, nowMs) {
  return { ...m, status, endedAt: nowMs };
}

/**
 * speed.addFix의 결과를 반영한다.
 * 반환: { mission, events } — events: [{type, ...}]
 *   milestone(pct) · pulse · slow · tooFast · success
 */
export function applyFix(m, result, nowMs) {
  if (m.status !== 'running' || !result.accepted) return { mission: m, events: [] };
  const fb = m.fb;
  const events = [];
  let next = { ...m, lastFixOkAt: nowMs, gpsWeakFired: false };

  if (result.tooFast) {
    // 탈것: 거리 인정 없음. 경고는 일정 간격으로만.
    next.lastAvgKmh = result.avgKmh;
    next.slowSince = null;
    if (next.lastTooFastAt == null || nowMs - next.lastTooFastAt >= fb.tooFastRepeatSec * 1000) {
      next.lastTooFastAt = nowMs;
      events.push({ type: 'tooFast' });
    }
    return { mission: next, events };
  }

  if (result.avgKmh == null) return { mission: next, events }; // 준비 단계(측정 1개)

  next.lastAvgKmh = result.avgKmh;
  const fastEnough = result.avgKmh >= m.minSpeedKmh;

  if (fastEnough) {
    next.effectiveM = m.effectiveM + result.creditedM; // 게이지는 줄지 않음
    next.slowSince = null;
    if (nowMs - m.lastPulseAt >= fb.pulseEverySec * 1000) {
      next.lastPulseAt = nowMs;
      events.push({ type: 'pulse' });
    }
  } else if (next.slowSince == null) {
    next.slowSince = nowMs;
  }

  const pct = gaugePct(next);
  for (const ms of fb.gaugeMilestones) {
    if (pct >= ms && pct < 100 && !next.milestonesDone.includes(ms)) {
      next.milestonesDone = [...next.milestonesDone, ms];
      events.push({ type: 'milestone', pct: ms });
    }
  }

  if (pct >= 100) {
    next = finish(next, 'success', nowMs);
    events.push({ type: 'success' });
  }
  return { mission: next, events };
}

/**
 * 시간 경과 처리 (1초마다 호출). 느림 경고·신호 약함·남은 1분·시간 초과.
 */
export function tick(m, nowMs) {
  if (m.status !== 'running') return { mission: m, events: [] };
  const fb = m.fb;
  const events = [];
  let next = m;

  const remaining = m.timeLimitSec - (nowMs - m.startedAt) / 1000;
  if (remaining <= 0) {
    return { mission: finish(m, 'failed', nowMs), events: [{ type: 'fail' }] };
  }
  if (!m.oneMinuteFired && remaining <= fb.oneMinuteLeftSec && m.timeLimitSec > fb.oneMinuteLeftSec) {
    next = { ...next, oneMinuteFired: true };
    events.push({ type: 'oneMinute' });
  }
  if (!m.gpsWeakFired && nowMs - m.lastFixOkAt >= fb.gpsWeakSec * 1000) {
    next = { ...next, gpsWeakFired: true, slowSince: null };
    events.push({ type: 'gpsWeak' });
  }
  // 느림: 유효 측정이 계속 들어오는데 최소 속도 미만인 상태가 오래 지속
  if (next.slowSince != null && nowMs - m.startedAt >= fb.slowGraceSec * 1000 &&
      nowMs - next.slowSince >= fb.slowWarnSec * 1000 &&
      (next.lastSlowWarnAt == null || nowMs - next.lastSlowWarnAt >= fb.slowRepeatSec * 1000)) {
    next = { ...next, lastSlowWarnAt: nowMs };
    events.push({ type: 'slow' });
  }
  return { mission: next, events };
}

// 강제 충전(부모 테스트 도구): 게이지를 pct%로 올린다.
export function forceCharge(m, pct, nowMs) {
  if (m.status !== 'running') return { mission: m, events: [] };
  const next = { ...m, effectiveM: Math.max(m.effectiveM, (m.distanceM * pct) / 100) };
  if (gaugePct(next) >= 100) return { mission: finish(next, 'success', nowMs), events: [{ type: 'success' }] };
  return { mission: next, events: [] };
}

// 사용자가 포기(중단)
export function abort(m, nowMs) {
  return m.status === 'running' ? finish(m, 'failed', nowMs) : m;
}
