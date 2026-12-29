import test from 'node:test';
import assert from 'node:assert/strict';
import { missionExpectation, recordStats, monthlyBudget } from '../js/core/budget.js';
import { DEFAULTS, defaultSettings } from '../js/core/defaults.js';
import { mulberry32, rollSlotReward, chancesForStars } from '../js/core/spawn.js';
import { CHARACTER_POOL } from '../js/core/characters.js';
import { quoteSale } from '../js/core/shop.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test('한 칸 기대값은 손계산과 같다', () => {
  // 0.9 × (0.6×50 + 0.3×70 + 0.1×120) + 0.1 × (친구 0.3 × 82.5 + 돈 0.7 × 75) = 64.425
  near(missionExpectation({ slots: 1, chances: DEFAULTS.rarityChances, pouchOn: true, pouchChancePct: 10 }), 64.425, 1e-9);
  near(missionExpectation({ slots: 1, chances: DEFAULTS.rarityChances, pouchOn: false, pouchChancePct: 10 }), 63, 1e-9);
});

test('4칸 기대값은 실제 추첨을 10만 번 돌린 평균과 같다(묶음 보너스 포함)', () => {
  for (const stars of [0, 1, 2]) {
    const rng = mulberry32(7 + stars); const N = 100000; let sum = 0;
    for (let i = 0; i < N; i++) {
      const items = Array.from({ length: 4 }, () => rollSlotReward(rng, stars, { pool: CHARACTER_POOL, pouchChancePct: 10 }));
      sum += items.reduce((s, x) => s + (x.amount || 0), 0) + quoteSale(items.filter((x) => x.charId).map((x) => CHARACTER_POOL.find((c) => c.id === x.charId))).total;
    }
    near(missionExpectation({ slots: 4, chances: chancesForStars(stars), pouchOn: true, pouchChancePct: 10 }), sum / N, 4);
  }
});

const now = new Date(2026, 11, 22, 18).getTime();
const win = (daysAgo, extra = {}) => ({ status: 'success', endedAt: new Date(2026, 11, 22 - daysAgo, 17).getTime(), slotStars: [0, 0, 1, 2], ...extra });

test('기록이 없거나 짧으면 75% 가정', () => {
  assert.deepEqual(recordStats([], now, 1), { fromRecord: false, days: 0, starShare: [1, 0, 0], successRate: 0.75 });
  assert.equal(recordStats([win(6)], now, 1).successRate, 0.75);
});

test('성공률: 걷지 않은 날도 세고, 오늘·시뮬레이션·오래된 기록은 뺀다', () => {
  const s = recordStats([win(10), win(8), win(3), win(1), win(1), win(0), win(2, { sim: true }), win(60)], now, 1);
  assert.equal(s.days, 10); assert.equal(s.successRate, 0.5); assert.equal(s.fromRecord, true);
  assert.deepEqual(s.starShare, [0.5, 0.25, 0.25]);
  assert.equal(recordStats([win(10), win(8), win(3), win(1), win(1)], now, 2).successRate, 0.25);
});

test('월 예상 = 미션 기대값 × 횟수 × 성공률 × 30 + 이자, 아이 수만큼', () => {
  const settings = defaultSettings();
  const stats = { starShare: [1, 0, 0], successRate: 0.75 };
  const b = monthlyBudget({ settings, slots: 4, stats, bankBalance: 7000, children: 2 });
  near(b.earn, b.byStars[0] * 0.75 * 30, 1e-6);
  near(b.interest, 140 * 30 / 7, 1e-6);
  near(b.total, 2 * (b.earn + b.interest), 1e-6);
  assert.ok(b.byStars[0] < b.byStars[1] && b.byStars[1] < b.byStars[2]);
});
