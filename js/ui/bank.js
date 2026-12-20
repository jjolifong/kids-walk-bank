import { h, won, clock } from './dom.js';
import { balance, TYPE_LABEL } from '../core/ledger.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';

export function bankScreen(ctx, root) {
  const p = ctx.profile;
  const rows = [...p.ledger].reverse();
  root.append(
    h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '🏦 은행')),
    h('div', { class: 'card' }, h('div', { class: 'dim center' }, '잔고'), h('div', { class: 'big-money' }, won(balance(p.ledger)))),
    h('h3', {}, '거래내역'),
    rows.length === 0
      ? h('div', { class: 'card dim center' }, '아직 거래가 없어요. 미션에 성공하면 기본급이 들어와요!')
      : h('div', { class: 'list' }, rows.map((e) => h('div', { class: 'entry' },
          h('div', {}, h('div', {}, `${TYPE_LABEL[e.type]}${e.sim ? ' 🧪' : ''}`), h('small', { class: 'dim' }, clock(e.ts))),
          h('div', { class: `amt ${e.amount >= 0 ? 'in' : 'out'}` }, `${e.amount >= 0 ? '+' : ''}${won(e.amount)}`)))),
  );
}

export function collectionScreen(ctx, root) {
  const p = ctx.profile;
  root.append(
    h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '📖 모은 친구들')),
    h('div', { class: 'dim center' }, `${Object.keys(p.collection).length} / ${CHARACTER_POOL.length} 만났어요`),
    h('div', { class: 'grid' }, CHARACTER_POOL.map((c) => {
      const n = p.collection[c.id] || 0;
      return h('div', { class: `cell ${n ? '' : 'locked'}` },
        h('div', { class: 'e' }, c.emoji),
        h('b', {}, n ? c.name : '???'),
        h('small', { class: `rarity-${c.rarity}` }, RARITY_LABEL[c.rarity]),
        n > 1 && h('small', { class: 'dim' }, `x${n}`));
    })),
  );
}
