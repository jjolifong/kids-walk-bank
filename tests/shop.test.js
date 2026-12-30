import test from 'node:test';
import assert from 'node:assert/strict';
import { expandSelection, quoteSale, validateSelection, applySale, vanishing } from '../js/core/shop.js';
import { DEFAULTS } from '../js/core/defaults.js';

// 묶음 보너스 계산은 가격표와 무관하므로 계산이 쉬운 고정 가격표(50/150/500, 세트 350원·같은 등급 30원)로 검증한다.
const FIXED = { ...DEFAULTS.economy, sellPrice: { common: 50, rare: 150, legend: 500 }, bundleBonus: { fullSet: 350, sameRarity: 30, sameRarityCount: 3 } };
const q = (sel) => quoteSale(expandSelection(sel), FIXED);
// c01 흔함 50, r01 희귀 150, l01 전설 500

test('현재 기본 가격표는 60/70/90, 세트 +40원·같은 등급 +20원', () => {
  assert.deepEqual({ ...DEFAULTS.economy.sellPrice }, { common: 60, rare: 70, legend: 90 });
  assert.equal(quoteSale(expandSelection({ l01: 1 })).total, 90);
  assert.equal(quoteSale(expandSelection({ c01: 1, r01: 1, l01: 1 })).total, 260);
  for (const id of ['c01', 'r01', 'l01']) assert.equal(quoteSale(expandSelection({ [id]: 3 })).bonusTotal, 20);   // 흔한 친구도 덤은 똑같다
});

test('하루 4마리 최대 판매액은 380원 (전설 4마리 + 같은 등급 묶음 보너스)', () => {
  const chars = expandSelection({ l01: 2, l02: 2 });
  assert.equal(quoteSale(chars).total, 380);
});

test('한 마리: 보너스 없음', () => {
  assert.deepEqual(q({ c01: 1 }), { base: 50, bonuses: [], bonusTotal: 0, total: 50 });
  assert.equal(q({ l01: 1 }).total, 500);
});

test('서로 다른 흔함 3마리 = 같은 등급 묶음 +30원 (150 → 180)', () => {
  const r = q({ c01: 1, c02: 1, c03: 1 });
  assert.equal(r.base, 150); assert.equal(r.bonusTotal, 30); assert.equal(r.total, 180);
  assert.deepEqual(r.bonuses, [{ type: 'sameRarity', times: 1, amount: 30 }]);
});

test('같은 캐릭터 3마리도 같은 등급 묶음', () => assert.equal(q({ c01: 3 }).total, 180));

test('2마리는 보너스 없음', () => assert.equal(q({ c01: 2 }).bonusTotal, 0));

test('한 벌 세트(흔함+희귀+전설) = +350원 (700 → 1050)', () => {
  const r = q({ c01: 1, r01: 1, l01: 1 });
  assert.equal(r.base, 700); assert.equal(r.bonusTotal, 350); assert.equal(r.total, 1050);
  assert.deepEqual(r.bonuses.map((b) => b.type), ['fullSet']);
});

test('한 벌 세트가 먼저, 남은 것으로 같은 등급 묶음: 흔함4+희귀1+전설1', () => {
  // 세트 1벌(350) + 남은 흔함 3마리(30)
  const r = q({ c01: 2, c02: 2, r01: 1, l01: 1 });
  assert.equal(r.base, 4 * 50 + 150 + 500);
  assert.equal(r.bonusTotal, 380);
  assert.deepEqual(r.bonuses.map((b) => b.type), ['fullSet', 'sameRarity']);
});

test('세트 2벌 + 남는 것 없음', () => {
  const r = q({ c01: 2, r01: 2, l01: 1, l02: 1 });
  assert.equal(r.bonusTotal, 700);
  assert.equal(r.total, 1400 + 700);
});

test('같은 등급 두 묶음은 덤도 두 번', () => assert.equal(q({ c01: 3, r01: 1, r02: 1, r03: 1 }).bonusTotal, 60));

test('빈 선택은 0원', () => assert.equal(quoteSale([]).total, 0));

test('알 수 없는 캐릭터는 예외', () => assert.throws(() => expandSelection({ zzz: 1 })));

test('검증: 가진 수량 초과·음수·빈 선택은 거부', () => {
  const col = { c01: 2 };
  assert.equal(validateSelection(col, { c01: 2 }).ok, true);
  assert.equal(validateSelection(col, { c01: 3 }).reason, 'not-owned');
  assert.equal(validateSelection(col, { c02: 1 }).reason, 'not-owned');
  assert.equal(validateSelection(col, { c01: -1 }).reason, 'bad-count');
  assert.equal(validateSelection(col, { c01: 0 }).reason, 'empty');
});

test('판매 후 도감: 수량 감소, 0이면 항목 삭제(실루엣), 원본 불변', () => {
  const col = Object.freeze({ c01: 2, r01: 1 });
  const next = applySale(col, { c01: 1, r01: 1 });
  assert.deepEqual(next, { c01: 1 });
});

test('마지막 한 마리를 파는 캐릭터만 사라짐 목록에 나온다', () => {
  assert.deepEqual(vanishing({ c01: 2, r01: 1 }, { c01: 1, r01: 1 }), ['r01']);
  assert.deepEqual(vanishing({ c01: 2 }, { c01: 2 }), ['c01']);
});
