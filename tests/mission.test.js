import test from 'node:test';
import assert from 'node:assert/strict';
import { createMission, applyFix, tick, gaugePct, elapsedSec, forceCharge, abort, avgEffectiveKmh, starsFor, segmentAvgKmh, slotEndM } from '../js/core/mission.js';
import { DEFAULTS } from '../js/core/defaults.js';

const P = { distanceM: 400, minSpeedKmh: 4.0 };       // 400m → 1칸
const P2K = { distanceM: 2000, minSpeedKmh: 4.0 };   // 2km → 500m씩 4칸
// dtSec 기본 1초
const ok = (avgKmh, creditedM, dtSec = 1) => ({ accepted: true, reason: null, avgKmh, tooFast: false, creditedM, dtSec });
const T0 = 0;

test('게이지 = 유효 거리 ÷ 목표 거리', () => {
  let m = createMission(P, T0);
  m = applyFix(m, ok(5, 100), 1000).mission;
  assert.equal(gaugePct(m), 25);
});

test('최소 속도 미만 구간은 충전 0, 게이지는 줄지 않는다', () => {
  let m = createMission(P, T0);
  m = applyFix(m, ok(5, 100), 1000).mission;
  m = applyFix(m, ok(3.9, 50), 2000).mission;
  assert.equal(m.effectiveM, 100);
});

test('최소 속도 정확히 4.0은 충전된다', () => {
  assert.equal(applyFix(createMission(P, T0), ok(4.0, 10), 1000).mission.effectiveM, 10);
});

test('최소 속도는 미션마다 다르게 정할 수 있다 (부모 설정)', () => {
  const m = createMission({ distanceM: 400, minSpeedKmh: 5.0 }, T0);
  assert.equal(applyFix(m, ok(4.5, 10), 1000).mission.effectiveM, 0);
  assert.equal(applyFix(m, ok(5.0, 10), 1000).mission.effectiveM, 10);
});

test('2km는 500m마다 한 칸: slot 이벤트가 1~4번 각각 한 번씩', () => {
  let m = createMission(P2K, T0); const seen = [];
  for (let i = 1; i <= 8; i++) {
    const r = applyFix(m, ok(5, 250), i * 1000); m = r.mission;
    r.events.filter((e) => e.type === 'slot').forEach((e) => seen.push([e.index, e.total]));
  }
  assert.deepEqual(seen, [[1, 4], [2, 4], [3, 4], [4, 4]]);
  assert.equal(m.status, 'success'); assert.equal(m.slots.length, 4);
});

test('칸 경계: 목표 거리를 칸 수로 나눈다 (2000→500씩, 1200→600씩, 400→1칸)', () => {
  assert.equal(createMission(P2K, T0).slotsTotal, 4);
  const m12 = createMission({ distanceM: 1200, minSpeedKmh: 4 }, T0);
  assert.equal(m12.slotsTotal, 2); assert.equal(slotEndM(m12, 1), 600); assert.equal(slotEndM(m12, 2), 1200);
  assert.equal(createMission(P, T0).slotsTotal, 1);
});

test('한 번에 여러 칸을 넘기면 모두 발생 (강제 충전 75% → 3칸, ⭐ 0)', () => {
  const r = forceCharge(createMission(P2K, T0), 75, 1000);
  assert.deepEqual(r.events.filter((e) => e.type === 'slot').map((e) => [e.index, e.stars]), [[1, 0], [2, 0], [3, 0]]);
  assert.equal(r.mission.status, 'running');
});

test('100% 달성 → success, 게이지 100 고정', () => {
  const r = applyFix(createMission(P, T0), ok(5, 500), 5000);
  assert.equal(r.mission.status, 'success');
  assert.equal(gaugePct(r.mission), 100);
  assert.ok(r.events.some((e) => e.type === 'success'));
  assert.equal(r.events.filter((e) => e.type === 'slot').length, 1);
  assert.equal(r.mission.endedAt, 5000);
});

test('끝난 미션은 더 이상 변하지 않는다', () => {
  const done = applyFix(createMission(P, T0), ok(5, 500), 5000).mission;
  const r = applyFix(done, ok(5, 500), 6000);
  assert.equal(r.mission, done); assert.deepEqual(r.events, []);
});

