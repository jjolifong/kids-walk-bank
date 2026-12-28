import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { COMPANIONS, companionOf, chooseCompanion, renameCompanion, withName, cleanName } from '../js/core/companions.js';
import { createProfile } from '../js/core/state.js';

const P = createProfile('p1', '용사', '');

test('처음에는 비피, 고르면 바뀌고 다른 칸은 그대로', () => {
  assert.deepEqual(companionOf(P), { id: 'bipi', name: '비피', defaultName: '비피' });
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

test('받침에 맞는 말: 랑 / 이랑', () => {
  assert.equal(withName('비피'), '비피랑'); assert.equal(withName('펭귄'), '펭귄이랑'); assert.equal(withName('Max'), 'Max랑');
});

test('모든 짝꿍의 동작 그림이 저장소에 있다', () => {
  for (const c of COMPANIONS.filter((x) => x.id !== 'bipi')) for (const pose of ['stand', 'walk', 'pass', 'run', 'tuck', 'cheer']) assert.ok(existsSync(`assets/companions/${c.id}-${pose}.svg`), `${c.id}-${pose}`);
});
