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
