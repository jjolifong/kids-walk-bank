import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { COMPANIONS, companionOf, chooseCompanion, renameCompanion, withName, cleanName, isCompanionOpen, lockedCompanions, meetCompanion, companionsBetween } from '../js/core/companions.js';
import { createProfile, createInitialState, migrate, clearSimData, activeProfile } from '../js/core/state.js';
import { makeBackup, readBackup } from '../js/core/backup.js';
import { levelOf } from '../js/core/level.js';

const P = createProfile('p1', '용사', '');

test('처음에는 비피, 고르면 바뀌고 다른 칸은 그대로', () => {
  const { id, name, defaultName } = companionOf(P); assert.deepEqual({ id, name, defaultName }, { id: 'bipi', name: '비피', defaultName: '비피' });
  for (const c of COMPANIONS) { const { size } = companionOf(P, c.id); assert.ok(size > 0.3 && size < 0.9, c.id); }   // 주인공보다 작다
  const q = chooseCompanion(P, 'cat');
  assert.equal(companionOf(q).name, '고양이');
  assert.deepEqual({ ...q, companion: null }, { ...P, companion: null });
  assert.equal(chooseCompanion(P, '없는친구'), P);
});

test('이상한 저장값이면 비피로', () => {
  assert.equal(companionOf({}).id, 'bipi');
  assert.equal(companionOf({ companion: { id: 'x', names: null } }).id, 'bipi');
  assert.equal(companionOf({ companion: { id: 'dog', names: { dog: 7 } } }).name, '댕댕이');
});

test('이름은 친구마다 따로 기억하고, 비우면 원래 이름', () => {
  let p = renameCompanion(P, 'dog', '  초코   쿠키  ');
  p = renameCompanion(p, 'cat', '나비');
  assert.equal(companionOf(chooseCompanion(p, 'dog')).name, '초코 쿠키');
  assert.equal(companionOf(chooseCompanion(p, 'cat')).name, '나비');
  assert.equal(companionOf(renameCompanion(p, 'dog', '   '), 'dog').name, '댕댕이');
  assert.equal([...cleanName('가나다라마바사아자차')].length, 8);
});

const walked = (km) => ({ ...P, missions: [{ runId: 1, status: 'success', distanceM: km * 1000, endedAt: 1 }] });
test('새 짝꿍은 레벨이 오르면 하나씩 열린다', () => {
  assert.deepEqual(lockedCompanions(P), ['hedgehog', 'shark', 'eagle', 'dragon']);
  assert.equal(chooseCompanion(P, 'dragon'), P);
  for (const [km, left] of [[9, 4], [10, 3], [40, 2], [140, 1], [200, 0]]) assert.equal(lockedCompanions(walked(km)).length, left, `${km}km`);
  assert.equal(companionOf(chooseCompanion(walked(10), 'hedgehog')).name, '고슴도치');
  assert.deepEqual(companionsBetween(walked(40), 2, 5).map((c) => c.id), ['hedgehog', 'shark']); assert.equal(levelOf(walked(40)).level, 5);
});

test('보물 상자에서 만나면 레벨이 낮아도 열리고, 시험으로 만난 짝꿍은 지우면 다시 잠긴다', () => {
  let p = meetCompanion(P, { id: 'dragon', ts: 5 }); assert.ok(isCompanionOpen(p, 'dragon')); assert.equal(meetCompanion(p, { id: 'dragon', ts: 6 }), p);
  assert.deepEqual(companionsBetween(p, 7, 8), []); assert.equal(companionOf(chooseCompanion(p, 'dragon')).id, 'dragon');
  p = chooseCompanion(meetCompanion(p, { id: 'shark', ts: 7, sim: true }), 'shark'); assert.equal(companionOf(p).id, 'shark');
  p = clearSimData(p, 9); assert.deepEqual(p.buddies.map((x) => x.id), ['dragon']); assert.equal(companionOf(p).id, 'bipi'); assert.equal(companionOf(p, 'shark').name, '상어');
});

test('v8 → v9: 다른 기록은 그대로. 백업에도 만난 짝꿍과 안 연 상자가 남는다', () => {
  const s = createInitialState(1); s.profiles[0].collection = { c01: 2 }; const v8 = structuredClone({ ...s, schemaVersion: 8 }); delete v8.profiles[0].buddies;
  const out = migrate(structuredClone(v8), 2); const { buddies, ...rest } = out.profiles[0];
  assert.equal(out.schemaVersion, 9); assert.deepEqual(buddies, []); assert.deepEqual(rest, v8.profiles[0]);
  s.profiles[0].buddies = [{ id: 'eagle', ts: 3 }];
  s.profiles[0].pending = { items: [{ kind: 'pouch', amount: 50, buddy: 'shark', stars: 0, slot: 1 }, { kind: 'pouch', charId: 'c01', stars: 0, slot: 2 }], total: 4 };
  const read = () => activeProfile(readBackup(makeBackup(s, 2), createInitialState(1), 3).state);
  assert.deepEqual(read(), s.profiles[0]);
  s.profiles[0].buddies = [{ id: 'nope', ts: 3 }]; assert.throws(read, /broken/);
});

test('받침에 맞는 말: 랑 / 이랑', () => {
  assert.equal(withName('비피'), '비피랑'); assert.equal(withName('펭귄'), '펭귄이랑'); assert.equal(withName('Max'), 'Max랑');
});

test('모든 짝꿍의 동작 그림이 저장소에 있다', () => {
  for (const c of COMPANIONS.filter((x) => x.id !== 'bipi')) for (const pose of ['stand', 'walk', 'pass', 'run', 'tuck', 'cheer']) assert.ok(existsSync(`assets/companions/${c.id}-${pose}.svg`), `${c.id}-${pose}`);
});
