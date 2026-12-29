import test from 'node:test';
import assert from 'node:assert/strict';
import { targetKmhOf, stepTargetKmh, minutesFor, setWarnKmh, createMission, applyFix, tick, gaugePct, elapsedSec, forceCharge, abort, avgEffectiveKmh, starsFor, segmentAvgKmh, slotEndM, slotCount, buildTiers, validateRule, snapshotMission, pauseSnapshot, isResumable, restoreMission } from '../js/core/mission.js';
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

test('느림 5초 지속 → slow 이벤트, 첫 경고 4초 뒤부터 2초마다 반복, 말은 8번에 1번', () => {
  let m = createMission(P, T0);
  m = applyFix(m, ok(2, 0), 40_000).mission;          // 느려짐 시작
  const fired = [];
  for (let s = 41; s <= 80; s++) {
    m = applyFix(m, ok(2, 0), s * 1000).mission;
    const r = tick(m, s * 1000); m = r.mission;
    for (const e of r.events) fired.push([s, e.speak, e.repeat]);
  }
  assert.deepEqual(fired.slice(0, 4), [[45, true, false], [49, false, true], [51, false, true], [53, false, true]]);
  assert.deepEqual(fired.map((x) => x[0]), [45, ...Array.from({ length: 16 }, (_, i) => 49 + i * 2)]);
  assert.deepEqual(fired.filter((x) => x[1]).map((x) => x[0]), [45, 63, 79]);
});

// kmhAt(초)대로 걸을 때 나온 경고·회복 이벤트 [초, 종류]
function slowEvents(kmhAt, fromS, toS) {
  let m = createMission(P, T0); const out = [];
  for (let s = fromS; s <= toS; s++) {
    const a = applyFix(m, ok(kmhAt(s), 0), s * 1000); const b = tick(a.mission, s * 1000); m = b.mission;
    for (const e of [...a.events, ...b.events]) if (e.type === 'slow' || e.type === 'recovered') out.push([s, e.type]);
  }
  return out;
}

test('기준 속도 근처를 오가도 느림 경고가 울린다', () => {
  const out = slowEvents((s) => (s % 3 === 0 ? P.minSpeedKmh + 0.1 : P.minSpeedKmh - 0.2), 40, 60);
  assert.ok(out.length >= 4 && out.every((e) => e[1] === 'slow'), JSON.stringify(out));
});

test('완전히 멈추면 한 번만 울리고, 느리게 다시 걸으면 또 울린다', () => {
  assert.deepEqual(slowEvents(() => 0, 40, 100), [[45, 'slow']]);
  assert.deepEqual(slowEvents((s) => (s < 70 ? 0 : 2), 40, 75), [[45, 'slow'], [70, 'slow'], [72, 'slow'], [74, 'slow']]);
});

test('반복해서 울리다가도 멈추면 그치고, 제 속도가 되면 바로 그친다', () => {
  assert.deepEqual(slowEvents((s) => (s < 52 ? 2 : 0), 40, 80), [[45, 'slow'], [49, 'slow'], [51, 'slow'], [53, 'slow']]);
  assert.equal(slowEvents((s) => (s % 4 === 0 ? 0 : 2), 40, 60).length, 7);   // 한순간 0으로 읽혀도 끊기지 않는다
  assert.deepEqual(slowEvents((s) => (s < 52 ? 2 : 5), 40, 80), [[45, 'slow'], [49, 'slow'], [51, 'slow'], [55, 'recovered']]);
});

test('경고 뒤 3초 동안 제 속도로 걸으면 회복 소리 한 번, 경고가 없었으면 소리 없음', () => {
  assert.deepEqual(slowEvents((s) => (s < 46 ? 2 : 5), 40, 60), [[45, 'slow'], [49, 'recovered']]);
  assert.deepEqual(slowEvents((s) => (s < 42 ? 2 : 5), 40, 60), []);
});

test('느림이 풀리기 전에는 잠깐 빨라져도 칭찬 소리(pulse)를 내지 않는다', () => {
  let m = applyFix(createMission(P, T0), ok(2, 0), 29_000).mission;
  const r = applyFix(m, ok(5, 1), 31_000);
  assert.deepEqual(r.events, []);
});

