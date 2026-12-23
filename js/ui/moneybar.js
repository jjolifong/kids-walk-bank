// 화면 상단 고정 표시: 지갑 | 은행
import { h, won } from './dom.js';
import { art } from './art.js';
import { balance } from '../core/ledger.js';

export function moneyBar(ctx) {
  const l = ctx.profile.ledger;
  const cell = (icon, label, amount, cls) => h('div', { class: `money-cell ${cls}` },
    h('div', {}, h('div', { class: 'dim' }, label), h('b', {}, won(amount))), art(icon, 30));
  return h('div', { class: 'moneybar' },
    cell('coin', '지갑', balance(l, 'wallet'), 'wallet'),
    cell('bank', '은행', balance(l, 'bank'), 'bank'));
}