test('제한 시간은 없다: 한 시간 가까이 걸어도 진행 중', () => {
  assert.equal(tick({ ...createMission(P, T0), lastFixOkAt: 3_599_000 }, 3_599_000).mission.status, 'running');
});

test('안전 상한(기본 60분)을 넘기면 보상 없이 종료 + timeout 이벤트', () => {
  const r = tick(createMission(P, T0), 3_600_000);
  assert.equal(r.mission.status, 'failed');
  assert.deepEqual(r.events, [{ type: 'timeout' }]);
  assert.deepEqual(r.mission.slots, []);
});

test('안전 상한은 미션마다 정할 수 있다', () => {
  assert.equal(tick(createMission({ ...P, maxDurationSec: 60 }, T0), 60_000).mission.status, 'failed');
});

test('탈것: 거리 인정 없이 tooFast 이벤트, 10초 안에는 반복하지 않음', () => {
  let m = createMission(P, T0);
  const bike = { accepted: true, reason: null, avgKmh: 18, tooFast: true, creditedM: 0, dtSec: 0 };
  const r1 = applyFix(m, bike, 1000); assert.deepEqual(r1.events, [{ type: 'tooFast' }]);
  const r2 = applyFix(r1.mission, bike, 5000); assert.deepEqual(r2.events, []);
  const r3 = applyFix(r2.mission, bike, 11_001); assert.deepEqual(r3.events, [{ type: 'tooFast' }]);
  assert.equal(r3.mission.effectiveM, 0);
});

test('느림 10초 지속 → slow 이벤트, 이후 30초 안에는 반복 안 함', () => {
  let m = createMission(P, T0);
  m = applyFix(m, ok(2, 0), 40_000).mission;          // 느려짐 시작
  assert.deepEqual(tick({ ...m, lastFixOkAt: 45_000 }, 45_000).events, []);
  const r = tick({ ...m, lastFixOkAt: 50_000 }, 50_000);
  assert.deepEqual(r.events.map((e) => e.type), ['slow']);
  const again = tick({ ...r.mission, lastFixOkAt: 60_000 }, 60_000);
  assert.deepEqual(again.events, []);
});

test('출발 직후 20초 동안은 느림 경고를 하지 않는다', () => {
  const m = applyFix(createMission(P, T0), ok(0, 0), 1000).mission;
  assert.deepEqual(tick({ ...m, lastFixOkAt: 19_999 }, 19_999).events, []);
  assert.deepEqual(tick({ ...m, lastFixOkAt: 20_000 }, 20_000).events.map((e) => e.type), ['slow']);
});

test('다시 빨라지면 느림 타이머가 초기화된다', () => {
  let m = applyFix(createMission(P, T0), ok(2, 0), 1000).mission;
  m = applyFix(m, ok(5, 1), 6000).mission;
  assert.equal(m.slowSince, null);
});

test('목표 속도 유지 중 30초마다 pulse', () => {
  let m = createMission(P, T0); const pulses = [];
  for (let s = 1; s <= 65; s++) {
    const r = applyFix(m, ok(4.2, 1), s * 1000); m = r.mission;
    if (r.events.some((e) => e.type === 'pulse')) pulses.push(s);
  }
  assert.deepEqual(pulses, [30, 60]);
});

test('유효 측정이 20초 없으면 gpsWeak 한 번, 신호가 돌아오면 다시 가능', () => {
  const r1 = tick(createMission(P, T0), 20_000); assert.deepEqual(r1.events, [{ type: 'gpsWeak' }]);
  assert.deepEqual(tick(r1.mission, 25_000).events, []);
  assert.equal(applyFix(r1.mission, ok(5, 1), 26_000).mission.gpsWeakFired, false);
});

test('거절된 측정(accepted:false)은 신호 시각을 갱신하지 않는다', () => {
  const r = applyFix(createMission(P, T0), { accepted: false, reason: 'accuracy', avgKmh: null, tooFast: false, creditedM: 0, dtSec: 0 }, 10_000);
  assert.equal(r.mission.lastFixOkAt, 0);
});

test('elapsedSec: 진행 중에는 지금까지, 끝나면 끝난 시각 기준', () => {
  const m = createMission(P, T0);
  assert.equal(elapsedSec(m, 100_000), 100);
  assert.equal(elapsedSec({ ...m, endedAt: 30_000 }, 100_000), 30);
});

