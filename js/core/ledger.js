// 장부(ledger) — 모든 돈의 움직임은 한 줄. 잔고는 합계로만 계산한다. (순수 함수)
// 계정(account): 'wallet'(지갑) 또는 'bank'(은행). 지갑→은행 입금은 같은 시각의 두 줄(지갑 -, 은행 +).

export const LEDGER_TYPES = Object.freeze(['wage', 'finish', 'sell', 'find', 'interest', 'shenron', 'withdraw', 'adjust', 'deposit']);
export const ACCOUNTS = Object.freeze(['wallet', 'bank']);

// 종류별 기본 계정: 이자·출금은 은행, 나머지는 지갑
const defaultAccount = (type) => (type === 'withdraw' || type === 'interest' ? 'bank' : 'wallet');

// 부호 규칙: 입금성은 양수, withdraw는 음수, adjust·deposit은 부호 자유(이체 한 줄은 음수)
export function makeEntry({ type, amount, ts, note = '', sim = false, account }, id) {
  if (!LEDGER_TYPES.includes(type)) throw new Error('unknown ledger type: ' + type);
  if (!Number.isInteger(amount)) throw new Error('amount must be an integer');
  if (type === 'withdraw' ? amount >= 0 : (type !== 'adjust' && type !== 'deposit' && amount <= 0)) {
    throw new Error('wrong sign for ' + type);
  }
  if (!Number.isFinite(ts)) throw new Error('ts required');
  const acct = account ?? defaultAccount(type);
  if (!ACCOUNTS.includes(acct)) throw new Error('unknown account: ' + acct);
  const entry = { id: id ?? `${ts}-${Math.random().toString(36).slice(2, 7)}`, type, amount, ts, note, account: acct };
  if (sim) entry.sim = true;
  return entry;
}

// account를 주면 그 계정만, 생략하면 전체 합계
export function balance(ledger, account) {
  return ledger.reduce((sum, e) => (account && e.account !== account ? sum : sum + e.amount), 0);
}

export function append(ledger, entry) {
  return [...ledger, entry];
}

// 지갑 → 은행 입금. 금액은 1 이상 정수이고 지갑 잔고 이하여야 한다.
export function deposit(ledger, amount, ts, { sim = false, note = '입금' } = {}) {
  if (!Number.isInteger(amount) || amount < 1) throw new Error('amount must be a positive integer');
  if (amount > balance(ledger, 'wallet')) throw new Error('not enough in wallet');
  return [
    ...ledger,
    makeEntry({ type: 'deposit', amount: -amount, ts, note, sim, account: 'wallet' }),
    makeEntry({ type: 'deposit', amount, ts, note, sim, account: 'bank' }),
  ];
}

// 시뮬레이션 거래만 제거 (부모 테스트 도구). 지웠더니 계정 잔고가 음수가 되면 조정 한 줄로 0을 맞춘다.
export function withoutSim(ledger, ts = 0) {
  let out = ledger.filter((e) => !e.sim);
  for (const account of ACCOUNTS) {
    const b = balance(out, account);
    if (b < 0) out = append(out, makeEntry({ type: 'adjust', amount: -b, ts, note: '테스트 정리', account }));
  }
  return out;
}

export const TYPE_LABEL = Object.freeze({
  wage: '미션 보상', finish: '완주 보너스', find: '돈 주머니 발견', sell: '친구 판매', interest: '이자', shenron: '신룡 보너스', withdraw: '출금', adjust: '조정', deposit: '저금',
});
