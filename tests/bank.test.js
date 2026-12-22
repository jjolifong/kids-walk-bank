import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfile } from '../js/core/state.js';
import { makeEntry, balance } from '../js/core/ledger.js';
import { withdrawnThisWeek, withdrawLimitLeft, checkWithdraw, requestWithdraw, cancelWithdraw, approveWithdraw, rejectWithdraw } from '../js/core/bank.js';

const at = (day, hour = 12) => new Date(2026, 11, day, hour).getTime();   // 2026-12-20 = 일요일
const LIMIT = 5000;
const bankIn = (amount, ts, extra = {}) => makeEntry({ type: 'deposit', amount, ts, account: 'bank', ...extra });
const withBank = (...entries) => ({ ...createProfile('p1', 'a', 'x'), ledger: entries });

test('요청만으로는 잔고가 그대로, 승인하면 은행에서 빠진다', () => {
  const p = requestWithdraw(withBank(bankIn(8000, at(20))), 3000, at(22), LIMIT);
  assert.equal(balance(p.ledger, 'bank'), 8000);
  const done = approveWithdraw(p, at(23), LIMIT);
  assert.equal(balance(done.ledger, 'bank'), 5000);
  assert.equal(done.withdrawRequest, null);
  assert.equal(done.withdrawResult.status, 'approved');
  assert.equal(done.ledger.at(-1).type, 'withdraw');
});

test('거절·취소하면 장부는 그대로', () => {
  const p = requestWithdraw(withBank(bankIn(8000, at(20))), 3000, at(22), LIMIT);
  const no = rejectWithdraw(p, at(23));
  assert.deepEqual(no.ledger, p.ledger); assert.equal(no.withdrawRequest, null); assert.equal(no.withdrawResult.status, 'rejected');
  assert.equal(cancelWithdraw(p).withdrawRequest, null);
});

test('요청은 한 번에 1건', () => {
  const p = requestWithdraw(withBank(bankIn(8000, at(20))), 1000, at(22), LIMIT);
  assert.throws(() => requestWithdraw(p, 1000, at(22), LIMIT), /already/);
  assert.throws(() => approveWithdraw(cancelWithdraw(p), at(22), LIMIT), /no request/);
});

test('잔고·한도 경계와 잘못된 금액', () => {
  const l = [bankIn(6000, at(20))];
  assert.equal(checkWithdraw(l, 5000, at(22), LIMIT).ok, true);
  assert.equal(checkWithdraw(l, 5001, at(22), LIMIT).reason, 'over-limit');
  assert.equal(checkWithdraw(l, 6001, at(22), LIMIT).reason, 'over-balance');
  for (const bad of [0, -1, 1.5, NaN]) assert.equal(checkWithdraw(l, bad, at(22), LIMIT).reason, 'bad-amount');
});

test('지갑 돈은 출금할 수 없다', () => {
  assert.equal(checkWithdraw([makeEntry({ type: 'sell', amount: 900, ts: at(20) })], 100, at(22), LIMIT).reason, 'over-balance');
});

test('한도는 이번 주 출금만 세고 일요일에 새로 시작한다. 시뮬레이션은 세지 않는다', () => {
  const out = (amount, ts, sim) => makeEntry({ type: 'withdraw', amount: -amount, ts, sim });
  const l = [bankIn(50000, at(1)), out(4000, at(19, 23)), out(2000, at(20, 0)), out(1000, at(26, 23)), out(500, at(22), true)];
  assert.equal(withdrawnThisWeek(l, at(26)), 3000);
  assert.equal(withdrawLimitLeft(l, at(26), LIMIT), 2000);
  assert.equal(withdrawLimitLeft(l, at(27, 0), LIMIT), LIMIT);
  assert.equal(withdrawLimitLeft(l, at(26), 1000), 0);
});

test('승인할 때 잔고와 한도를 다시 확인한다', () => {
  const p = requestWithdraw(withBank(bankIn(5000, at(20))), 4000, at(22), LIMIT);
  assert.throws(() => approveWithdraw(p, at(23), 3000), /over-limit/);
  assert.throws(() => approveWithdraw({ ...p, ledger: [bankIn(100, at(20))] }, at(23), LIMIT), /over-balance/);
});

test('시뮬레이션 요청을 승인하면 거래에도 표시가 붙는다', () => {
  const p = requestWithdraw(withBank(bankIn(5000, at(20))), 1000, at(22), LIMIT, { sim: true });
  assert.equal(approveWithdraw(p, at(22), LIMIT).ledger.at(-1).sim, true);
});

import { minBankBalance, interestFor, settleInterest, previewInterest } from '../js/core/bank.js';
const RULE = { interestRatePct: 2, interestCap: 500 };
const bankOut = (amount, ts) => makeEntry({ type: 'withdraw', amount: -amount, ts });
const SUN = at(20, 0); const NEXT = at(27, 0);
const settled = (ts, ...entries) => ({ ...withBank(...entries), interestSettledAt: ts });

