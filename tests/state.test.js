import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, migrate, serialize, parse, activeProfile, updateActiveProfile, dateKey, missionsToday } from '../js/core/state.js';
import { SCHEMA_VERSION } from '../js/core/defaults.js';
import { makeEntry, balance, append } from '../js/core/ledger.js';

test('초기 상태에 schemaVersion·PIN 해시 자리·프로필이 있다', () => {
  const s = createInitialState(1000);
  assert.equal(s.schemaVersion, SCHEMA_VERSION);
  assert.equal(s.parent.pinHash, null);
  assert.equal(s.profiles.length, 1);
});

test('직렬화 → 파싱 왕복 시 잔고·도감이 그대로', () => {
  let s = createInitialState(1);
  s = updateActiveProfile(s, (p) => ({ ...p, ledger: append(p.ledger, makeEntry({ type: 'wage', amount: 300, ts: 5 })), collection: { c01: 2 } }));
  const back = parse(serialize(s), 2);
  assert.equal(balance(activeProfile(back).ledger), 300);
  assert.deepEqual(activeProfile(back).collection, { c01: 2 });
});

test('누락된 필드는 채우되 기존 데이터는 유지', () => {
  const old = { schemaVersion: 1, createdAt: 1, activeProfileId: 'p1', profiles: [{ id: 'p1', name: 'a', avatar: 'x', ledger: [{ id: 'z', type: 'wage', amount: 300, ts: 1, note: '' }] }] };
  const s = migrate(old, 9);
  assert.equal(balance(s.profiles[0].ledger), 300);
  assert.deepEqual(s.profiles[0].collection, {});
  assert.equal(s.settings.distanceM, 2000);
  assert.equal(s.settings.minSpeedKmh, 3.5);
  assert.equal(s.settings.star1Kmh, 4.5); assert.equal(s.settings.star2Kmh, 5.5); assert.equal(s.settings.slotM, 500);
  assert.equal(s.settings.dailyMissionLimit, 1);
  assert.equal(s.settings.pouchOn, true);
});

test('더 새로운 버전·버전 없음은 예외 (데이터를 덮어쓰지 않도록 호출측이 처리)', () => {
  assert.throws(() => migrate({ schemaVersion: SCHEMA_VERSION + 1 }, 1));
  assert.throws(() => migrate({ profiles: [] }, 1));
});

test('null이면 새 상태', () => assert.equal(migrate(null, 1).schemaVersion, SCHEMA_VERSION));

test('오늘 미션 횟수: 성공한 실제 미션만 (시뮬레이션·실패·다른 날 제외)', () => {
  const now = new Date(2026, 11, 20, 12).getTime();
  const yesterday = new Date(2026, 11, 19, 12).getTime();
  const ok = (x) => ({ status: 'success', ...x });
  const p = { missions: [ok({ endedAt: now }), ok({ endedAt: now, sim: true }), ok({ endedAt: yesterday }), ok({ endedAt: now + 1000 }), { status: 'failed', endedAt: now }] };
  assert.equal(missionsToday(p, now), 2);
  assert.equal(dateKey(now), '2026-12-20');
});

import { versionOf } from '../js/core/state.js';

test('v1 → v2 마이그레이션: 기존 장부는 모두 은행으로, 잔고·도감 그대로', () => {
  const v1 = { schemaVersion: 1, createdAt: 1, activeProfileId: 'p1', parent: { pinHash: 'abc' },
    settings: { preset: 'hard' },
    profiles: [{ id: 'p1', name: 'a', avatar: 'x', collection: { c01: 2 }, missions: [{ endedAt: 5 }], pending: null,
      ledger: [{ id: 'z', type: 'wage', amount: 300, ts: 1, note: '' }, { id: 'y', type: 'wage', amount: 300, ts: 2, note: '', sim: true }] }] };
  const s = migrate(v1, 9);
  assert.equal(s.schemaVersion, SCHEMA_VERSION);
  const p = s.profiles[0];
  assert.equal(balance(p.ledger, 'bank'), 600);
  assert.equal(balance(p.ledger, 'wallet'), 0);
  assert.deepEqual(p.collection, { c01: 2 });
  assert.equal(p.ledger[1].sim, true);
  assert.equal(s.parent.pinHash, 'abc');
  assert.equal(s.settings.preset, undefined);   // 폐지된 설정은 버려진다
  assert.equal(s.settings.wage, undefined);
});

