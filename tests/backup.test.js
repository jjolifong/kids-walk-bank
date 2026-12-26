import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, updateActiveProfile, serialize } from '../js/core/state.js';
import { makeEntry, deposit } from '../js/core/ledger.js';
import { requestWithdraw, settleInterest } from '../js/core/bank.js';
import { makeBackup, backupFileName, readBackup, summarize } from '../js/core/backup.js';

const NOW = new Date(2026, 11, 22, 12).getTime();
function fullState() {
  let s = createInitialState(1);
  s = { ...s, parent: { pinHash: 'my-hash' }, settings: { ...s.settings, distanceM: 1500, weeklyWithdrawLimit: 3000 } };
  return updateActiveProfile(s, (p) => {
    let q = { ...p, collection: { c01: 2, l01: 1 }, missions: [{ status: 'success', endedAt: 5, slotStars: [1] }], goal: { name: '카드', amount: 5000, createdAt: 3 },
      pending: { items: [{ kind: 'pouch', amount: 100, stars: 0 }, { kind: 'char', charId: 'r01', stars: 1 }], total: 4 },
      ledger: deposit([makeEntry({ type: 'sell', amount: 9000, ts: 1 })], 7000, 2) };
    q = settleInterest(q, NOW, s.settings).profile;
    return requestWithdraw(q, 1000, NOW, 3000);
  });
}

test('백업 → 초기화 → 복원하면 PIN을 뺀 모든 상태가 같다', () => {
  const before = fullState();
  const text = makeBackup(before, NOW);
  assert.ok(!text.includes('my-hash') && !text.includes('pinHash'));
  const fresh = { ...createInitialState(NOW), parent: { pinHash: 'new-hash' } };
  const { state, exportedAt } = readBackup(text, fresh, NOW);
  assert.equal(exportedAt, NOW);
  assert.equal(state.parent.pinHash, 'new-hash');
  assert.deepEqual({ ...state, parent: null }, { ...JSON.parse(serialize(before)), parent: null });
  assert.deepEqual(summarize(state), { name: '용사', wallet: 2000, bank: 7000, friends: 3, missions: 1 });
});

test('예전 구조(v2) 백업도 복원된다', () => {
  const p = { id: 'p1', name: 'a', avatar: 'x', collection: {}, missions: [], pending: null, ledger: [{ id: 'a', type: 'wage', amount: 300, ts: 1, note: '', account: 'bank' }] };
  const text = JSON.stringify({ app: 'dragon-radar-bank', kind: 'backup', exportedAt: 1, state: { schemaVersion: 2, activeProfileId: 'p1', profiles: [p] } });
  const { state } = readBackup(text, createInitialState(1), NOW);
  assert.equal(state.schemaVersion, 7); assert.equal(summarize(state).bank, 300);
});

test('다른 파일·새 버전·망가진 백업은 거부한다', () => {
  const cur = createInitialState(1);
  for (const bad of ['', 'hello', 'null', '[]', '{}', serialize(cur)]) assert.throws(() => readBackup(bad, cur, NOW), /not-backup/);
  const edit = (fn) => { const f = JSON.parse(makeBackup(fullState(), NOW)); fn(f.state); return JSON.stringify(f); };
  assert.throws(() => readBackup(edit((s) => { s.schemaVersion = 99; }), cur, NOW), /newer/);
  const broken = [
    (s) => { delete s.schemaVersion; }, (s) => { s.profiles = []; }, (s) => { s.profiles = 'x'; }, (s) => { s.profiles = [null]; },
    (s) => { s.profiles[0].ledger[0].amount = '9000'; }, (s) => { s.profiles[0].ledger[0].account = 'safe'; }, (s) => { s.profiles[0].ledger = {}; },
    (s) => { s.profiles[0].collection = { zzz: 1 }; }, (s) => { s.profiles[0].pending.items[1].charId = 'nope'; },
    (s) => { s.profiles[0].withdrawRequest.amount = -5; }, (s) => { s.profiles[0].coopHalves = null; },
  ];
  broken.forEach((fn, i) => assert.throws(() => readBackup(edit(fn), cur, NOW), /broken/, `case ${i}`));
});

test('파일 이름에 날짜', () => assert.equal(backupFileName(NOW), '용돈은행_백업_2026-12-22.json'));