test('이자 계산: 2%, 원 단위 내림, 상한 500원', () => {
  assert.equal(interestFor(1000, 2, 500), 20);
  assert.equal(interestFor(1049, 2, 500), 20);
  assert.equal(interestFor(49, 2, 500), 0);
  assert.equal(interestFor(25000, 2, 500), 500);
  assert.equal(interestFor(90000, 2, 500), 500);
});

test('최저 잔고: 주중 입금은 안 세고 주중 출금은 센다', () => {
  assert.equal(minBankBalance([bankIn(1000, at(10)), bankIn(9000, at(23))], SUN, NEXT), 1000);
  assert.equal(minBankBalance([bankIn(5000, at(10)), bankOut(3000, at(22)), bankIn(3000, at(23))], SUN, NEXT), 2000);
  assert.equal(minBankBalance([bankIn(5000, at(22))], SUN, NEXT), 0);
  assert.equal(minBankBalance([bankIn(5000, at(10)), bankIn(5000, at(10), { sim: true })], SUN, NEXT), 5000);
  assert.equal(minBankBalance([bankIn(5000, at(10)), bankOut(5000, NEXT)], SUN, NEXT), 5000);   // 기간이 끝난 뒤의 출금
});

test('정산: 첫 실행은 소급 없이 기준만 잡고, 일요일이 지나면 한 번만 붙는다', () => {
  const first = settleInterest(withBank(bankIn(10000, at(1))), at(22), RULE);
  assert.equal(first.paid, 0); assert.equal(first.profile.interestSettledAt, SUN);
  assert.equal(settleInterest(first.profile, at(26, 23), RULE).profile, first.profile);
  const paid = settleInterest(first.profile, at(27, 9), RULE);
  assert.equal(paid.paid, 200); assert.equal(balance(paid.profile.ledger, 'bank'), 10200);
  assert.equal(paid.profile.ledger.at(-1).ts, NEXT); assert.equal(paid.profile.ledger.at(-1).account, 'bank');
  assert.equal(settleInterest(paid.profile, at(28), RULE).paid, 0);
});

test('앱을 안 연 주도 차례로 정산하고 앞의 이자가 다음 주에 포함된다', () => {
  const r = settleInterest(settled(SUN, bankIn(10000, at(1))), at(20 + 21, 9), RULE);
  assert.deepEqual(r.profile.ledger.slice(1).map((e) => e.amount), [200, 204, 208]);
  assert.equal(r.paid, 612);
});

test('정산 전에 새 거래가 먼저 적혀도 지난주 이자는 달라지지 않는다', () => {
  const r = settleInterest(settled(SUN, bankIn(10000, at(1)), bankOut(5000, at(28))), at(28, 13), RULE);
  assert.equal(r.paid, 200);
});

test('이자가 0원이면 거래 없이 기준만 넘어가고, 시계가 뒤로 가도 다시 붙지 않는다', () => {
  const r = settleInterest(settled(SUN, bankIn(30, at(1))), at(27), RULE);
  assert.equal(r.profile.ledger.length, 1); assert.equal(r.profile.interestSettledAt, NEXT);
  assert.equal(settleInterest(r.profile, at(21), RULE).profile, r.profile);
});

test('이자 예고는 그대로 두었을 때의 실제 정산액과 같다', () => {
  const p = settled(SUN, bankIn(7777, at(1)), bankIn(5000, at(21)));
  const pv = previewInterest(p.ledger, at(22), RULE);
  assert.equal(pv.amount, 155); assert.equal(pv.payAt, NEXT);
  assert.equal(settleInterest(p, at(27), RULE).paid, pv.amount);
});

import { makeGoal, goalProgress } from '../js/core/bank.js';

test('목표 만들기: 이름 다듬기, 빈 이름·잘못된 금액 거부', () => {
  assert.deepEqual(makeGoal('  카드  ', 5000, 7), { ok: true, goal: { name: '카드', amount: 5000, createdAt: 7 } });
  assert.equal(makeGoal('   ', 5000, 7).reason, 'no-name');
  for (const bad of [0, 99, 1000001, 10.5, NaN]) assert.equal(makeGoal('a', bad, 7).reason, 'bad-amount');
  assert.equal(makeGoal('가'.repeat(50), 100, 7).goal.name.length, 20);
});

test('목표 진행: 100%는 정말 다 모았을 때만', () => {
  const g = { name: 'a', amount: 12000 };
  assert.deepEqual(goalProgress(g, 11999, 5000), { pct: 99, left: 1, done: false, weeks: 3 });
  assert.deepEqual(goalProgress(g, 13000, 5000), { pct: 100, left: 0, done: true, weeks: 3 });
  assert.equal(goalProgress(g, 0, 0).weeks, null);
});