test('현재 버전 상태는 다시 마이그레이션해도 그대로(멱등)', () => {
  const a = migrate(JSON.parse(serialize(createInitialState(1))), 2);
  const b = migrate(JSON.parse(serialize(a)), 3);
  assert.deepEqual(a, b);
});

test('이미 account가 있는 줄은 덮어쓰지 않는다', () => {
  const s = migrate({ schemaVersion: 1, profiles: [{ id: 'p', ledger: [{ id: 'a', type: 'wage', amount: 5, ts: 1, account: 'wallet' }] }] }, 1);
  assert.equal(s.profiles[0].ledger[0].account, 'wallet');
});

test('versionOf', () => {
  assert.equal(versionOf('{"schemaVersion":1}'), 1);
  assert.equal(versionOf('not json'), null);
  assert.equal(versionOf('{}'), null);
});

import { pendingItems, isShopOpen } from '../js/core/state.js';
import { RULE_REV } from '../js/core/defaults.js';

test('미션 규칙 개정(ruleRev): 예전 설정의 거리·하루 횟수는 새 기본값으로 한 번 바뀌고, 이미 개정된 설정은 그대로', () => {
  const old = { schemaVersion: SCHEMA_VERSION, profiles: [], settings: { distanceM: 400, dailyMissionLimit: 2, wage: 300, soundOn: false } };
  const a = migrate(old, 1);
  assert.equal(a.settings.distanceM, 2000); assert.equal(a.settings.dailyMissionLimit, 1);
  assert.equal(a.settings.soundOn, false);           // 다른 설정은 보존
  assert.equal(a.settings.ruleRev, RULE_REV);
  const custom = { ...a, settings: { ...a.settings, distanceM: 1500 } };
  assert.equal(migrate(JSON.parse(serialize(custom)), 2).settings.distanceM, 1500);   // 부모가 바꾼 값은 유지
});

test('pendingItems: 새 모양·예전 모양·없음', () => {
  assert.deepEqual(pendingItems(null), []);
  assert.deepEqual(pendingItems({ charId: 'c01', wage: 300, stars: 1 }), [{ kind: 'char', charId: 'c01', stars: 1 }]);
  const items = [{ kind: 'pouch', amount: 100, stars: 0 }];
  assert.equal(pendingItems({ items }), items);
});

test('상점은 오늘 성공한 날만 열린다 (부모 모드는 항상)', () => {
  const now = Date.now();
  const none = { missions: [] };
  const done = { missions: [{ status: 'success', endedAt: now }] };
  const failed = { missions: [{ status: 'failed', endedAt: now }] };
  const sim = { missions: [{ status: 'success', endedAt: now, sim: true }] };
  assert.equal(isShopOpen(none, now), false);
  assert.equal(isShopOpen(failed, now), false);
  assert.equal(isShopOpen(sim, now), false);
  assert.equal(isShopOpen(done, now), true);
  assert.equal(isShopOpen(none, now, true), true);
});

test('규칙 개정 3: 예전 기본 최저 속도(4.0)는 3.5로, 부모가 바꾼 값·거리는 유지', () => {
  const rev2 = (min, dist) => ({ schemaVersion: SCHEMA_VERSION, profiles: [], settings: { ruleRev: 2, distanceM: dist, dailyMissionLimit: 1, minSpeedKmh: min } });
  const a = migrate(rev2(4, 1500), 1);
  assert.equal(a.settings.minSpeedKmh, 3.5); assert.equal(a.settings.distanceM, 1500); assert.equal(a.settings.ruleRev, RULE_REV);
  assert.equal(migrate(rev2(5, 2000), 1).settings.minSpeedKmh, 5);
});

test('규칙 개정 5: 예전 기본 보너스(230/50)는 330/30으로, 부모가 바꾼 값과 잔고·도감은 유지', () => {
  const p = { id: 'p1', name: 'a', avatar: 'x', missions: [], pending: null, collection: { l01: 2 }, ledger: [{ id: 'z', type: 'sell', amount: 900, ts: 1, note: '', account: 'wallet' }] };
  const rev4 = (finishBonus, starBonus, ruleRev = 4) => migrate({ schemaVersion: SCHEMA_VERSION, activeProfileId: 'p1', profiles: [p], settings: { ruleRev, finishBonus, starBonus, star1Kmh: 4 } }, 1);
  const a = rev4(230, 50);
  assert.deepEqual([a.settings.finishBonus, a.settings.starBonus, a.settings.star1Kmh, a.settings.ruleRev], [330, 30, 4, RULE_REV]);
  assert.deepEqual(a.profiles[0].ledger, p.ledger); assert.deepEqual(a.profiles[0].collection, p.collection);
  const b = rev4(500, 100); assert.deepEqual([b.settings.finishBonus, b.settings.starBonus], [500, 100]);
  const c = rev4(230, 50, RULE_REV); assert.deepEqual([c.settings.finishBonus, c.settings.starBonus], [230, 50]);
});

