// 🏪 상점: 가진 캐릭터를 팔면 지갑에 돈이 들어온다. 묶음으로 팔면 보너스.
import { h, won, show } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { quoteSale, expandSelection, validateSelection, applySale, vanishing } from '../core/shop.js';
import { makeEntry, append } from '../core/ledger.js';
import { updateActiveProfile, isShopOpen } from '../core/state.js';
import { moneyBar } from './moneybar.js';

const BONUS_LABEL = { fullSet: '🌈 한 벌 세트 보너스', sameRarity: '🎁 같은 등급 묶음 보너스' };

export function shopScreen(ctx, root) {
  if (!isShopOpen(ctx.profile, ctx.now(), ctx.parentUnlocked)) {
    show(root,
      h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '🏪 상점')),
      moneyBar(ctx),
      h('div', { class: 'card center' }, h('h2', {}, '🔒 아직 닫혀 있어요'), h('div', { class: 'dim' }, '오늘 목표를 끝까지 걸으면 상점이 열려요!')),
      h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.go('home'); } }, '🏠 홈으로'));
    return;
  }
  let sel = {};            // { 캐릭터id: 팔 수량 }
  let armed = false;       // 도감에서 사라지는 판매의 확인 단계

  function render() {
    const col = ctx.profile.collection;
    const owned = CHARACTER_POOL.filter((c) => col[c.id] > 0);
    const chars = expandSelection(sel);
    const quote = quoteSale(chars);
    const gone = vanishing(col, sel);
    const bb = DEFAULTS.economy.bundleBonus;

    const step = (id, d) => {
      const n = Math.max(0, Math.min(col[id] || 0, (sel[id] || 0) + d));
      sel = { ...sel, [id]: n }; if (!n) delete sel[id];
      armed = false; ctx.feedback.play('pop'); render();
    };

    const sellBtn = h('button', {
      class: 'primary', disabled: !chars.length,
      onclick: () => {
        if (gone.length && !armed) { armed = true; render(); return; }
        sell(quote);
      },
    }, !chars.length ? '팔 친구를 골라요'
      : armed ? `정말 팔기 +${won(quote.total)}` : `💰 팔기 +${won(quote.total)}`);

    show(root, 
      h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '🏪 상점')),
      moneyBar(ctx),
      h('div', { class: 'card dim' },
        `같은 등급 ${bb.sameRarityCount}마리 묶음 +${Math.round(bb.sameRarity * 100)}% · 흔함+희귀+전설 한 벌 +${Math.round(bb.fullSet * 100)}%`,
        h('div', {}, `시세: 흔함 ${DEFAULTS.economy.sellPrice.common}원 · 희귀 ${DEFAULTS.economy.sellPrice.rare}원 · 전설 ${DEFAULTS.economy.sellPrice.legend}원`)),
      owned.length === 0
        ? h('div', { class: 'card dim center' }, '팔 친구가 없어요. 미션에서 친구를 잡아 와요!')
        : h('div', { class: 'list' }, owned.map((c) => h('div', { class: 'entry shop-row' },
            h('div', { class: 'shop-who' }, h('span', { class: 'e' }, c.emoji),
              h('div', {}, h('b', {}, c.name), h('div', { class: `rarity-${c.rarity}` }, `${RARITY_LABEL[c.rarity]} · ${DEFAULTS.economy.sellPrice[c.rarity]}원`),
                h('small', { class: 'dim' }, `가진 수 ${col[c.id]}`))),
            h('div', { class: 'stepper' },
              h('button', { 'aria-label': '빼기', disabled: !sel[c.id], onclick: () => step(c.id, -1) }, '−'),
              h('b', {}, sel[c.id] || 0),
              h('button', { 'aria-label': '더하기', disabled: (sel[c.id] || 0) >= col[c.id], onclick: () => step(c.id, 1) }, '+'))))),
      chars.length > 0 && h('div', { class: 'card list' },
        h('div', { class: 'entry' }, h('span', {}, `기본 ${chars.length}마리`), h('b', {}, won(quote.base))),
        quote.bonuses.map((b) => h('div', { class: 'entry' }, h('span', {}, `${BONUS_LABEL[b.type]} ×${b.times}`), h('b', { class: 'amt in' }, `+${won(b.amount)}`))),
        h('div', { class: 'entry' }, h('b', {}, '받을 돈'), h('b', { class: 'amt in' }, won(quote.total)))),
      armed && h('div', { class: 'banner' }, `⚠️ ${gone.map((id) => CHARACTER_POOL.find((c) => c.id === id).emoji).join(' ')} 도감에서 사라져요. 그래도 팔까요?`),
      sellBtn,
    );
  }

  function sell(quote) {
    const col = ctx.profile.collection;
    if (!validateSelection(col, sel).ok) { ctx.toast('고른 친구를 다시 확인해요'); sel = {}; armed = false; render(); return; }
    const count = Object.values(sel).reduce((a, b) => a + b, 0);
    const sim = ctx.state.settings.simMode && ctx.parentUnlocked;
    ctx.update((st) => updateActiveProfile(st, (p) => ({
      ...p,
      collection: applySale(p.collection, sel),
      ledger: append(p.ledger, makeEntry({ type: 'sell', amount: quote.total, ts: ctx.now(), note: `${count}마리 판매`, sim })),
    })));
    ctx.feedback.play('fanfare'); ctx.feedback.vibrate([80, 60, 80]);
    ctx.toast(`👛 지갑에 ${won(quote.total)}이 들어왔어요!`);
    sel = {}; armed = false; render();
  }

  render();
}
