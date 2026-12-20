// 화면 상단 고정 표시: 👛 지갑 | 🏦 은행
import { h, won } from './dom.js';
import { balance } from '../core/ledger.js';

export function moneyBar(ctx, { big = false } = {}) {
  const l = ctx.profile.ledger;
  const cell = (icon, label, amount, cls) => h('div', { class: `money-cell ${cls}` },
    h('div', { class: 'dim' }, `${icon} ${label}`), h('b', {}, won(amount)));
  return h('div', { class: `moneybar${big ? ' big' : ''}` },
    cell('👛', '지갑', balance(l, 'wallet'), 'wallet'),
    cell('🏦', '은행', balance(l, 'bank'), 'bank'));
}
