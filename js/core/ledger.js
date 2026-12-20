// 장부(ledger) — 모든 돈의 움직임은 한 줄. 잔고는 합계로만 계산한다. (순수 함수)

export const LEDGER_TYPES = Object.freeze(['wage', 'sell', 'interest', 'shenron', 'withdraw', 'adjust']);

// 부호 규칙: 입금성은 양수, withdraw는 음수, adjust는 부호 자유
export function makeEntry({ type, amount, ts, note = '', sim = false }, id) {
  if (!LEDGER_TYPES.includes(type)) throw new Error('unknown ledger type: ' + type);
  if (!Number.isInteger(amount)) throw new Error('amount must be an integer');
  if (type === 'withdraw' ? amount >= 0 : (type !== 'adjust' && amount <= 0)) {
    throw new Error('wrong sign for ' + type);
  }
  if (!Number.isFinite(ts)) throw new Error('ts required');
  const entry = { id: id ?? `${ts}-${Math.random().toString(36).slice(2, 7)}`, type, amount, ts, note };
  if (sim) entry.sim = true;
  return entry;
}

export function balance(ledger) {
  return ledger.reduce((sum, e) => sum + e.amount, 0);
}

export function append(ledger, entry) {
  return [...ledger, entry];
}

// 시뮬레이션 거래만 제거 (부모 테스트 도구)
export function withoutSim(ledger) {
  return ledger.filter((e) => !e.sim);
}

export const TYPE_LABEL = Object.freeze({
  wage: '미션 보상', sell: '캐릭터 판매', interest: '이자', shenron: '신룡 보너스', withdraw: '출금', adjust: '조정',
});
