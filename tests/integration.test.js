// speed → mission 연결 시나리오 (센서 → 게이지 전체 흐름)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTracker, addFix } from '../js/core/speed.js';
import { createMission, applyFix, tick, gaugePct } from '../js/core/mission.js';
import { DEFAULTS } from '../js/core/defaults.js';

const M = 111194.9;
// kmh로 북쪽으로 가는 1초 간격 측정을 durationSec 동안 흘려보낸다. 미션 끝나면 멈춤.
function simulate(kmh, durationSec, { accuracy = 4, speedKnown = false } = {}) {
  let tr = createTracker(); let m = createMission({ distanceM: 2000, minSpeedKmh: 3.5 }, 0); const events = [];
  for (let s = 1; s <= durationSec && m.status === 'running'; s++) {
    const t = s * 1000;
    const fix = { t, lat: 37 + (kmh / 3.6 * s) / M, lon: 127, accuracy, speed: speedKnown ? kmh / 3.6 : null };
    const r = addFix(tr, fix); tr = r.tracker;
    let o = applyFix(m, r.result, t); m = o.mission; events.push(...o.events);
    o = tick(m, t); m = o.mission; events.push(...o.events);
  }
  return { m, events };
}

test('4.0 km/h로 2km를 걸으면 성공 (약 30분), 4칸 모두 ⭐ 없음', () => {
  const { m, events } = simulate(4.0, 2400);
  assert.equal(m.status, 'success');
  assert.ok(m.endedAt / 1000 > 1700 && m.endedAt / 1000 < 1900, `ended at ${m.endedAt}`);
  assert.deepEqual(events.filter((e) => e.type === 'slot').map((e) => e.index), [1, 2, 3, 4]);
  assert.deepEqual(m.slots.map((x) => x.stars), [0, 0, 0, 0]);
});

test('기기 speed가 있어도 같은 결과', () => {
  assert.equal(simulate(4.0, 2400, { speedKnown: true }).m.status, 'success');
});

test('5.0 km/h면 칸마다 ⭐, 6.5 km/h면 ⭐⭐', () => {
  const a = simulate(5.0, 2400).m, b = simulate(6.5, 2400).m;
  assert.equal(a.status, 'success'); assert.deepEqual(a.slots.map((x) => x.stars), [1, 1, 1, 1]);
  assert.equal(b.status, 'success'); assert.deepEqual(b.slots.map((x) => x.stars), [2, 2, 2, 2]);
  assert.ok(Math.abs(b.avgKmh - 6.5) < 0.3, `avg ${b.avgKmh}`);
});

test('3 km/h(최소 속도 3.5 미만)는 충전 0 — 제한 시간이 없어 계속 진행 중, 느림 경고 발생', () => {
  const { m, events } = simulate(3, 700);
  assert.equal(m.status, 'running');
  assert.ok(gaugePct(m) < 1);
  assert.ok(events.some((e) => e.type === 'slow'));
});

test('자전거 18 km/h는 계속 달려도 게이지가 오르지 않고 탈것 경고', () => {
  const { m, events } = simulate(18, 120);
  assert.ok(gaugePct(m) < 1);
  assert.ok(events.some((e) => e.type === 'tooFast'));
});

test('8 km/h 달리기도 인정된다 (15 km/h 이하), 칸마다 ⭐⭐', () => {
  const { m } = simulate(8, 1500);
  assert.equal(m.status, 'success'); assert.deepEqual(m.slots.map((x) => x.stars), [2, 2, 2, 2]);
});
