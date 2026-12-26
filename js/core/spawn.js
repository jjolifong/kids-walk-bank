// 등급 추첨 · 캐릭터 고르기 (순수 함수). 난수는 rng() → [0,1) 를 인자로 받는다.
import { DEFAULTS } from './defaults.js';

// 시드 가능한 난수 생성기 (테스트·재현용)
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ORDER = ['common', 'rare', 'legend'];

export function rollRarity(rng, chances = DEFAULTS.rarityChances) {
  // 부동소수 합 오차(0.6+0.3+0.1 ≠ 1) 제거
  const total = Math.round(ORDER.reduce((s, k) => s + (chances[k] || 0), 0) * 1e9) / 1e9;
  if (!(total > 0)) throw new Error('rarity chances must sum > 0');
  let r = rng() * total;
  for (const k of ORDER) {
    r -= chances[k] || 0;
    if (r < 0) return k;
  }
  return ORDER[ORDER.length - 1];
}

export function pickCharacter(rng, pool, rarity) {
  const list = pool.filter((c) => c.rarity === rarity);
  if (!list.length) throw new Error('no character for rarity ' + rarity);
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

// 한 번에 추첨: 등급 → 캐릭터. forceRarity로 등급 고정(위로 보상 = 흔함).
export function rollCharacter(rng, pool, chances = DEFAULTS.rarityChances, forceRarity = null) {
  const rarity = forceRarity || rollRarity(rng, chances);
  return pickCharacter(rng, pool, rarity);
}

// 속도 ⭐ 등급에 따른 등급 확률. 해당 없으면 기본 확률.
export function chancesForStars(stars, tiers = DEFAULTS.speedTiers, base = DEFAULTS.rarityChances) {
  const t = tiers.find((x) => x.stars === stars);
  return t ? t.chances : base;
}

// 보물 상자 속 돈: table = [{ amount, weight }]
export function rollPouchAmount(rng, table = DEFAULTS.economy.pouch.amounts) {
  const total = table.reduce((a, t) => a + t.weight, 0);
  let x = rng() * total;
  for (const t of table) { x -= t.weight; if (x < 0) return t.amount; }
  return table.at(-1).amount;
}

/**
 * 칸 하나의 보상을 뽑는다. 보물 상자(켜져 있고 chancePct 확률) 또는 친구(칸의 ⭐ 등급에 따른 등급 확률).
 * keysOn이면 상자의 일부에 돈 대신 황금열쇠와 동전이 든다. moneyOn이 거짓(이번 주에 다 벌었음)이면 돈만 든 상자는 나오지 않고 열쇠 상자만 제 확률대로 나온다.
 * 반환: { kind: 'pouch', amount, key?, stars } | { kind: 'char', charId, stars }
 */
export function rollSlotReward(rng, stars, { pool, pouchOn = true, pouchChancePct = DEFAULTS.economy.pouch.chancePct, keysOn = false, moneyOn = true } = {}) {
  if (pouchOn && rng() * 100 < pouchChancePct) {
    const { keyShare, keyCoins } = DEFAULTS.economy.pouch;
    if (keysOn && rng() < keyShare) return { kind: 'pouch', amount: keyCoins, key: true, stars };
    if (moneyOn) return { kind: 'pouch', amount: rollPouchAmount(rng), stars };
  }
  const ch = rollCharacter(rng, pool, chancesForStars(stars));
  return { kind: 'char', charId: ch.id, stars };
}
