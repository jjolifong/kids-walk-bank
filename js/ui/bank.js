import { h, won, clock, show, push } from './dom.js';
import { balance, deposit, TYPE_LABEL } from '../core/ledger.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { updateActiveProfile, dateKey } from '../core/state.js';
import { moneyBar } from './moneybar.js';

const MAX_DIGITS = 7;

export function bankScreen(ctx, root) {
  let digits = '';
  let stamping = false;

  function render() {
    const p = ctx.profile;
    const wallet = balance(p.ledger, 'wallet');
    const amount = Number(digits || 0);
    let problem = '';
    if (wallet === 0) problem = '지갑이 비었어요. 미션을 하거나 상점에서 팔면 돈이 생겨요.';
    else if (amount > wallet) problem = `지갑에 있는 ${won(wallet)}보다 많아요.`;
    const valid = amount >= 1 && !problem;

    const key = (label, fn, cls = '') => h('button', { class: cls, disabled: stamping || wallet === 0, onclick: fn }, label);
    const pad = h('div', { class: 'pin-pad' },
      ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => key(d, () => { if (digits.length < MAX_DIGITS) { digits = (digits + d).replace(/^0+/, ''); render(); } })),
      key('전부', () => { digits = String(wallet); render(); }),
      key('0', () => { if (digits) { digits += '0'; render(); } }),
      key('⌫', () => { digits = digits.slice(0, -1); render(); }));

    const rows = [...p.ledger].filter((e) => !(e.type === 'deposit' && e.account === 'wallet')).reverse();

    show(root, 
      h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '🏦 은행')),
      moneyBar(ctx),
      h('div', { class: 'card slip' },
        h('h3', {}, '📝 입금 전표'),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, '날짜'), h('b', {}, dateKey(ctx.now()))),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, '이름'), h('b', {}, `${p.avatar} ${p.name}`)),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, '입금액'),
          h('div', { class: 'slip-amount' }, `${amount.toLocaleString('ko-KR')}원`)),
        h('div', { class: `slip-problem${problem ? ' on' : ''}` }, problem),
        stamping && h('div', { class: 'stamp' }, '맡겼어요!')),
      pad,
      h('button', { class: 'primary', disabled: !valid || stamping, onclick: () => submit(amount) }, '🔴 도장 쾅! 맡기기'),
      h('h3', {}, '거래내역'),
      rows.length === 0
        ? h('div', { class: 'card dim center' }, '아직 거래가 없어요. 미션에 성공하면 지갑에 보상이 들어와요!')
        : h('div', { class: 'list' }, rows.map((e) => h('div', { class: 'entry' },
            h('div', {}, h('div', {}, `${e.account === 'wallet' ? '👛' : '🏦'} ${TYPE_LABEL[e.type]}${e.sim ? ' 🧪' : ''}`), h('small', { class: 'dim' }, `${clock(e.ts)}${e.note ? ` · ${e.note}` : ''}`)),
            h('div', { class: `amt ${e.amount >= 0 ? 'in' : 'out'}` }, `${e.amount >= 0 ? '+' : ''}${won(e.amount)}`)))),
    );
  }

  function submit(amount) {
    const sim = ctx.state.settings.simMode && ctx.parentUnlocked;
    try {
      ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, ledger: deposit(p.ledger, amount, ctx.now(), { sim }) })));
    } catch (e) { ctx.toast('입금할 수 없어요: ' + e.message); return; }
    ctx.feedback.play('fanfare'); ctx.feedback.vibrate([60, 40, 160]);
    stamping = true; digits = ''; render();
    setTimeout(() => { stamping = false; if (document.body.contains(root) && root.querySelector('.slip')) render(); }, 1100);
  }

  render();
}

export function collectionScreen(ctx, root) {
  const p = ctx.profile;
  push(root, 
    h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '📖 모은 친구들')),
    h('div', { class: 'dim center' }, `${Object.keys(p.collection).length} / ${CHARACTER_POOL.length} 모았어요 (팔면 도감에서 비어요)`),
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
