import test from 'node:test';
import assert from 'node:assert/strict';
import { haversineM, createTracker, addFix } from '../js/core/speed.js';
import { DEFAULTS } from '../js/core/defaults.js';

const M_PER_DEG_LAT = 111194.9;
// 북쪽으로 kmh로 걷는 가상 측정값 (1초 간격)
function walkFix(i, kmh, extra = {}) {
  return { t: 1_000_000 + i * 1000, lat: 37 + (kmh / 3.6 * i) / M_PER_DEG_LAT, lon: 127, accuracy: 4, speed: null, ...extra };
}
function run(fixes, cfg) {
  let tr = createTracker(); const out = [];
  for (const f of fixes) { const r = addFix(tr, f, cfg); tr = r.tracker; out.push(r.result); }
  return out;
}

test('하버사인: 위도 0.001도 ≈ 111m', () => {
  const d = haversineM({ lat: 37, lon: 127 }, { lat: 37.001, lon: 127 });
  assert.ok(Math.abs(d - 111.2) < 0.5);
});

test('정확도 25m 초과 측정은 버린다', () => {
  const r = addFix(createTracker(), walkFix(0, 4, { accuracy: 26 }));
  assert.equal(r.result.accepted, false);
  assert.equal(r.result.reason, 'accuracy');
});

test('정확도 정확히 25m는 받아들인다', () => {
  assert.equal(addFix(createTracker(), walkFix(0, 4, { accuracy: 25 })).result.accepted, true);
});

test('첫 측정은 속도 없음(warmup)', () => {
  const r = addFix(createTracker(), walkFix(0, 4)).result;
  assert.equal(r.avgKmh, null); assert.equal(r.creditedM, 0);
});

test('4.5 km/h 걷기 → 평균 속도가 4.5 근처', () => {
  const out = run(Array.from({ length: 12 }, (_, i) => walkFix(i, 4.5)));
  const last = out[out.length - 1];
  assert.ok(Math.abs(last.avgKmh - 4.5) < 0.1, `got ${last.avgKmh}`);
  assert.ok(Math.abs(last.creditedM - 1.25) < 0.05);
  assert.equal(last.tooFast, false);
});

test('18 km/h(자전거)는 탈것으로 판정하고 거리 인정 0', () => {
  const out = run(Array.from({ length: 10 }, (_, i) => walkFix(i, 18)));
  const last = out[out.length - 1];
  assert.equal(last.tooFast, true);
  assert.equal(last.creditedM, 0);
});

test('15 km/h 이하는 탈것이 아니다 (달리기 8 km/h)', () => {
  const last = run(Array.from({ length: 10 }, (_, i) => walkFix(i, 8))).pop();
  assert.equal(last.tooFast, false);
});

test('정지 중 GPS 드리프트(±2m, accuracy 4)는 속도 0', () => {
  const jitter = [0, 1.5, -1, 2, -2, 1, 0.5, -1.5, 1, 0];
  const fixes = jitter.map((j, i) => ({ t: 1_000_000 + i * 1000, lat: 37 + j / M_PER_DEG_LAT, lon: 127, accuracy: 4, speed: null }));
  const last = run(fixes).pop();
  assert.equal(last.avgKmh, 0); assert.equal(last.creditedM, 0);
});

test('기기 speed가 있으면 우선 사용한다', () => {
  // 위치는 정지인데 기기 speed가 1.25 m/s(4.5km/h)
  const fixes = Array.from({ length: 8 }, (_, i) => ({ t: 1_000_000 + i * 1000, lat: 37, lon: 127, accuracy: 4, speed: 1.25 }));
  const last = run(fixes).pop();
  assert.ok(Math.abs(last.avgKmh - 4.5) < 1e-9);
});

test('이동창(5초) 밖의 오래된 값은 평균에서 빠진다', () => {
  // 앞 5초는 빠르게(10 km/h), 이후 10초는 멈춤
  const fixes = [];
  for (let i = 0; i < 6; i++) fixes.push(walkFix(i, 10));
  const stopLat = fixes[5].lat;
  for (let i = 6; i < 16; i++) fixes.push({ t: 1_000_000 + i * 1000, lat: stopLat, lon: 127, accuracy: 4, speed: null });
  assert.equal(run(fixes).pop().avgKmh, 0);
});

test('신호가 끊긴 뒤 첫 측정이 거리를 몰아서 인정하지 않는다 (간격 상한 10초)', () => {
  let tr = createTracker();
  tr = addFix(tr, walkFix(0, 4.5)).tracker;
  tr = addFix(tr, walkFix(1, 4.5)).tracker;
  const r = addFix(tr, walkFix(61, 4.5, { speed: 1.25 })).result; // 60초 공백 뒤
  assert.ok(r.creditedM <= 1.25 * DEG10() + 1e-9);
});
function DEG10() { return DEFAULTS.gps.maxCreditGapSec; }

test('시간이 거꾸로 가거나 같은 측정은 버린다', () => {
  let tr = addFix(createTracker(), walkFix(5, 4)).tracker;
  assert.equal(addFix(tr, walkFix(5, 4)).result.reason, 'time');
  assert.equal(addFix(tr, walkFix(3, 4)).result.reason, 'time');
});

test('좌표가 NaN이면 invalid', () => {
  assert.equal(addFix(createTracker(), { t: 1, lat: NaN, lon: 1, accuracy: 3 }).result.reason, 'invalid');
});

test('입력 tracker를 변경하지 않는다', () => {
  const tr = createTracker(); const frozen = Object.freeze({ ...tr, fixes: Object.freeze([]) });
  assert.doesNotThrow(() => addFix(frozen, walkFix(0, 4)));
});

test('창 안에 기기 speed가 하나 빠져도 나머지 값으로 평균한다 (좌표 튐 무시)', () => {
  const fixes = Array.from({ length: 6 }, (_, i) => ({ t: 1_000_000 + i * 1000, lat: 37, lon: 127, accuracy: 4, speed: 1.25 }));
  fixes[5] = { ...fixes[5], speed: null, lat: 37 + 30 / M_PER_DEG_LAT }; // 30m 튐 + speed 없음
  const last = run(fixes).pop();
  assert.ok(Math.abs(last.avgKmh - 4.5) < 1e-9, `got ${last.avgKmh}`);
});

test('기기 speed가 절반 미만이면 좌표 계산을 쓴다', () => {
  const fixes = Array.from({ length: 8 }, (_, i) => walkFix(i, 4.5, i === 7 ? { speed: 0 } : {}));
  assert.ok(Math.abs(run(fixes).pop().avgKmh - 4.5) < 0.1);
});
