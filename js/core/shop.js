// 상점: 판매 견적(묶음 보너스)·검증·도감 반영 (순수 함수)
import { DEFAULTS } from './defaults.js';
import { CHARACTER_POOL } from './characters.js';

const RARITIES = ['common', 'rare', 'legend'];

// selection = { 캐릭터id: 수량 } → 캐릭터 객체 배열(중복 포함)
export function expandSelection(selection, pool = CHARACTER_POOL) {
  const out = [];
  for (const [id, n] of Object.entries(selection)) {
    const c = pool.find((x) => x.id === id);
    if (!c) throw new Error('unknown character: ' + id);
    for (let i = 0; i < n; i++) out.push(c);
  }
  return out;
}

/**
 * 견적. 한 벌 세트(흔함+희귀+전설 각 1마리)를 먼저 묶고, 남은 것 중 같은 등급 3마리씩 묶는다.
 * 덤은 한 묶음마다 정해진 금액(원)이고 등급과 상관없다.
 * 반환: { base, bonuses: [{ type: 'fullSet'|'sameRarity', times, amount }], bonusTotal, total }
 */
export function quoteSale(chars, econ = DEFAULTS.economy) {
  const price = econ.sellPrice;
  const cnt = { common: 0, rare: 0, legend: 0 };
  for (const c of chars) cnt[c.rarity]++;
  const base = RARITIES.reduce((s, r) => s + cnt[r] * price[r], 0);
  const bonuses = [];

  const sets = Math.min(cnt.common, cnt.rare, cnt.legend);
  if (sets > 0) {
    bonuses.push({ type: 'fullSet', times: sets, amount: sets * econ.bundleBonus.fullSet });
    for (const r of RARITIES) cnt[r] -= sets;
  }
  const k = econ.bundleBonus.sameRarityCount;
  const groups = RARITIES.reduce((s, r) => s + Math.floor(cnt[r] / k), 0);
  if (groups > 0) bonuses.push({ type: 'sameRarity', times: groups, amount: groups * econ.bundleBonus.sameRarity });

  const bonusTotal = bonuses.reduce((s, b) => s + b.amount, 0);
  return { base, bonuses, bonusTotal, total: base + bonusTotal };
}

// 가진 수량 안에서 고른 것인가
export function validateSelection(collection, selection) {
  let total = 0;
  for (const [id, n] of Object.entries(selection)) {
    if (!Number.isInteger(n) || n < 0) return { ok: false, reason: 'bad-count' };
    if (n > (collection[id] || 0)) return { ok: false, reason: 'not-owned' };
    total += n;
  }
  return total > 0 ? { ok: true } : { ok: false, reason: 'empty' };
}

// 판 뒤의 도감(보유 수량). 0이 되면 항목을 지운다 → 도감에서 실루엣으로 돌아감.
export function applySale(collection, selection) {
  const next = { ...collection };
  for (const [id, n] of Object.entries(selection)) {
    if (!n) continue;
    const left = (next[id] || 0) - n;
    if (left > 0) next[id] = left; else delete next[id];
  }
  return next;
}

// 판매로 도감에서 사라지게 될 캐릭터 id들 (마지막 한 마리를 파는 경우)
export function vanishing(collection, selection) {
  return Object.entries(selection).filter(([id, n]) => n > 0 && n >= (collection[id] || 0)).map(([id]) => id);
}