test('forceCharge · abort', () => {
  let m = forceCharge(createMission(P, T0), 50, 1).mission; assert.equal(gaugePct(m), 50);
  const s = forceCharge(m, 100, 2).mission; assert.equal(s.status, 'success'); assert.deepEqual(s.slots.map((x) => x.stars), [0]);
  assert.equal(abort(m, 3).status, 'failed');
});

/* ---------- 속도 ⭐ 등급 ---------- */
test('평균 속도 → 별: 5.0 이상 ⭐, 6.0 이상 ⭐⭐', () => {
  assert.equal(starsFor(null), 0);
  assert.equal(starsFor(4.99), 0);
  assert.equal(starsFor(5.0), 1);
  assert.equal(starsFor(5.99), 1);
  assert.equal(starsFor(6.0), 2);
  assert.equal(starsFor(12), 2);
});

test('평균 속도는 충전된 구간만으로 계산 (느린 구간은 평균에 안 들어감)', () => {
  let m = createMission(P, T0);
  m = applyFix(m, ok(5.4, 1.5, 1), 1000).mission;   // 1.5m / 1s = 5.4km/h
  m = applyFix(m, ok(2.0, 0.5, 1), 2000).mission;   // 느림 → 제외
  assert.ok(Math.abs(avgEffectiveKmh(m) - 5.4) < 1e-9);
});

// 속도 kmh로 걷는 미션을 끝까지 돌린다 (1초 간격)
function walk(params, kmhOf) {
  let m = createMission(params, T0); let t = 0;
  while (m.status === 'running' && t < 20000) { t += 1; m = applyFix(m, ok(kmhOf(m), kmhOf(m) / 3.6, 1), t * 1000).mission; }
  return m;
}

test('칸마다 그 칸의 평균 속도로 ⭐가 정해진다 (4.5 → 6.5 → 5.5 → 4.5km/h)', () => {
  const speeds = [4.5, 6.5, 5.5, 4.5];
  const m = walk(P2K, (mm) => speeds[Math.min(3, mm.slots.length)]);
  assert.equal(m.status, 'success');
  assert.deepEqual(m.slots.map((x) => x.stars), [0, 2, 1, 0]);
  m.slots.forEach((x, i) => assert.ok(Math.abs(x.avgKmh - speeds[i]) < 0.2, `slot ${i} avg ${x.avgKmh}`));
});

test('4.5km/h 내내 → ⭐ 없음, 5.5 내내 → 전 칸 ⭐, 6.5 내내 → 전 칸 ⭐⭐', () => {
  assert.deepEqual(walk(P2K, () => 4.5).slots.map((x) => x.stars), [0, 0, 0, 0]);
  assert.deepEqual(walk(P2K, () => 5.5).slots.map((x) => x.stars), [1, 1, 1, 1]);
  assert.deepEqual(walk(P2K, () => 6.5).slots.map((x) => x.stars), [2, 2, 2, 2]);
});

test('전체 평균 속도(avgKmh)는 성공 시 기록된다', () => {
  assert.ok(Math.abs(walk(P2K, () => 5.5).avgKmh - 5.5) < 1e-6);
});

test('느린 구간(최소 속도 미만)은 칸의 평균에 들어가지 않는다', () => {
  let m = createMission(P2K, T0);
  m = applyFix(m, ok(5.4, 1.5, 1), 1000).mission;
  m = applyFix(m, ok(2.0, 0.5, 1), 2000).mission;
  assert.ok(Math.abs(avgEffectiveKmh(m) - 5.4) < 1e-9);
});

test('화면 표시용 칸 평균은 충전 20초 이상 쌓인 뒤부터', () => {
  let m = createMission(P2K, T0);
  for (let s = 1; s <= 19; s++) m = applyFix(m, ok(5.4, 1.5, 1), s * 1000).mission;
  assert.equal(segmentAvgKmh(m), null);
  m = applyFix(m, ok(5.4, 1.5, 1), 20_000).mission;
  assert.ok(Math.abs(segmentAvgKmh(m) - 5.4) < 1e-9);
});

test('기본 설정값', () => {
  assert.equal(DEFAULTS.mission.distanceM, 2000);
  assert.equal(DEFAULTS.mission.slotM, 500);
  assert.equal(DEFAULTS.dailyMissionLimit, 1);
  assert.equal(DEFAULTS.mission.minSpeedKmh, 4);
  assert.equal(DEFAULTS.speedTiers.length, 2);
});
