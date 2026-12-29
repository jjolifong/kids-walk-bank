// 예산 시뮬레이터: 지금 설정으로 한 달에 나갈 용돈을 예상한다 (순수 함수, 계획서 5.5)
import { DEFAULTS } from './defaults.js';
import { chancesForStars } from './spawn.js';
import { quoteSale } from './shop.js';
import { interestFor } from './bank.js';
import { dateKey } from './state.js';
import { finishBonusFor } from './earnings.js';

const pouchAverage = (table) => table.reduce((s, t) => s + t.amount * t.weight, 0) / table.reduce((s, t) => s + t.weight, 0);
const factorial = (n) => (n <= 1 ? 1 : n * factorial(n - 1));

/**
 * 미션 한 번의 기대 수입(원). 그날 얻은 친구를 한꺼번에 모두 판다고 보고 묶음 보너스까지
 * 모든 경우(흔함·희귀·전설·보물 상자 개수 조합)를 더해 정확히 계산한다.
 */
export function missionExpectation({ slots, chances, pouchOn, pouchChancePct, keysOn = false, buddiesLeft = false, econ = DEFAULTS.economy }) {
  const pouch = pouchOn ? pouchChancePct / 100 : 0;
  const box = econ.pouch;
  const buddy = buddiesLeft ? box.buddyShare : 0; const friend = box.friendShare + box.buddyShare - buddy;   // 짝꿍이 다 열렸으면 친구가 대신 나온다
  const few = buddy + (keysOn ? box.keyShare : 0);  // 열쇠나 짝꿍이 든 상자는 돈이 적다
  const pr = Object.fromEntries(['common', 'rare', 'legend'].map((k) => [k, (1 - pouch) * chances[k] + pouch * friend * box.friendChances[k]]));
  const noFriend = pouch * (1 - friend);
  let sum = slots * pouch * (few * box.keyCoins + (1 - friend - few) * pouchAverage(box.amounts));
  for (let c = 0; c <= slots; c++) for (let r = 0; c + r <= slots; r++) for (let l = 0; c + r + l <= slots; l++) {
    const p = slots - c - r - l;
    const ways = factorial(slots) / (factorial(c) * factorial(r) * factorial(l) * factorial(p));
    const prob = ways * pr.common ** c * pr.rare ** r * pr.legend ** l * noFriend ** p;
    if (!prob) continue;
    const chars = [['common', c], ['rare', r], ['legend', l]].flatMap(([rarity, n]) => Array.from({ length: n }, () => ({ rarity })));
    sum += prob * quoteSale(chars, econ).total;
  }
  return sum;
}

/**
 * 실제 기록(시뮬레이션 제외)에서 성공률과 ⭐ 비율을 구한다. 오늘은 아직 끝나지 않아 뺀다.
 * 성공률 = 성공한 횟수 ÷ (지난 날 수 × 하루 횟수). 걷지 않은 날도 실패로 센다.
 * 기록이 minDays보다 짧으면 성공률은 가정값을 쓴다.
 */
export function recordStats(missions, nowMs, dailyLimit, cfg = DEFAULTS.budget) {
  const d = new Date(nowMs);
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const windowStart = new Date(d.getFullYear(), d.getMonth(), d.getDate() - cfg.windowDays).getTime();
  const wins = missions.filter((m) => !m.sim && m.status === 'success' && m.endedAt < today && m.endedAt >= windowStart);
  const stars = wins.flatMap((m) => m.slotStars || []);
  const starShare = [0, 1, 2].map((n) => (stars.length ? stars.filter((s) => s === n).length / stars.length : (n === 0 ? 1 : 0)));
  let days = 0;
  if (wins.length) {
    const first = dateKey(Math.min(...wins.map((m) => m.endedAt)));
    for (let i = 1; i <= cfg.windowDays; i++) {
      const day = dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i, 12).getTime());
      if (day < first) break;
      days++;
    }
  }
  const enough = days >= cfg.minDays;
  return { fromRecord: enough, days, starShare, successRate: enough ? Math.min(1, wins.length / (days * dailyLimit)) : cfg.assumedSuccessRate };
}

// ⭐ 비율대로 섞은 등급 확률
function mixedChances(starShare) {
  const out = { common: 0, rare: 0, legend: 0 };
  starShare.forEach((w, stars) => { const c = chancesForStars(stars); for (const k of Object.keys(out)) out[k] += w * c[k]; });
  return out;
}

// 한 달 예상. slots = 칸 수, bankBalance = 지금 은행 잔고(이자 예상용)
export function monthlyBudget({ settings, slots, stats, bankBalance, children, buddiesLeft = false, cfg = DEFAULTS.budget }) {
  const base = { slots, pouchOn: settings.pouchOn, pouchChancePct: settings.pouchChancePct, keysOn: settings.clawOn, buddiesLeft };
  const bonus = [0, 1, 2].map((s) => finishBonusFor(s, settings));
  const perMission = missionExpectation({ ...base, chances: mixedChances(stats.starShare) }) + bonus.reduce((sum, b, s) => sum + b * stats.starShare[s], 0);
  const missions = settings.dailyMissionLimit * stats.successRate * cfg.monthDays;
  const weeks = cfg.monthDays / 7;
  const earn = Math.min(perMission * missions, settings.weeklyEarnLimit * weeks);   // 한 주 상한을 넘지 않는다
  const interest = interestFor(Math.max(0, bankBalance), settings.interestRatePct, settings.interestCap) * weeks;
  return {
    perMission, byStars: [0, 1, 2].map((s) => missionExpectation({ ...base, chances: chancesForStars(s) }) + bonus[s]),
    missions, earn, interest, interestMax: settings.interestCap * weeks,
    perChild: earn + interest, total: (earn + interest) * children,
    phoneCoupons: settings.phoneOn ? missions / DEFAULTS.phone.cells : 0,   // 아이 한 명이 한 달에 받을 폰 시간 쿠폰 수
    // 랜덤박스에서 더 나올 수 있는 폰 시간(분): 열쇠를 모두 성공했을 때
    clawPhoneMinutes: settings.phoneOn && settings.clawOn && settings.pouchOn
      ? missions * slots * (settings.pouchChancePct / 100) * DEFAULTS.economy.pouch.keyShare * DEFAULTS.claw.prizeShare.phone * (DEFAULTS.claw.phoneMinutes.reduce((a, b) => a + b, 0) / DEFAULTS.claw.phoneMinutes.length) : 0,
    withdrawMax: settings.weeklyWithdrawLimit * weeks * children,
  };
}
