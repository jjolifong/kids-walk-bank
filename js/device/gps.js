// watchPosition 래퍼 + 시뮬레이터. 두 모드 모두 같은 fix 형식을 내보낸다.
// fix = { t, lat, lon, accuracy, speed }
import { DEFAULTS } from '../core/defaults.js';

const M_PER_DEG_LAT = 111194.9;

export function createGps({ onFix, onError, now = () => Date.now() }) {
  let watchId = null;
  let simTimer = null;
  let simSpeedId = 'stop';
  let simLat = 37.5665, simLon = 126.978; // 임의 시작점(서울시청 부근 — 실제 위치 정보 아님)

  function startReal() {
    if (!('geolocation' in navigator)) { onError({ code: 0, message: '이 기기는 GPS를 지원하지 않아요' }); return; }
    watchId = navigator.geolocation.watchPosition(
      (pos) => onFix({ t: pos.timestamp, lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy, speed: pos.coords.speed }),
      (err) => onError({ code: err.code, message: err.message }),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  }

  function startSim() {
    simLat = 37.5665; simLon = 126.978;
    let last = now();
    simTimer = setInterval(() => {
      const t = now();
      const dt = (t - last) / 1000; last = t;
      const sp = DEFAULTS.simSpeeds.find((s) => s.id === simSpeedId) || DEFAULTS.simSpeeds[0];
      simLat += ((sp.kmh / 3.6) * dt) / M_PER_DEG_LAT;
      const jitter = () => (Math.random() - 0.5) * 2 * (0.4 / M_PER_DEG_LAT); // 정지해도 ±0.4m 흔들림(실제 GPS는 1초 사이에 크게 튀지 않는다)
      onFix({
        t,
        lat: simLat + jitter(), lon: simLon + jitter(),
        accuracy: sp.weak ? 60 : 3,   // 신호 약함: 25m 초과 → 걸러짐
        speed: null,                   // 기기 speed 없는 상황을 흉내(순이동거리 계산 경로 시험)
      });
    }, 1000);
  }

  return {
    start(mode) { this.stop(); if (mode === 'sim') startSim(); else startReal(); },
    stop() {
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      if (simTimer) clearInterval(simTimer);
      simTimer = null;
    },
    setSimSpeed(id) { simSpeedId = id; },
    getSimSpeed: () => simSpeedId,
  };
}