import { weekStart, addWeeks, clearSimData } from '../js/core/state.js';

test('v2 → v3: 은행 칸이 생기고 장부·도감·미션·대기 보상은 그대로', () => {
  const p2 = { id: 'p1', name: 'a', avatar: 'x', collection: { c01: 2, l01: 1 }, missions: [{ endedAt: 5, status: 'success' }], pending: { items: [{ kind: 'char', charId: 'c02', stars: 0 }], total: 4 },
    ledger: [{ id: 'z', type: 'sell', amount: 300, ts: 1, note: '', account: 'wallet' }, { id: 'y', type: 'wage', amount: 700, ts: 2, note: '', account: 'bank' }] };
  const s = migrate({ schemaVersion: 2, createdAt: 1, activeProfileId: 'p1', parent: { pinHash: 'abc' }, settings: { ruleRev: RULE_REV, distanceM: 1500 }, profiles: [p2] }, 9);
  const p = s.profiles[0];
  assert.equal(s.schemaVersion, SCHEMA_VERSION);
  for (const k of Object.keys(p2)) assert.deepEqual(p[k], p2[k], k);
  assert.equal(p.withdrawRequest, null); assert.equal(p.goal, null); assert.equal(p.interestSettledAt, null); assert.deepEqual(p.coopHalves, []);
  assert.equal(s.parent.pinHash, 'abc'); assert.equal(s.settings.distanceM, 1500); assert.equal(s.settings.weeklyWithdrawLimit, 5000);
});

test('한 주는 일요일 0시에 시작', () => {
  const sun = new Date(2026, 11, 20).getTime();
  assert.equal(weekStart(sun), sun);
  assert.equal(weekStart(new Date(2026, 11, 26, 23, 59, 59).getTime()), sun);
  assert.equal(weekStart(sun - 1), new Date(2026, 11, 13).getTime());
  assert.equal(addWeeks(sun, 2), new Date(2027, 0, 3).getTime());
});

test('시뮬레이션 정리: 요청·반쪽·미션도 함께 지우고 진짜 기록은 남긴다', () => {
  const base = createInitialState(1).profiles[0];
  const p = { ...base, missions: [{ sim: true }, { sim: false }], withdrawRequest: { amount: 1, ts: 1, sim: true }, coopHalves: [{ id: 'a', sim: true }, { id: 'b' }] };
  const c = clearSimData(p, 9);
  assert.equal(c.missions.length, 1); assert.equal(c.withdrawRequest, null); assert.deepEqual(c.coopHalves.map((x) => x.id), ['b']);
  assert.deepEqual(clearSimData({ ...base, withdrawRequest: { amount: 1, ts: 1 } }, 9).withdrawRequest, { amount: 1, ts: 1 });
});

test('v3 → v4: 짝꿍 칸만 생기고 장부·도감·목표·반쪽·설정은 그대로', () => {
  const v3 = JSON.parse(serialize(createInitialState(1)));
  v3.schemaVersion = 3; v3.parent.pinHash = 'abc'; v3.settings.distanceM = 1500;
  const p3 = v3.profiles[0]; delete p3.companion;
  Object.assign(p3, { collection: { c01: 2, l01: 1 }, goal: { name: '카드', amount: 1000, createdAt: 1 }, coopHalves: [{ id: 'h' }], interestSettledAt: 5,
    ledger: [{ id: 'z', type: 'sell', amount: 300, ts: 1, note: '', account: 'wallet' }, { id: 'y', type: 'wage', amount: 700, ts: 2, note: '', account: 'bank' }] });
  const s = migrate(structuredClone(v3), 9);
  assert.equal(s.schemaVersion, SCHEMA_VERSION);
  const { companion, ...rest } = s.profiles[0];
  assert.deepEqual(rest, p3); assert.deepEqual(companion, { id: 'bipi', names: {} });
  assert.deepEqual(s.settings, v3.settings); assert.equal(s.parent.pinHash, 'abc');
  const again = parse(serialize({ ...s, profiles: [{ ...s.profiles[0], companion: { id: 'cat', names: { cat: '나비' } } }] }), 9);
  assert.deepEqual(again.profiles[0].companion, { id: 'cat', names: { cat: '나비' } });
});
