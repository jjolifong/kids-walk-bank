// 레벨과 칭호: 은행에 가장 많이 모았던 금액으로 정한다 (순수 함수).
// 지금 잔고가 아니라 최고 금액이라, 돈을 찾아 써도 레벨은 내려가지 않는다. 장부로 계산하므로 따로 저장하지 않는다.
import { DEFAULTS } from './defaults.js';
import { balance } from './ledger.js';

export function peakBank(ledger) {
  let sum = 0; let peak = 0;
  for (const e of ledger) if (e.account === 'bank') { sum += e.amount; peak = Math.max(peak, sum); }
  return peak;
}

// { level, title, next: null | { level, title, need, left }, pct }  left·pct는 지금 은행 잔고 기준
export function levelOf(ledger) {
  const table = DEFAULTS.levels;
  const peak = peakBank(ledger);
  const i = table.findLastIndex((l) => peak >= l.need);
  const now = { level: i + 1, title: table[i].title };
  const up = table[i + 1];
  if (!up) return { ...now, next: null, pct: 100 };
  const bank = Math.max(0, balance(ledger, 'bank'));
  return { ...now, next: { level: i + 2, title: up.title, need: up.need, left: up.need - bank }, pct: Math.floor((bank / up.need) * 100) };
}
