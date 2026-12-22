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
