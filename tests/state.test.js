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
  assert.equal(s.settings.preset, 'normal');
});

test('더 새로운 버전·버전 없음은 예외 (데이터를 덮어쓰지 않도록 호출측이 처리)', () => {
  assert.throws(() => migrate({ schemaVersion: SCHEMA_VERSION + 1 }, 1));
  assert.throws(() => migrate({ profiles: [] }, 1));
});

test('null이면 새 상태', () => assert.equal(migrate(null, 1).schemaVersion, SCHEMA_VERSION));

test('오늘 미션 횟수: 시뮬레이션·다른 날은 제외', () => {
  const now = new Date(2026, 11, 20, 12).getTime();
  const yesterday = new Date(2026, 11, 19, 12).getTime();
  const p = { missions: [{ endedAt: now }, { endedAt: now, sim: true }, { endedAt: yesterday }, { endedAt: now + 1000 }] };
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
  assert.equal(s.schemaVersion, 2);
  const p = s.profiles[0];
  assert.equal(balance(p.ledger, 'bank'), 600);
  assert.equal(balance(p.ledger, 'wallet'), 0);
  assert.deepEqual(p.collection, { c01: 2 });
  assert.equal(p.ledger[1].sim, true);
  assert.equal(s.parent.pinHash, 'abc');
  assert.equal(s.settings.preset, 'hard');
});

test('v2 상태는 다시 마이그레이션해도 그대로(멱등)', () => {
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
