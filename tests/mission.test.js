import test from 'node:test';
import assert from 'node:assert/strict';
import { createMission, applyFix, tick, gaugePct, remainingSec, forceCharge, abort } from '../js/core/mission.js';
import { DEFAULTS } from '../js/core/defaults.js';

const P = DEFAULTS.presets.normal; // 400m, 600초, 4.0km/h
const ok = (avgKmh, creditedM) => ({ accepted: true, reason: null, avgKmh, tooFast: false, creditedM });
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
  const m = applyFix(createMission(P, T0), ok(4.0, 10), 1000).mission;
  assert.equal(m.effectiveM, 10);
});

test('25·50·75% 이정표 이벤트는 각각 한 번만', () => {
  let m = createMission(P, T0); const seen = [];
  for (let i = 1; i <= 5; i++) {
    const r = applyFix(m, ok(5, 60), i * 1000); m = r.mission;
    r.events.filter((e) => e.type === 'milestone').forEach((e) => seen.push(e.pct));
  }
  assert.deepEqual(seen, [25, 50, 75]);
});

test('한 번에 여러 이정표를 넘기면 모두 발생', () => {
  const r = applyFix(createMission(P, T0), ok(5, 320), 1000);
  assert.deepEqual(r.events.filter((e) => e.type === 'milestone').map((e) => e.pct), [25, 50, 75]);
});

test('100% 달성 → success, 게이지 100 고정', () => {
  const r = applyFix(createMission(P, T0), ok(5, 500), 5000);
  assert.equal(r.mission.status, 'success');
  assert.equal(gaugePct(r.mission), 100);
  assert.ok(r.events.some((e) => e.type === 'success'));
  assert.equal(r.mission.endedAt, 5000);
});

test('끝난 미션은 더 이상 변하지 않는다', () => {
  const done = applyFix(createMission(P, T0), ok(5, 500), 5000).mission;
  const r = applyFix(done, ok(5, 500), 6000);
  assert.equal(r.mission, done); assert.deepEqual(r.events, []);
});

test('시간 초과 → failed + fail 이벤트', () => {
  const r = tick(createMission(P, T0), 600_000);
  assert.equal(r.mission.status, 'failed');
  assert.deepEqual(r.events, [{ type: 'fail' }]);
});

test('시간 초과 직전(1ms)에는 아직 진행 중', () => {
  assert.equal(tick(createMission(P, T0), 599_999).mission.status, 'running');
});

test('남은 시간 1분 이벤트는 한 번만', () => {
  let m = createMission(P, T0, undefined);
  m = { ...m, lastFixOkAt: 540_000 }; // 신호 약함 이벤트가 섞이지 않게
  const r1 = tick(m, 540_000); assert.ok(r1.events.some((e) => e.type === 'oneMinute'));
  const r2 = tick({ ...r1.mission, lastFixOkAt: 545_000 }, 545_000); assert.ok(!r2.events.some((e) => e.type === 'oneMinute'));
});

test('탈것: 거리 인정 없이 tooFast 이벤트, 10초 안에는 반복하지 않음', () => {
  let m = createMission(P, T0);
  const bike = { accepted: true, reason: null, avgKmh: 18, tooFast: true, creditedM: 0 };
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

test('다시 빨라지면 느림 타이머가 초기화된다', () => {
  let m = applyFix(createMission(P, T0), ok(2, 0), 1000).mission;
  m = applyFix(m, ok(5, 1), 6000).mission;
  assert.equal(m.slowSince, null);
});

test('목표 속도 유지 중 30초마다 pulse', () => {
  let m = createMission(P, T0); const pulses = [];
  for (let s = 1; s <= 65; s++) {
    const r = applyFix(m, ok(5, 1), s * 1000); m = r.mission;
    if (r.events.some((e) => e.type === 'pulse')) pulses.push(s);
  }
  assert.deepEqual(pulses, [30, 60]);
});

test('유효 측정이 20초 없으면 gpsWeak 한 번, 신호가 돌아오면 다시 가능', () => {
  const m = createMission(P, T0);
  const r1 = tick(m, 20_000); assert.deepEqual(r1.events, [{ type: 'gpsWeak' }]);
  assert.deepEqual(tick(r1.mission, 25_000).events, []);
  const back = applyFix(r1.mission, ok(5, 1), 26_000).mission;
  assert.equal(back.gpsWeakFired, false);
});

test('거절된 측정(accepted:false)은 신호 시각을 갱신하지 않는다', () => {
  const m = createMission(P, T0);
  const r = applyFix(m, { accepted: false, reason: 'accuracy', avgKmh: null, tooFast: false, creditedM: 0 }, 10_000);
  assert.equal(r.mission.lastFixOkAt, 0);
});

test('remainingSec', () => {
  const m = createMission(P, T0);
  assert.equal(remainingSec(m, 100_000), 500);
  assert.equal(remainingSec(m, 700_000), 0);
});

test('forceCharge · abort', () => {
  let m = forceCharge(createMission(P, T0), 50, 1).mission; assert.equal(gaugePct(m), 50);
  assert.equal(forceCharge(m, 100, 2).mission.status, 'success');
  assert.equal(abort(m, 3).status, 'failed');
});

test('출발 직후 20초 동안은 느림 경고를 하지 않는다', () => {
  const m = applyFix(createMission(P, T0), ok(0, 0), 1000).mission; // 출발부터 정지
  assert.deepEqual(tick({ ...m, lastFixOkAt: 19_999 }, 19_999).events, []);
  assert.deepEqual(tick({ ...m, lastFixOkAt: 20_000 }, 20_000).events.map((e) => e.type), ['slow']);
});
