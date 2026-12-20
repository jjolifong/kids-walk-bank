import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, rollRarity, pickCharacter, rollCharacter } from '../js/core/spawn.js';
import { CHARACTER_POOL } from '../js/core/characters.js';
import { DEFAULTS } from '../js/core/defaults.js';

test('같은 시드는 같은 난수열', () => {
  const a = mulberry32(42), b = mulberry32(42);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});

test('경계값: rng=0 → common, 0.6 → rare, 0.9 → legend, 0.999 → legend', () => {
  assert.equal(rollRarity(() => 0), 'common');
  assert.equal(rollRarity(() => 0.599), 'common');
  assert.equal(rollRarity(() => 0.6), 'rare');
  assert.equal(rollRarity(() => 0.899), 'rare');
  assert.equal(rollRarity(() => 0.9), 'legend');
  assert.equal(rollRarity(() => 0.999999), 'legend');
});

test('10만 번 추첨하면 60/30/10% 근처', () => {
  const rng = mulberry32(2026); const n = 100_000; const c = { common: 0, rare: 0, legend: 0 };
  for (let i = 0; i < n; i++) c[rollRarity(rng)]++;
  assert.ok(Math.abs(c.common / n - 0.6) < 0.01, JSON.stringify(c));
  assert.ok(Math.abs(c.rare / n - 0.3) < 0.01);
  assert.ok(Math.abs(c.legend / n - 0.1) < 0.01);
});

test('확률 합이 1이 아니어도 비율로 동작 (부모 조정)', () => {
  assert.equal(rollRarity(() => 0.4, { common: 1, rare: 1, legend: 0 }), 'common');
  assert.equal(rollRarity(() => 0.6, { common: 1, rare: 1, legend: 0 }), 'rare');
});

test('확률이 전부 0이면 오류', () => {
  assert.throws(() => rollRarity(() => 0.5, { common: 0, rare: 0, legend: 0 }));
});

test('캐릭터 풀: 흔함6·희귀4·전설2, id 중복 없음, 기본 확률 합 1', () => {
  const by = (r) => CHARACTER_POOL.filter((c) => c.rarity === r).length;
  assert.deepEqual([by('common'), by('rare'), by('legend')], [6, 4, 2]);
  assert.equal(new Set(CHARACTER_POOL.map((c) => c.id)).size, CHARACTER_POOL.length);
  const sum = Object.values(DEFAULTS.rarityChances).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

test('pickCharacter는 요청한 등급에서만 고른다', () => {
  const rng = mulberry32(1);
  for (let i = 0; i < 200; i++) assert.equal(pickCharacter(rng, CHARACTER_POOL, 'legend').rarity, 'legend');
});

test('rollCharacter forceRarity(위로 보상=흔함)', () => {
  const c = rollCharacter(() => 0.99, CHARACTER_POOL, DEFAULTS.rarityChances, 'common');
  assert.equal(c.rarity, 'common');
});
