// 카메라 돋보기: 친구가 숨은 방향과 돋보기 사이의 각도 계산, 찾기 진행 (순수 함수).
// 각도는 도(°). yaw는 오른쪽이 +, pitch는 위쪽이 +. 처음 켰을 때 보던 방향이 (0, 0)이다.
import { DEFAULTS } from './defaults.js';

const RAD = Math.PI / 180;
export const wrap180 = (deg) => ((deg + 180) % 360 + 360) % 360 - 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 폰 기울기(alpha, beta, gamma) → 뒤쪽 카메라가 보는 방향. 폰을 세워 들어도 값이 튀지 않게 방향 벡터로 구한다.
export function cameraAim({ alpha, beta, gamma }) {
  const a = alpha * RAD; const b = beta * RAD; const g = gamma * RAD;
  const x = -(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g));
  const y = -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g));
  const z = -(Math.cos(b) * Math.cos(g));
  return { yaw: Math.atan2(x, y) / RAD, pitch: Math.asin(clamp(z, -1, 1)) / RAD };
}
export const relativeAim = (aim, start) => ({ yaw: wrap180(aim.yaw - start.yaw), pitch: aim.pitch - start.pitch });

// 숨을 곳. mode: 'motion'(폰을 돌려 찾기) | 'drag'(손가락으로 끌기 — 화면 안에 숨긴다)
export function hideSpot(rng, mode, cfg = DEFAULTS.finder) {
  const r = cfg.hide[mode];
  const side = rng() < 0.5 ? -1 : 1;
  return { yaw: side * (r.yawMin + rng() * (r.yawMax - r.yawMin)), pitch: (rng() * 2 - 1) * r.pitch };
}

export const createFinder = (target) => ({ target, phase: 'search', elapsedMs: 0, inLensMs: 0, zone: 'far', arrow: null, canSkip: false });

/**
 * 한 걸음 진행. 걷는 중(moving)이면 찾을 수 없다.
 * phase: 'search' → 'found'(한 번 찾으면 그대로). zone: far | near | lens. arrow: 친구가 있는 쪽 각도(오른쪽 0°, 시계 방향) 또는 null
 */
export function stepFinder(s, { aim, dtMs, moving = false }, cfg = DEFAULTS.finder) {
  if (s.phase === 'found') return s;
  const elapsedMs = s.elapsedMs + dtMs;
  let { target } = s;
  let dx = wrap180(target.yaw - aim.yaw); let dy = target.pitch - aim.pitch;
  let dist = Math.hypot(dx, dy);
  // 오래 못 찾으면 친구가 돋보기 쪽으로 걸어온다
  if (!moving && elapsedMs >= cfg.helpSec * 1000 && dist > 0) {
    const k = Math.min(1, (cfg.helpDegPerSec * dtMs) / 1000 / dist);
    target = { yaw: target.yaw - dx * k, pitch: target.pitch - dy * k };
    dx *= 1 - k; dy *= 1 - k; dist *= 1 - k;
  }
  const zone = dist <= cfg.lensDeg ? 'lens' : dist <= cfg.nearDeg ? 'near' : 'far';
  const inLensMs = zone === 'lens' && !moving ? s.inLensMs + dtMs : 0;   // 휙 지나가면 찾은 것이 아니다
  return {
    target, elapsedMs, inLensMs, zone,
    phase: inLensMs >= cfg.holdMs ? 'found' : 'search',
    arrow: !moving && zone !== 'lens' && (zone === 'near' || elapsedMs >= cfg.arrowSec * 1000) ? Math.atan2(-dy, dx) / RAD : null,
    canSkip: elapsedMs >= cfg.skipSec * 1000,
  };
}
