// 은행 규칙: 출금 요청·승인, 주간 한도, 주간 이자 (순수 함수). 한 주는 일요일 0시에 시작한다. (계획서 5.3·5.4)
import { balance, append, makeEntry } from './ledger.js';
import { weekStart, addWeeks } from './state.js';

// 이번 주에 실제로 나간 출금 합계(양수). 시뮬레이션 거래는 세지 않는다.
export function withdrawnThisWeek(ledger, nowMs) {
  const from = weekStart(nowMs); const to = addWeeks(from, 1);
  return ledger.reduce((sum, e) => (e.type === 'withdraw' && !e.sim && e.ts >= from && e.ts < to ? sum - e.amount : sum), 0);
}

// 이번 주에 더 찾을 수 있는 한도
export function withdrawLimitLeft(ledger, nowMs, weeklyLimit) {
  return Math.max(0, weeklyLimit - withdrawnThisWeek(ledger, nowMs));
}

// 금액 검사. reason: 'bad-amount' | 'over-balance' | 'over-limit'
export function checkWithdraw(ledger, amount, nowMs, weeklyLimit) {
  if (!Number.isInteger(amount) || amount < 1) return { ok: false, reason: 'bad-amount' };
  if (amount > balance(ledger, 'bank')) return { ok: false, reason: 'over-balance' };
  if (amount > withdrawLimitLeft(ledger, nowMs, weeklyLimit)) return { ok: false, reason: 'over-limit' };
  return { ok: true };
}

// 아이의 출금 요청. 한 번에 1건만. 요청만으로는 잔고가 바뀌지 않는다.
export function requestWithdraw(profile, amount, nowMs, weeklyLimit, { sim = false } = {}) {
  if (profile.withdrawRequest) throw new Error('already requested');
  const check = checkWithdraw(profile.ledger, amount, nowMs, weeklyLimit);
  if (!check.ok) throw new Error(check.reason);
  return { ...profile, withdrawRequest: { amount, ts: nowMs, ...(sim ? { sim: true } : {}) }, withdrawResult: null };
}

export function cancelWithdraw(profile) {
  return { ...profile, withdrawRequest: null };
}

// 부모 승인: 잔고와 한도를 다시 확인하고 그때 장부에서 뺀다.
export function approveWithdraw(profile, nowMs, weeklyLimit) {
  const req = profile.withdrawRequest;
  if (!req) throw new Error('no request');
  const check = checkWithdraw(profile.ledger, req.amount, nowMs, weeklyLimit);
  if (!check.ok) throw new Error(check.reason);
  return {
    ...profile,
    ledger: append(profile.ledger, makeEntry({ type: 'withdraw', amount: -req.amount, ts: nowMs, note: '부모님 승인', sim: !!req.sim })),
    withdrawRequest: null,
    withdrawResult: { status: 'approved', amount: req.amount, ts: nowMs },
  };
}

export function rejectWithdraw(profile, nowMs) {
  const req = profile.withdrawRequest;
  if (!req) throw new Error('no request');
  return { ...profile, withdrawRequest: null, withdrawResult: { status: 'rejected', amount: req.amount, ts: nowMs } };
}

/* ---------- 이자 (계획서 5.3) ---------- */

// from부터 to 직전까지의 최저 은행 잔고. 시뮬레이션 거래는 빼고 계산하며 0보다 작아지지 않는다.
export function minBankBalance(ledger, from, to) {
  const rows = ledger.filter((e) => e.account === 'bank' && !e.sim && e.ts < to).sort((a, b) => a.ts - b.ts);
  let bal = 0; let i = 0;
  while (i < rows.length && rows[i].ts <= from) bal += rows[i++].amount;   // 기간 시작 때의 잔고
  let min = bal;
  while (i < rows.length) {
    const ts = rows[i].ts;
    while (i < rows.length && rows[i].ts === ts) bal += rows[i++].amount;  // 같은 시각의 거래는 한 번에
    min = Math.min(min, bal);
  }
  return Math.max(0, min);
}

// 이자 = 최저 잔고 × 주이율, 원 단위 내림, 1회 상한
export function interestFor(minBalance, ratePct, cap) {
  return Math.min(cap, Math.floor((minBalance * ratePct) / 100 + 1e-9));
}

/**
 * 지난 일요일들까지의 이자를 정산한다. 앱을 열지 않은 주도 한 주씩 차례로(붙은 이자 포함) 계산한다.
 * 처음 실행이면 이번 주부터 시작하고 소급하지 않는다. 바뀐 게 없으면 같은 profile을 돌려준다.
 * 반환: { profile, paid: 이번에 붙은 이자 합계 }
 */
export function settleInterest(profile, nowMs, { interestRatePct, interestCap }) {
  const thisWeek = weekStart(nowMs);
  if (profile.interestSettledAt == null) return { profile: { ...profile, interestSettledAt: thisWeek }, paid: 0 };
  let from = profile.interestSettledAt; let ledger = profile.ledger; let paid = 0;
  if (from >= thisWeek) return { profile, paid: 0 };
  while (from < thisWeek) {
    const to = addWeeks(from, 1);
    const min = minBankBalance(ledger, from, to);
    const amount = interestFor(min, interestRatePct, interestCap);
    if (amount > 0) {
      ledger = append(ledger, makeEntry({ type: 'interest', amount, ts: to, note: `한 주 동안 지킨 돈 ${min.toLocaleString('ko-KR')}원` }));
      paid += amount;
    }
    from = to;
  }
  return { profile: { ...profile, ledger, interestSettledAt: from }, paid };
}

// 이자 예고: 지금 돈을 그대로 두면 다음 일요일에 붙을 이자
export function previewInterest(ledger, nowMs, { interestRatePct, interestCap }) {
  const from = weekStart(nowMs);
  const min = minBankBalance(ledger, from, nowMs + 1);
  return { min, amount: interestFor(min, interestRatePct, interestCap), payAt: addWeeks(from, 1) };
}
