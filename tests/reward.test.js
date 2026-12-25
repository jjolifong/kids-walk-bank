import test from 'node:test';
import assert from 'node:assert/strict';
import { grantSlots, completeMission, takeFirst } from '../js/core/reward.js';
import { createProfile, isShopOpen, missionsToday, missionsUsedToday } from '../js/core/state.js';
import { createMission, forceCharge, pauseSnapshot, abort, snapshotMission, restoreMission } from '../js/core/mission.js';
import { halfItem, successesThisWeek } from '../js/core/coop.js';

const NOW = new Date(2026, 11, 23, 12).getTime();
const roll = (stars) => ({ kind: 'char', charId: 'c01', stars });
const opt = { nowMs: NOW, sim: false, roll };
const start = () => ({ profile: createProfile('p', 'a', 'x'), mission: { ...createMission({ distanceM: 400, minSpeedKmh: 3.5, slotM: 100 }, NOW), runId: 1 } });
const walk = (s, pct) => grantSlots(s.profile, forceCharge(s.mission, pct, NOW).mission, opt);

test('칸을 채울 때마다 바로 보상이 생긴다', () => {
  let s = start();
  s = walk(s, 10); assert.equal(s.profile.pending, null); assert.equal(s.profile.missions.length, 0);
  s = walk(s, 25); assert.deepEqual(s.profile.pending.items.map((x) => x.slot), [1]);
  s = walk(s, 75); assert.deepEqual(s.profile.pending.items.map((x) => x.slot), [1, 2, 3]);
  assert.equal(s.profile.missions.length, 1);
});

test('목표 전에는 상점이 닫혀 있고 하루 횟수만 쓴다. 다 걸으면 열린다', () => {
  let s = walk(start(), 75);
  assert.equal(isShopOpen(s.profile, NOW), false); assert.equal(missionsToday(s.profile, NOW), 0);
  assert.equal(missionsUsedToday(s.profile, NOW), 1); assert.equal(successesThisWeek(s.profile.missions, NOW), 0);
  s = walk(s, 100);
  const done = completeMission(s.profile, s.mission, { nowMs: NOW, sim: false });
  assert.equal(isShopOpen(done, NOW), true); assert.equal(missionsUsedToday(done, NOW), 1);
  assert.equal(done.missions.length, 1); assert.equal(done.pending.items.length, 4); assert.equal(done.pending.complete, true);
});

test('같은 칸은 두 번 주지 않는다(이어하기·기록 초기화·옛 저장본)', () => {
  const s = walk(start(), 50);
  assert.equal(grantSlots(s.profile, s.mission, opt).profile, s.profile);
  const back = restoreMission(snapshotMission(s.mission, NOW), NOW + 60000);
  assert.equal(grantSlots(s.profile, back, opt).profile, s.profile);
  assert.equal(grantSlots({ ...s.profile, missions: [] }, back, opt).mission.awarded, 2);
  assert.equal(grantSlots({ ...s.profile, missions: [] }, back, opt).profile.pending.items.length, 2);
  // 상태는 저장됐지만 임시 저장이 한 박자 늦은 경우: 기록의 칸 수로 막는다
  assert.equal(grantSlots(s.profile, { ...back, awarded: 0 }, opt).profile.pending.items.length, 2);
});

test('중간에 모두 잡고 끝내면 대기 보상이 없고, 반쪽이 나오면 반쪽만 남는다', () => {
  const s = walk(start(), 100); const caught = { ...s.profile, pending: null };
  assert.equal(completeMission(caught, s.mission, { nowMs: NOW, sim: false }).pending, null);
  assert.deepEqual(completeMission(caught, s.mission, { nowMs: NOW, sim: false, half: halfItem(NOW) }).pending.items.map((x) => x.kind), ['half']);
});

test('하나를 여는 동안 새 칸이 채워져도 새 보상이 사라지지 않는다', () => {
  let s = walk(start(), 25); s = walk(s, 50);
  assert.deepEqual(takeFirst(s.profile.pending).items.map((x) => x.slot), [2]);
  assert.equal(takeFirst(takeFirst(s.profile.pending)), null);
});

test('시뮬레이션 미션은 하루 횟수를 쓰지 않는다', () => {
  const a = start(); const r = grantSlots(a.profile, forceCharge(a.mission, 50, NOW).mission, { ...opt, sim: true });
  assert.equal(missionsUsedToday(r.profile, NOW), 0); assert.equal(r.profile.pending.sim, true);
});

test('쉬었다 이어 걸어도 하루 칸 수와 횟수는 한 번치다', () => {
  let s = walk(start(), 30);                                       // 한 칸 채우고 쉼
  const later = NOW + 5 * 3600_000;
  const caught = { ...s.profile, pending: null };
  const back = restoreMission(pauseSnapshot(abort(s.mission, NOW), NOW), later);
  s = walk({ profile: caught, mission: back }, 100);
  assert.deepEqual(s.profile.pending.items.map((x) => x.slot), [2, 3, 4]);
  const done = completeMission(s.profile, s.mission, { nowMs: later, sim: false });
  assert.equal(done.missions.length, 1); assert.equal(done.missions[0].status, 'success');
  assert.equal(successesThisWeek(done.missions, later), 1);
});
