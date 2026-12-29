import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfile, createInitialState, migrate, activeProfile } from '../js/core/state.js';
import { makeBackup, readBackup } from '../js/core/backup.js';
import { deposit, makeEntry } from '../js/core/ledger.js';
import { levelOf, levelBefore, totalWalkedM, moneyLevel } from '../js/core/level.js';
import { DEFAULTS } from '../js/core/defaults.js';
import { lookOf, choosePart, renameProfile, defaultLook, giftsAt } from '../js/core/look.js';

const P = createProfile('p1', '용사', '');
const saved = (n) => (n ? deposit([makeEntry({ type: 'sell', amount: n, ts: 1 })], n, 2) : []);
const days = (n) => Array.from({ length: n }, (_, i) => ({ runId: i + 1, endedAt: i + 1, status: 'success', distanceM: 2000, slots: 4, walkedM: 2000 }));
const walked = (m) => ({ ...P, missions: m ? [{ runId: 1, status: 'success', distanceM: m }] : [] });
const spend = (ledger, n) => [...ledger, makeEntry({ type: 'withdraw', amount: -n, ts: 3 })];

test('레벨: 걸은 거리의 경계에서 오른다', () => {
  DEFAULTS.levels.forEach((l, i) => {
    assert.equal(levelOf(walked(l.needM)).level, i + 1); assert.equal(levelOf(walked(l.needM)).title, l.title);
    if (i) assert.equal(levelOf(walked(l.needM - 1)).level, i);
  });
  assert.equal(levelOf(walked(200000)).next, null); assert.equal(levelOf(walked(900000)).level, 8);
});

test('레벨: 하루 2km면 2·5·10·20·40·70·100일째에 오르고, 돈은 상관없다', () => {
  [2, 5, 10, 20, 40, 70, 100].forEach((d, i) => { assert.equal(levelOf({ ...P, missions: days(d) }).level, i + 2); assert.equal(levelOf({ ...P, missions: days(d - 1) }).level, i + 1); });
  assert.equal(levelOf({ ...P, ledger: saved(50000) }).level, 1);
  const v = levelOf({ ...P, missions: days(11) });
  assert.equal(v.level, 4); assert.deepEqual(v.next, { level: 5, title: '수호자', needM: 40000, leftM: 18000 }); assert.equal(v.pct, 55);
});

test('걸은 거리: 쉬다 만 날은 채운 칸까지, 예전 기록은 칸 수로, 시뮬레이션·실패는 0', () => {
  assert.equal(totalWalkedM([{ status: 'partial', distanceM: 1200, slots: 1, walkedM: 600 }]), 600);
  assert.equal(totalWalkedM([{ status: 'partial', distanceM: 2000, slots: 3 }, { status: 'partial', distanceM: 400, slots: 1 }]), 1900);
  assert.equal(totalWalkedM([{ status: 'success', distanceM: 2000, sim: true }, { status: 'failed', distanceM: 2000, slotStars: [] }]), 0);
  assert.equal(levelBefore({ ...P, missions: days(5) }, 5), 2); assert.equal(levelOf({ ...P, missions: days(5) }).level, 3);
});

test('v7 → v8: 돈으로 오른 레벨은 내려가지 않고, 돈·도감·기록은 그대로', () => {
  const s = createInitialState(1); const p = activeProfile(s); delete p.levelFloor;
  Object.assign(p, { ledger: spend(saved(6000), 5000), collection: { c01: 2 }, missions: days(3), look: { ...p.look, back: 'cape' } });
  const v7 = structuredClone({ ...s, schemaVersion: 7, parent: { pinHash: 'abc' } });
  const out = migrate(v7, 9); const { levelFloor, ...rest } = activeProfile(out);
  assert.equal(out.schemaVersion, 8); assert.equal(levelFloor, 4); assert.deepEqual(rest, v7.profiles[0]); assert.equal(out.parent.pinHash, 'abc');
  const v = levelOf(activeProfile(out));
  assert.equal(v.level, 4); assert.equal(v.next.leftM, 34000); assert.equal(lookOf(activeProfile(out)).back, 'cape');
  assert.equal(moneyLevel([{ account: 'bank', amount: 9000, sim: true }, { account: 'wallet', amount: 9000 }]), 1);
  assert.equal(activeProfile(readBackup(makeBackup(out, 2), createInitialState(1), 3).state).levelFloor, 4);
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
  assert.equal(choosePart(walked(19999), 'back', 'cape').look.back, 'none');
  const caped = choosePart(walked(20000), 'back', 'cape');
  assert.equal(lookOf(caped).back, 'cape');
  assert.equal(lookOf({ ...caped, missions: [] }).back, 'none');
  assert.equal(lookOf(choosePart(walked(80000), 'hat', 'crown')).hat, 'crown');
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
  assert.equal(out.schemaVersion, 8); assert.deepEqual(look, defaultLook()); assert.deepEqual(rest, v4.profiles[0]); assert.equal(out.parent.pinHash, 'abc');
});

test('백업했다가 되돌려도 이름과 모습이 남는다', () => {
  const s = createInitialState(1);
  s.profiles = [choosePart(renameProfile(s.profiles[0], '번개'), 'outfit', 'hero')];
  const back = activeProfile(readBackup(makeBackup(s, 2), createInitialState(1), 3).state);
  assert.equal(back.name, '번개'); assert.equal(lookOf(back).outfit, 'hero');
});
