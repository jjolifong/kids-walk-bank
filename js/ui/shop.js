// 🏪 상점: 가진 캐릭터를 팔면 지갑에 돈이 들어온다. 묶음으로 팔면 보너스.
import { h, won, show } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { quoteSale, expandSelection, validateSelection, applySale, vanishing } from '../core/shop.js';
import { makeEntry, append } from '../core/ledger.js';
import { earnedThisWeek, earnLeft } from '../core/earnings.js';
import { updateActiveProfile, isShopOpen } from '../core/state.js';
import { moneyBar } from './moneybar.js';
import { art, backBar, buddyImg, heroImg, friendImg, say, scene } from './art.js';

const BONUS_LABEL = { fullSet: '한 벌 세트 보너스', sameRarity: '같은 등급 묶음 보너스' };

export function shopScreen(ctx, root) {
  if (!isShopOpen(ctx.profile, ctx.now(), ctx.parentUnlocked)) {
    show(root,
      backBar(ctx, 'shop', '상점'),
      moneyBar(ctx),
      scene('shut', 'shut-scene', heroImg(ctx, 'front', 'who hero'), buddyImg(ctx, 'walk', 'who buddy')),
      say(ctx, '상점 잠김. 끝까지 걸으면 열려!'),
      h('button', { class: 'primary', onclick: () => ctx.go('home') }, '홈으로'));
    return;
  }
  const { weeklyEarnLimit } = ctx.state.settings;
  const simNow = () => ctx.state.settings.simMode && ctx.parentUnlocked;
  const leftNow = () => earnLeft(ctx.profile.ledger, ctx.now(), weeklyEarnLimit, simNow());
  const cheapest = Math.min(...Object.values(DEFAULTS.economy.sellPrice));
  let sel = {};            // { 캐릭터id: 팔 수량 }
  let armed = false;       // 도감에서 사라지는 판매의 확인 단계

  function render() {
    const col = ctx.profile.collection;
    const owned = CHARACTER_POOL.filter((c) => col[c.id] > 0);
    const chars = expandSelection(sel);
    const quote = quoteSale(chars);
    const gone = vanishing(col, sel);
    const bb = DEFAULTS.economy.bundleBonus;
    const left = leftNow(); const full = left < cheapest; const over = quote.total > left;   // 이번 주에 더 벌 수 있는 돈

    const step = (id, d) => {
      const n = Math.max(0, Math.min(col[id] || 0, (sel[id] || 0) + d));
      sel = { ...sel, [id]: n }; if (!n) delete sel[id];
      armed = false; ctx.feedback.play('pop'); render();
    };

    const sellBtn = h('button', {
      class: 'primary', disabled: !chars.length || over,
      onclick: () => {
        if (gone.length && !armed) { armed = true; render(); return; }
        sell(quote);
      },
    }, full ? '일요일에 다시 팔자' : !chars.length ? '팔 친구를 골라 줘'
      : over ? `이번 주는 ${won(left)}까지만!`
      : armed ? `정말 팔기 +${won(quote.total)}` : `팔기 +${won(quote.total)}`);

    show(root, 
      backBar(ctx, 'shop', '상점'),
      moneyBar(ctx),
      h('div', { class: 'card earn' }, h('div', { class: 'entry' }, h('span', {}, '이번 주 번 돈'), h('b', {}, `${earnedThisWeek(ctx.profile.ledger, ctx.now(), simNow()).toLocaleString('ko-KR')} / ${won(weeklyEarnLimit)}`)),
        h('div', { class: 'bar' }, h('i', { style: { width: `${100 - (left / weeklyEarnLimit) * 100}%` } }))),
      say(ctx, full ? '이번 주는 다 벌었어! 친구는 그대로 있어. 일요일에 다시 팔자!' : owned.length ? '누구를 팔까? 안 팔아도 괜찮아!' : '아직 팔 친구가 없어. 걸어서 만나자!', 'bank'),
      h('div', { class: 'card' }, h('b', {}, '묶어서 팔면 보너스!'),
        h('div', { class: 'dim fine' }, `같은 등급 ${bb.sameRarityCount}마리 +${Math.round(bb.sameRarity * 100)}%`),
        h('div', { class: 'dim fine' }, `흔함 + 희귀 + 전설 한 벌 +${Math.round(bb.fullSet * 100)}%`)),
      owned.length > 0 && h('div', { class: 'list' }, owned.map((c) => h('div', { class: `entry shop-row bg-${c.rarity}` },
            h('div', { class: 'shop-who' }, friendImg(c.id),
              h('div', {}, h('b', {}, c.name), h('div', { class: `rarity-${c.rarity}` }, `${RARITY_LABEL[c.rarity]} · ${DEFAULTS.economy.sellPrice[c.rarity]}원`),
                h('small', { class: 'dim' }, `${col[c.id]}마리 있어`))),
            h('div', { class: 'stepper' },
              h('button', { 'aria-label': '빼기', disabled: !sel[c.id], onclick: () => step(c.id, -1) }, '−'),
              h('b', {}, sel[c.id] || 0),
              h('button', { 'aria-label': '더하기', disabled: full || (sel[c.id] || 0) >= col[c.id], onclick: () => step(c.id, 1) }, '+'))))),
      chars.length > 0 && h('div', { class: 'card list' },
        h('div', { class: 'entry' }, h('span', {}, `기본 ${chars.length}마리`), h('b', {}, won(quote.base))),
        quote.bonuses.map((b) => h('div', { class: 'entry' }, h('span', {}, `${BONUS_LABEL[b.type]} ×${b.times}`), h('b', { class: 'amt in' }, `+${won(b.amount)}`))),
        h('div', { class: 'entry' }, h('b', {}, '받을 돈'), h('b', { class: 'amt in' }, won(quote.total)))),
      armed && h('div', { class: 'banner' }, gone.map((id) => friendImg(id, { cls: 'mini' })), h('div', {}, '마지막 한 마리야. 팔면 도감에서 사라져!')),
      sellBtn,
    );
  }

  function sell(quote) {
    if (quote.total > leftNow()) { armed = false; render(); return; }
    const col = ctx.profile.collection;
    if (!validateSelection(col, sel).ok) { ctx.toast('고른 친구를 다시 확인해 줘'); sel = {}; armed = false; render(); return; }
    const count = Object.values(sel).reduce((a, b) => a + b, 0);
    const sim = simNow();
    ctx.update((st) => updateActiveProfile(st, (p) => ({
      ...p,
      collection: applySale(p.collection, sel),
      ledger: append(p.ledger, makeEntry({ type: 'sell', amount: quote.total, ts: ctx.now(), note: `${count}마리 판매`, sim })),
    })));
    ctx.feedback.play('fanfare'); ctx.feedback.vibrate([80, 60, 80]);
    ctx.toast(`지갑에 ${won(quote.total)} 들어왔어!`);
    sel = {}; armed = false; render();
  }

  render();
}