test('측정이 끊기면 느림 경고를 반복하지 않는다', () => {
  const m = applyFix(createMission(P, T0), ok(2, 0), 40_000).mission;
  const r = tick(m, 45_000); assert.equal(r.events[0].type, 'slow');
  assert.deepEqual(tick(r.mission, 55_000).events, []);
});

test('출발 직후 20초 동안은 느림 경고를 하지 않는다', () => {
  const m = applyFix(createMission(P, T0), ok(0, 0), 1000).mission;
  assert.deepEqual(tick({ ...m, lastFixOkAt: 19_999 }, 19_999).events, []);
  assert.deepEqual(tick({ ...m, lastFixOkAt: 20_000 }, 20_000).events.map((e) => e.type), ['slow']);
});

test('다시 빨라진 상태가 이어지면 느림 타이머가 초기화된다', () => {
  let m = applyFix(createMission(P, T0), ok(2, 0), 1000).mission;
  m = applyFix(m, ok(5, 1), 6000).mission;
  assert.notEqual(m.slowSince, null);
  m = applyFix(m, ok(5, 1), 9000).mission;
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
test('평균 속도 → 별: 기본 4.5 이상 ⭐, 5.5 이상 ⭐⭐', () => {
  assert.equal(starsFor(null), 0);
  assert.equal(starsFor(4.49), 0);
  assert.equal(starsFor(4.5), 1);
  assert.equal(starsFor(5.49), 1);
  assert.equal(starsFor(5.5), 2);
  assert.equal(starsFor(12), 2);
});

test('평균 속도에는 천천히 걸은 구간도 들어간다', () => {
  let m = createMission(P, T0);
  m = applyFix(m, ok(5.4, 1.5, 1), 1000).mission;   // 1.5m / 1s = 5.4km/h
  m = applyFix(m, ok(1.8, 0.5, 1), 2000).mission;   // (1.5 + 0.5)m / 2s = 3.6km/h
  assert.ok(Math.abs(avgEffectiveKmh(m) - 3.6) < 1e-9);
});

// 속도 kmh로 걷는 미션을 끝까지 돌린다 (1초 간격)
function walk(params, kmhOf) {
  let m = createMission(params, T0); let t = 0;
  while (m.status === 'running' && t < 20000) { t += 1; m = applyFix(m, ok(kmhOf(m), kmhOf(m) / 3.6, 1), t * 1000).mission; }
  return m;
}

test('칸마다 그 칸의 평균 속도로 ⭐가 정해진다 (4.0 → 6.5 → 5.0 → 4.0km/h)', () => {
  const speeds = [4.0, 6.5, 5.0, 4.0];
  const m = walk(P2K, (mm) => speeds[Math.min(3, mm.slots.length)]);
  assert.equal(m.status, 'success');
  assert.deepEqual(m.slots.map((x) => x.stars), [0, 2, 1, 0]);
  m.slots.forEach((x, i) => assert.ok(Math.abs(x.avgKmh - speeds[i]) < 0.2, `slot ${i} avg ${x.avgKmh}`));
});

test('4.0km/h 내내 → ⭐ 없음, 5.0 내내 → 전 칸 ⭐, 6.0 내내 → 전 칸 ⭐⭐', () => {
  assert.deepEqual(walk(P2K, () => 4.0).slots.map((x) => x.stars), [0, 0, 0, 0]);
  assert.deepEqual(walk(P2K, () => 5.0).slots.map((x) => x.stars), [1, 1, 1, 1]);
  assert.deepEqual(walk(P2K, () => 6.0).slots.map((x) => x.stars), [2, 2, 2, 2]);
});

test('전체 평균 속도(avgKmh)는 성공 시 기록된다', () => {
  assert.ok(Math.abs(walk(P2K, () => 5.5).avgKmh - 5.5) < 1e-6);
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
  assert.equal(DEFAULTS.mission.minSpeedKmh, 3.5);
  assert.equal(DEFAULTS.speedTiers.length, 2);
});

/* ---------- 설정으로 바꾸는 규칙: ⭐ 기준 속도 · 보상 구간 · 검증 ---------- */
test('⭐ 기준 속도를 바꾸면 등급표가 바뀐다 (⭐ 4.0, ⭐⭐ 5.0)', () => {
  const tiers = buildTiers(4.0, 5.0);
  assert.equal(starsFor(3.9, tiers), 0); assert.equal(starsFor(4.0, tiers), 1); assert.equal(starsFor(5.0, tiers), 2);
  assert.deepEqual(tiers[0].chances, DEFAULTS.speedTiers[0].chances);          // 확률은 그대로
  const m = walk({ ...P2K, }, () => 4.2);                                       // 기본 기준(4.5)이면 ⭐ 아님
  assert.deepEqual(m.slots.map((x) => x.stars), [0, 0, 0, 0]);
  let mm = createMission(P2K, T0, DEFAULTS.feedback, tiers); let t = 0;
  while (mm.status === 'running' && t < 20000) { t++; mm = applyFix(mm, ok(4.2, 4.2 / 3.6, 1), t * 1000).mission; }
  assert.deepEqual(mm.slots.map((x) => x.stars), [1, 1, 1, 1]);                 // 바꾼 기준(4.0)이면 ⭐
});

test('보상 구간: 400m를 100m씩 → 4칸, 칸 수는 1~10으로 제한', () => {
  assert.equal(slotCount(400, 100), 4);
  assert.equal(slotCount(2000, 500), 4);
  assert.equal(slotCount(2000, 100), 10);     // 20칸이지만 상한 10
  assert.equal(slotCount(100, 1000), 1);
  const m = createMission({ distanceM: 400, minSpeedKmh: 3.5, slotM: 100 }, T0);
  assert.equal(m.slotsTotal, 4); assert.equal(slotEndM(m, 1), 100);
  let seen = 0, mm = m;
  for (let i = 1; i <= 8 && mm.status === 'running'; i++) { const r = applyFix(mm, ok(5, 50), i * 1000); mm = r.mission; seen += r.events.filter((e) => e.type === 'slot').length; }
  assert.equal(seen, 4); assert.equal(mm.status, 'success');
});

test('설정 검증: 칸 수 상한, 최저 ≤ ⭐ < ⭐⭐', () => {
  const ok0 = { distanceM: 2000, slotM: 500, minSpeedKmh: 3.5, star1Kmh: 4.5, star2Kmh: 5.5 };
  assert.equal(validateRule(ok0).ok, true);
  assert.equal(validateRule({ ...ok0, slotM: 100 }).ok, false);              // 20칸
  assert.equal(validateRule({ ...ok0, distanceM: 400, slotM: 100 }).ok, true);
  assert.equal(validateRule({ ...ok0, star1Kmh: 3.0 }).ok, false);            // ⭐ < 최소 속도
  assert.equal(validateRule({ ...ok0, star2Kmh: 4.5 }).ok, false);            // ⭐⭐ ≤ ⭐
  assert.equal(validateRule({ ...ok0, minSpeedKmh: 4.5 }).ok, true);          // 최소 = ⭐ 은 허용
  assert.match(validateRule({ ...ok0, slotM: 100 }).message, /칸이 너무 많아요/);
});

/* ---------- 이어하기 ---------- */
test('스냅샷은 JSON으로 저장·복원되고, 칸·거리·평균 기록이 이어진다', () => {
  let m = createMission(P2K, T0);
  for (let s = 1; s <= 130; s++) m = applyFix(m, ok(5.0, 5.0 / 3.6, 1), s * 1000).mission;   // 약 180m… 칸 0
  const snap = JSON.parse(JSON.stringify(snapshotMission(m, 130_000)));
  assert.equal(snap.mission.fb, undefined); assert.equal(snap.mission.tiers, undefined);
  const r = restoreMission(snap, 500_000, DEFAULTS.feedback, DEFAULTS.speedTiers);
  assert.equal(r.effectiveM, m.effectiveM); assert.equal(r.slots.length, m.slots.length);
  assert.equal(r.status, 'running'); assert.ok(r.fb && r.tiers);
});

test('복원: 닫혀 있던 시간은 걸은 시간에 넣지 않고, 경고 타이머는 새로 센다', () => {
  const m = { ...createMission(P2K, 0), slowSince: 5000, lastTooFastAt: 6000, gpsWeakFired: true };
  const snap = snapshotMission(m, 100_000);                     // 100초 걷다가 저장
  const r = restoreMission(snap, 1_000_000, DEFAULTS.feedback, DEFAULTS.speedTiers);
  assert.equal(elapsedSec(r, 1_000_000), 100);                   // 걸은 시간 100초 그대로
  assert.equal(r.lastFixOkAt, 1_000_000);
  assert.equal(r.slowSince, null); assert.equal(r.lastTooFastAt, null); assert.equal(r.gpsWeakFired, false);
});

test('이어하기 조건: 진행 중 + 같은 날 또는 10분 이내 (끝난 미션·지난날 저장·없음은 불가)', () => {
  const m = createMission(P2K, 0);
  const at = (d, hh, mm) => new Date(2026, 11, d, hh, mm).getTime();
  const morning = snapshotMission(m, at(25, 8, 0));
  assert.equal(isResumable(morning, at(25, 23, 59)), true);
  assert.equal(isResumable(morning, at(26, 0, 1)), false);
  const late = snapshotMission(m, at(25, 23, 55));
  assert.equal(isResumable(late, at(26, 0, 4)), true);           // 걷다가 자정을 막 넘긴 경우
  assert.equal(isResumable(late, at(26, 0, 6)), false);
  const snap = snapshotMission(m, 1000);
  assert.equal(isResumable(snapshotMission({ ...m, status: 'success' }, 1000), 2000), false);
  assert.equal(isResumable(null, 2000), false);
  assert.equal(isResumable(snap, 500), false);                   // 시계가 되돌려진 경우
});

test('쉬었다 이어 걷기: 걸은 거리는 그대로, 안전 상한은 새로 센다', () => {
  assert.equal(pauseSnapshot(abort(createMission(P2K, 0), 1000), 1000), null);          // 걸은 거리가 없으면 남기지 않는다
  assert.equal(pauseSnapshot(forceCharge(createMission(P2K, 0), 100, 1000).mission, 1000), null);
  let m = forceCharge(createMission(P2K, 0), 30, 1000).mission;
  const over = tick(m, DEFAULTS.mission.maxDurationSec * 1000).mission;                  // 안전 상한으로 멈춤
  assert.equal(over.status, 'failed');
  const later = 8 * 3600_000;
  const r = restoreMission(pauseSnapshot(over, DEFAULTS.mission.maxDurationSec * 1000), later);
  assert.equal(r.status, 'running'); assert.equal(r.effectiveM, 600); assert.equal(r.slots.length, 1);
  assert.equal(tick(r, later + 3599_000).mission.status, 'running');
  assert.equal(tick(r, later + 3600_000).mission.status, 'failed');
});

/* ---------- 평균 속도: 천천히 걸은 시간은 넣고 멈춘 시간은 뺀다 ---------- */
const pace = (m, kmh, sec, from) => {
  const events = [];
  for (let i = 1; i <= sec && m.status === 'running'; i++) { const r = applyFix(m, ok(kmh, kmh / 3.6), (from + i) * 1000); m = r.mission; events.push(...r.events); }
  return { m, events };
};
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.02, `${a} ≉ ${b}`);

test('1분 뛰고 2분 천천히 걸으면 평균은 4.7, 게이지는 뛴 거리만', () => {
  let m = createMission(P2K, T0);
  m = pace(m, 8, 60, 0).m; m = pace(m, 3, 120, 60).m;
  close(avgEffectiveKmh(m), 14 / 3); close(segmentAvgKmh(m), 14 / 3);
  close(m.effectiveM, 8 / 3.6 * 60);
});

test('멈춰 선 시간은 평균을 깎지 않는다', () => {
  let m = createMission(P2K, T0);
  m = pace(m, 5, 60, 0).m; m = pace(m, 0, 120, 60).m; m = pace(m, 0.9, 30, 180).m;
  close(avgEffectiveKmh(m), 5);
});

test('뛰다 천천히 쉬기를 반복하면 ⭐ 하나, 계속 뛰면 ⭐⭐. 다음 칸은 새로 잰다', () => {
  let m = createMission(P2K, T0); let t = 0; const slots = [];
  while (m.slots.length < 1) { for (const [v, s] of [[8, 60], [3, 120]]) { if (m.slots.length) break; const r = pace(m, v, s, t); m = r.m; t += s; slots.push(...r.events.filter((e) => e.type === 'slot')); } }
  assert.equal(slots[0].stars, 1); assert.ok(m.segSlowSec === 0);
  while (m.slots.length < 2) { const r = pace(m, 8, 10, t); m = r.m; t += 10; }
  assert.equal(m.slots[1].stars, 2);
});

test('이어 걸어도 천천히 걸은 시간이 남고, 예전 저장본도 이어진다', () => {
  let m = createMission(P2K, T0);
  m = pace(m, 8, 60, 0).m; m = pace(m, 3, 120, 60).m;
  const snap = pauseSnapshot(m, 200000);
  close(avgEffectiveKmh(restoreMission(snap, 300000)), 14 / 3);
  const old = structuredClone(snap); for (const k of ['slowM', 'slowSec', 'segSlowM', 'segSlowSec']) delete old.mission[k];
  let r = restoreMission(old, 300000); close(avgEffectiveKmh(r), 8);
  r = pace(r, 3, 120, 300).m; close(avgEffectiveKmh(r), 14 / 3);
});

test('목표 속도: 최소 속도와 ⭐⭐ 속도 사이, 안 정했으면 최소 속도', () => {
  const s = { minSpeedKmh: 3.5, star1Kmh: 4.5, star2Kmh: 5.5 };
  assert.equal(targetKmhOf(s), 3.5); assert.equal(targetKmhOf({ ...s, targetKmh: null }), 3.5);
  assert.equal(targetKmhOf({ ...s, targetKmh: 9 }), 5.5); assert.equal(targetKmhOf({ ...s, targetKmh: 1 }), 3.5);
  assert.equal(stepTargetKmh(s, 1), 4); assert.equal(stepTargetKmh(s, -1), 3.5); assert.equal(stepTargetKmh({ ...s, targetKmh: 5.5 }, 1), 5.5);
  assert.equal(minutesFor(2000, 4), 30); assert.equal(minutesFor(2000, 4.5), 27);
});

test('목표 속도보다 느리면 알람이 울리지만, 최소 속도 이상이면 거리는 그대로 올라간다', () => {
  const run = (warnKmh, kmh) => {
    let m = createMission({ distanceM: 2000, minSpeedKmh: 3.5, warnKmh }, 0); const seen = [];
    for (let s = 1; s <= 60; s++) {
      const a = applyFix(m, { accepted: true, avgKmh: kmh, creditedM: kmh / 3.6, dtSec: 1 }, s * 1000);
      const b = tick(a.mission, s * 1000); m = b.mission; seen.push(...a.events, ...b.events);
    }
    return { m, types: new Set(seen.map((e) => e.type)) };
  };
  const slow = run(4.5, 4); assert.ok(slow.types.has('slow')); assert.ok(!slow.types.has('pulse')); assert.ok(Math.abs(slow.m.effectiveM - 4 / 3.6 * 60) < 1e-6); assert.equal(slow.m.slowM, 0);
  assert.ok(!run(4.5, 4.6).types.has('slow')); assert.ok(!run(undefined, 4).types.has('slow'));
  const eased = setWarnKmh(slow.m, 3.5); assert.equal(eased.slowSince, null);
  const { warnKmh, ...old } = createMission({ distanceM: 2000, minSpeedKmh: 3.5 }, 0);   // 예전에 저장한 이어하기 기록
  assert.equal(applyFix(old, { accepted: true, avgKmh: 4, creditedM: 1, dtSec: 1 }, 1000).mission.slowSince, null);
});
