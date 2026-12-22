// 은행 규칙: 출금 요청·승인, 주간 한도 (순수 함수). 한 주는 일요일 0시에 시작한다. (계획서 5.3·5.4)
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
