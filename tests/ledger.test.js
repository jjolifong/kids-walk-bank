import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEntry, balance, append, withoutSim } from '../js/core/ledger.js';

test('빈 장부의 잔고는 0', () => assert.equal(balance([]), 0));

test('입금·출금·조정 합계로 잔고 계산', () => {
  let l = [];
  l = append(l, makeEntry({ type: 'wage', amount: 300, ts: 1 }));
  l = append(l, makeEntry({ type: 'sell', amount: 150, ts: 2 }));
  l = append(l, makeEntry({ type: 'withdraw', amount: -200, ts: 3 }));
  l = append(l, makeEntry({ type: 'adjust', amount: -50, ts: 4 }));
  assert.equal(balance(l), 200);
});

test('append는 원본을 바꾸지 않는다', () => {
  const l = Object.freeze([]);
  const l2 = append(l, makeEntry({ type: 'wage', amount: 300, ts: 1 }));
  assert.equal(l.length, 0); assert.equal(l2.length, 1);
});

test('부호 규칙: 보상은 양수, 출금은 음수', () => {
  assert.throws(() => makeEntry({ type: 'wage', amount: -1, ts: 1 }));
  assert.throws(() => makeEntry({ type: 'wage', amount: 0, ts: 1 }));
  assert.throws(() => makeEntry({ type: 'withdraw', amount: 100, ts: 1 }));
});

test('알 수 없는 종류·소수 금액·ts 없음은 거부', () => {
  assert.throws(() => makeEntry({ type: 'gift', amount: 1, ts: 1 }));
  assert.throws(() => makeEntry({ type: 'wage', amount: 1.5, ts: 1 }));
  assert.throws(() => makeEntry({ type: 'wage', amount: 1 }));
});

test('시뮬레이션 거래만 제거', () => {
  const l = [makeEntry({ type: 'wage', amount: 300, ts: 1 }), makeEntry({ type: 'wage', amount: 300, ts: 2, sim: true })];
  assert.equal(balance(withoutSim(l)), 300);
});

import { deposit, TYPE_LABEL } from '../js/core/ledger.js';

test('기본 계정: 보상·판매는 지갑, 이자·출금은 은행', () => {
  assert.equal(makeEntry({ type: 'wage', amount: 1, ts: 1 }).account, 'wallet');
  assert.equal(makeEntry({ type: 'sell', amount: 1, ts: 1 }).account, 'wallet');
  assert.equal(makeEntry({ type: 'interest', amount: 1, ts: 1 }).account, 'bank');
  assert.equal(makeEntry({ type: 'withdraw', amount: -1, ts: 1 }).account, 'bank');
});

test('계정별 잔고', () => {
  let l = append([], makeEntry({ type: 'wage', amount: 300, ts: 1 }));
  l = deposit(l, 100, 2);
  assert.equal(balance(l, 'wallet'), 200); assert.equal(balance(l, 'bank'), 100); assert.equal(balance(l), 300);
});

test('입금은 지갑 -, 은행 + 두 줄이며 합계가 보존된다', () => {
  const before = append([], makeEntry({ type: 'wage', amount: 500, ts: 1 }));
  const after = deposit(before, 500, 2);
  assert.equal(after.length, before.length + 2);
  assert.equal(balance(after), balance(before));
  assert.equal(balance(after, 'wallet'), 0);
});

test('입금 거부: 0원·음수·소수·지갑 초과', () => {
  const l = append([], makeEntry({ type: 'wage', amount: 300, ts: 1 }));
  for (const bad of [0, -5, 1.5, 301, NaN]) assert.throws(() => deposit(l, bad, 2), `amount ${bad}`);
});

test('입금은 원본 장부를 바꾸지 않는다', () => {
  const l = Object.freeze([makeEntry({ type: 'wage', amount: 300, ts: 1 })]);
  assert.doesNotThrow(() => deposit(l, 100, 2));
});

test('알 수 없는 계정은 거부', () => assert.throws(() => makeEntry({ type: 'wage', amount: 1, ts: 1, account: 'safe' })));

test('시뮬레이션 정리 후 음수가 되면 조정으로 0을 맞춘다', () => {
  let l = append([], makeEntry({ type: 'wage', amount: 300, ts: 1, sim: true }));
  l = deposit(l, 300, 2); // 실제 모드에서 입금한 것처럼 sim 아님
  l = l.map((e) => (e.type === 'deposit' ? { ...e, sim: undefined } : e));
  const cleaned = withoutSim(l, 9);
  assert.equal(balance(cleaned, 'wallet'), 0);
  assert.ok(balance(cleaned, 'bank') >= 0);
});

test('입금 종류 라벨', () => assert.equal(TYPE_LABEL.deposit, '저금'));
