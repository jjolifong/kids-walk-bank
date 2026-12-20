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
