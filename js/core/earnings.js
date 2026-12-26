// 번 돈 규칙: 완주 보너스와 일주일 상한 (순수 함수, 계획서 5.1). 한 주는 일요일 0시에 시작한다.
import { DEFAULTS } from './defaults.js';
import { weekStart, addWeeks } from './state.js';

// 상한에 들어가는 수입. 이자는 저축의 상이라 따로 준다.
const EARN_TYPES = ['finish', 'sell', 'find', 'wage'];

// 이번 주에 번 돈. 실제 거래는 실제 기록만, 시뮬레이션은 모든 기록을 센다(집에서 시험할 수 있게).
export function earnedThisWeek(ledger, nowMs, sim = false) {
  const from = weekStart(nowMs); const to = addWeeks(from, 1);
  return ledger.reduce((sum, e) => (EARN_TYPES.includes(e.type) && (sim || !e.sim) && e.ts >= from && e.ts < to ? sum + e.amount : sum), 0);
}

export const earnLeft = (ledger, nowMs, weeklyLimit, sim = false) => Math.max(0, weeklyLimit - earnedThisWeek(ledger, nowMs, sim));

// 완주 보너스 = 기본 + ⭐ 하나마다 더. stars는 전체 평균 속도의 ⭐ 개수
export const finishBonusFor = (stars, { finishBonus, starBonus }) => finishBonus + stars * starBonus;

// 7일 모두 목표를 채우고 잡은 친구를 다 팔았을 때의 최저 금액: 칸마다 가장 싼 것이 나오고 묶음 보너스도 없는 경우
export function minWeekly(settings, slots, econ = DEFAULTS.economy) {
  const cheapest = Math.min(...Object.values(econ.sellPrice), ...(settings.pouchOn ? [...econ.pouch.amounts.map((x) => x.amount), ...(settings.clawOn ? [econ.pouch.keyCoins] : [])] : []));
  return Math.min(settings.weeklyEarnLimit, 7 * settings.dailyMissionLimit * (finishBonusFor(0, settings) + slots * cheapest));
}
