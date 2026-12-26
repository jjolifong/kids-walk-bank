import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfile, createInitialState, migrate, activeProfile } from '../js/core/state.js';
import { makeBackup, readBackup } from '../js/core/backup.js';
import { deposit, makeEntry, balance } from '../js/core/ledger.js';
import { peakBank, levelOf } from '../js/core/level.js';
import { DEFAULTS } from '../js/core/defaults.js';
import { lookOf, choosePart, renameProfile, defaultLook, giftsAt } from '../js/core/look.js';

const P = createProfile('p1', '용사', '');
const saved = (n) => (n ? deposit([makeEntry({ type: 'sell', amount: n, ts: 1 })], n, 2) : []);
const rich = (n) => ({ ...P, ledger: saved(n) });
const spend = (ledger, n) => [...ledger, makeEntry({ type: 'withdraw', amount: -n, ts: 3 })];

test('레벨: 경계 금액에서 오른다', () => {
  DEFAULTS.levels.forEach((l, i) => {
    assert.equal(levelOf(saved(l.need)).level, i + 1); assert.equal(levelOf(saved(l.need)).title, l.title);
    if (i) assert.equal(levelOf(saved(l.need - 1)).level, i);
  });
  assert.equal(levelOf(saved(50000)).next, null);
});

test('레벨: 지갑 돈은 세지 않고, 출금해도 내려가지 않는다', () => {
  assert.equal(levelOf([makeEntry({ type: 'sell', amount: 9000, ts: 1 })]).level, 1);
  const l = spend(saved(6000), 5000);
  assert.equal(balance(l, 'bank'), 1000); assert.equal(peakBank(l), 6000);
  const v = levelOf(l);
  assert.equal(v.level, 4); assert.deepEqual(v.next, { level: 5, title: '수호자', need: 10000, left: 9000 }); assert.equal(v.pct, 10);
});

test('레벨: 넣었다 뺐다 해도 오르지 않는다', () => {
  let l = saved(1000);
  for (let i = 0; i < 5; i += 1) { l = spend(l, 1000); l = deposit([...l, makeEntry({ type: 'sell', amount: 1000, ts: 4 })], 1000, 5); }
  assert.equal(levelOf(l).level, 2);
});

test('꾸미기: 고른 칸만 바뀌고 모르는 값은 무시한다', () => {
  assert.deepEqual(lookOf(P), defaultLook());
  const q = choosePart(P, 'outfit', 'robot');
  assert.deepEqual(lookOf(q), { ...defaultLook(), outfit: 'robot' });
  assert.deepEqual({ ...q, look: 0 }, { ...P, look: 0 });
  assert.equal(choosePart(P, 'outfit', 'x'), P); assert.equal(choosePart(P, 'x', 'robot'), P);
  assert.deepEqual(lookOf({ ledger: [], look: { hair: 7, hat: 'x' } }), defaultLook());
  assert.deepEqual(lookOf({ ledger: [] }), defaultLook());
});

test('선물은 레벨이 되어야 쓸 수 있다', () => {
  assert.equal(choosePart(rich(5999), 'back', 'cape').look.back, 'none');
  const caped = choosePart(rich(6000), 'back', 'cape');
  assert.equal(lookOf(caped).back, 'cape');
  assert.equal(lookOf({ ...caped, ledger: spend(caped.ledger, 6000) }).back, 'cape');
  assert.equal(lookOf({ ...caped, ledger: [] }).back, 'none');
  assert.equal(lookOf(choosePart(rich(20000), 'hat', 'crown')).hat, 'crown');
  assert.deepEqual(giftsAt(4).map((o) => o.id), ['cape']); assert.deepEqual(giftsAt(6).map((o) => o.id), ['crown']);
});

test('내 이름: 다듬고 8글자까지, 비우면 용사', () => {
  assert.equal(renameProfile(P, '  번개   대장 ').name, '번개 대장');
  assert.equal(renameProfile(P, '가나다라마바사아자').name.length, 8);
  assert.equal(renameProfile(P, '  ').name, '용사');
});

test('v4 → v5: 돈·도감·동행 이름은 그대로, 모습 칸만 생긴다', () => {
  const s = createInitialState(1); const p = activeProfile(s); delete p.look;
  Object.assign(p, { ledger: saved(7000), collection: { [Object.keys({ x: 1 })[0]]: 2 }, companion: { id: 'dog', names: { dog: '초코' } } });
  const v4 = structuredClone({ ...s, schemaVersion: 4, parent: { pinHash: 'abc' } });
  const out = migrate(v4, 9); const { look, ...rest } = activeProfile(out);
  assert.equal(out.schemaVersion, 7); assert.deepEqual(look, defaultLook()); assert.deepEqual(rest, v4.profiles[0]); assert.equal(out.parent.pinHash, 'abc');
});

test('백업했다가 되돌려도 이름과 모습이 남는다', () => {
  const s = createInitialState(1);
  s.profiles = [choosePart(renameProfile(s.profiles[0], '번개'), 'outfit', 'hero')];
  const back = activeProfile(readBackup(makeBackup(s, 2), createInitialState(1), 3).state);
  assert.equal(back.name, '번개'); assert.equal(lookOf(back).outfit, 'hero');
});
