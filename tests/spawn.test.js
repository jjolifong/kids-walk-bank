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

import { chancesForStars } from '../js/core/spawn.js';

test('⭐ 등급별 확률: 없음=기본, ⭐=50/36/14, ⭐⭐=40/40/20 (각각 합 1)', () => {
  assert.deepEqual(chancesForStars(0), DEFAULTS.rarityChances);
  assert.deepEqual(chancesForStars(1), { common: 0.5, rare: 0.36, legend: 0.14 });
  assert.deepEqual(chancesForStars(2), { common: 0.4, rare: 0.4, legend: 0.2 });
  for (const s of [0, 1, 2]) assert.ok(Math.abs(Object.values(chancesForStars(s)).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test('⭐⭐는 전설이 더 자주 나온다 (10만 번 추첨)', () => {
  const rate = (stars) => { const rng = mulberry32(7); let n = 0; for (let i = 0; i < 100000; i++) if (rollRarity(rng, chancesForStars(stars)) === 'legend') n++; return n / 100000; };
  assert.ok(Math.abs(rate(0) - 0.10) < 0.01); assert.ok(Math.abs(rate(1) - 0.14) < 0.01); assert.ok(Math.abs(rate(2) - 0.20) < 0.01);
});

import { rollSlotReward, rollPouchAmount } from '../js/core/spawn.js';
import { CHARACTER_POOL as POOL } from '../js/core/characters.js';

test('돈 주머니: 금액은 100/200/300만, 비율 60/30/10', () => {
  const rng = mulberry32(11); const cnt = { 100: 0, 200: 0, 300: 0 };
  for (let i = 0; i < 100000; i++) cnt[rollPouchAmount(rng)]++;
  assert.ok(Math.abs(cnt[100] / 1e5 - 0.6) < 0.01); assert.ok(Math.abs(cnt[200] / 1e5 - 0.3) < 0.01); assert.ok(Math.abs(cnt[300] / 1e5 - 0.1) < 0.01);
});

test('칸 보상: 보물 상자는 약 15%, 끄면 0%, 확률 설정을 따른다', () => {
  const rate = (opts) => { const rng = mulberry32(5); let n = 0; for (let i = 0; i < 50000; i++) if (rollSlotReward(rng, 0, { pool: POOL, ...opts }).kind === 'pouch') n++; return n / 50000; };
  assert.ok(Math.abs(rate({}) - 0.15) < 0.01);
  assert.equal(rate({ pouchOn: false }), 0);
  assert.ok(Math.abs(rate({ pouchChancePct: 30 }) - 0.30) < 0.01);
  assert.equal(rate({ pouchChancePct: 0 }), 0);
});

test('칸 보상: 친구는 칸의 ⭐ 등급 확률을 따르고, 주머니·친구 모두 stars를 담는다', () => {
  const rng = mulberry32(9); let legend = 0, chars = 0;
  for (let i = 0; i < 100000; i++) { const r = rollSlotReward(rng, 2, { pool: POOL, pouchOn: false }); assert.equal(r.stars, 2); if (r.kind === 'char') { chars++; if (POOL.find((c) => c.id === r.charId).rarity === 'legend') legend++; } }
  assert.equal(chars, 100000); assert.ok(Math.abs(legend / chars - 0.2) < 0.01);
});

test('하루 4칸 기대 수입 시뮬레이션: ⭐ 없음 평균 400~480원, 1,000원 초과는 드묾 (가격표 50/100/300)', async () => {
  const { quoteSale } = await import('../js/core/shop.js');
  const rng = mulberry32(2026); let sum = 0, over = 0, mx = 0; const N = 40000;
  for (let i = 0; i < N; i++) {
    let pouch = 0; const chars = [];
    for (let k = 0; k < 4; k++) { const r = rollSlotReward(rng, 0, { pool: POOL }); if (r.kind === 'pouch') pouch += r.amount; else chars.push(POOL.find((c) => c.id === r.charId)); }
    const t = pouch + quoteSale(chars).total; sum += t; if (t > 1000) over++; if (t > mx) mx = t;
  }
  assert.ok(sum / N > 400 && sum / N < 480, `avg ${sum / N}`);
  assert.ok(over / N < 0.03, `over ${over / N}`);
  assert.ok(mx <= 1700, `max ${mx}`);
});
