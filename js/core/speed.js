// GPS 보정·속도 판정 (순수 함수). 시간은 측정값의 t(ms)만 사용한다.
// fix = { t: 밀리초, lat, lon, accuracy: m, speed: m/s 또는 null }

import { DEFAULTS } from './defaults.js';

const RAD = Math.PI / 180;

// 두 좌표 사이 거리(m) — 하버사인
export function haversineM(a, b) {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function createTracker() {
  return { fixes: [], lastAcceptedT: null };
}

/**
 * 새 측정값 하나를 처리한다. 입력 tracker는 바꾸지 않고 새 tracker를 돌려준다.
 * result:
 *  accepted  이 측정값을 사용했는가
 *  reason    거절 이유('accuracy' | 'invalid' | 'time') 또는 'warmup'(창에 값이 1개뿐)
 *  avgKmh    창 평균 속도(없으면 null)
 *  tooFast   탈것 의심(상한 초과)
 *  dtSec     이 측정이 대표하는 시간(초, 간격 상한 적용). 평균 속도 계산에 쓴다.
 *  creditedM 이 측정으로 인정할 이동거리(m). 탈것·정지·거절이면 0.
 *            ※ 최소 속도 미만 여부는 mission.js가 판단한다.
 */
export function addFix(tracker, fix, cfg = DEFAULTS.gps) {
  const reject = (reason) => ({ tracker, result: { accepted: false, reason, avgKmh: null, tooFast: false, creditedM: 0, dtSec: 0 } });

  if (!fix || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lon) || !Number.isFinite(fix.t)) return reject('invalid');
  if (!(fix.accuracy <= cfg.maxAccuracyM)) return reject('accuracy'); // NaN·undefined도 여기서 걸러짐
  if (tracker.lastAcceptedT != null && fix.t <= tracker.lastAcceptedT) return reject('time');

  const windowMs = cfg.windowSec * 1000;
  const fixes = [...tracker.fixes, fix].filter((f) => f.t >= fix.t - windowMs);
  const next = { fixes, lastAcceptedT: fix.t };

  if (fixes.length < 2) {
    return { tracker: next, result: { accepted: true, reason: 'warmup', avgKmh: null, tooFast: false, creditedM: 0, dtSec: 0 } };
  }

  // 평균 속도(m/s): 창 안 측정의 일정 비율 이상에 기기 speed가 있으면 그 값들만 평균,
  // 아니면 순이동거리÷시간. (값 하나가 빠졌다고 좌표 계산으로 바꾸면 속도가 튄다 — 실측 확인)
  const speeds = fixes.filter((f) => Number.isFinite(f.speed) && f.speed >= 0).map((f) => f.speed);
  let mps;
  if (speeds.length && speeds.length >= fixes.length * cfg.deviceSpeedMinRatio) {
    mps = speeds.reduce((sum, v) => sum + v, 0) / speeds.length;
  } else {
    const first = fixes[0];
    const spanSec = (fix.t - first.t) / 1000;
    const disp = haversineM(first, fix);
    // 정지 중 GPS 드리프트: 순이동거리가 accuracy보다 작으면 이동 0
    mps = disp < fix.accuracy * cfg.driftFactor || spanSec <= 0 ? 0 : disp / spanSec;
  }
  const avgKmh = mps * 3.6;
  const tooFast = avgKmh > cfg.maxSpeedKmh;

  const prevT = tracker.lastAcceptedT;
  const dtSec = prevT == null ? 0 : Math.min((fix.t - prevT) / 1000, cfg.maxCreditGapSec);
  const creditedM = tooFast ? 0 : mps * dtSec;

  return { tracker: next, result: { accepted: true, reason: null, avgKmh, tooFast, creditedM, dtSec } };
}

// 마지막 유효 측정 이후 몇 초가 지났는가 (신호 약함 판정용). 한 번도 없으면 null.
export function secondsSinceFix(tracker, nowMs) {
  return tracker.lastAcceptedT == null ? null : (nowMs - tracker.lastAcceptedT) / 1000;
}
