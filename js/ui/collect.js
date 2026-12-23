// ② 수집(임시 간이 버전) · 실패 화면. Phase 3에서 카메라 AR·도감·가방으로 확장.
// 칸마다 확보한 보상(친구 또는 💰 돈 주머니)을 차례로 연다. 하나 열 때마다 저장해서 앱이 꺼져도 이어진다.
// 걷는 중에는 미션 화면 위에 겹쳐 열리고(args.onDone), 미션 뒤에는 홈·미션 화면에서 단독으로 열린다.
import { h, won, show, push } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { updateActiveProfile, pendingItems } from '../core/state.js';
import { makeEntry, append } from '../core/ledger.js';
import { takeFirst } from '../core/reward.js';
import { addHalf } from '../core/coop.js';
import { halfIcon, SIDE_LABEL } from './half.js';

const byId = (id) => CHARACTER_POOL.find((c) => c.id === id);

export function collectScreen(ctx, root, args = {}) {
  const start = ctx.profile.pending;
  const inMission = !!args.onDone;                 // 걷는 중에 연 경우: 끝나면 미션 화면으로 돌아간다
  const leave = args.onDone || (() => ctx.go('home'));
  const slotsIn = (list) => list.filter((x) => x.kind !== 'half').length;   // 협동 반쪽은 칸 수에 넣지 않는다
  const total = args.finished?.total ?? start?.total ?? slotsIn(pendingItems(start));
  const sim = !!start?.sim;
  const avgKmh = args.finished?.avgKmh ?? start?.avgKmh ?? null;
  // 목표를 다 걸었나. 표시가 없는 예전 저장본은 성공한 미션에서만 만들어졌다.
  const complete = !!args.finished || (start?.complete ?? !pendingItems(start).some((x) => x.slot));
  if (!pendingItems(start).length) {
    if (start) ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, pending: null })));
    if (args.finished) show(root, footer()); else leave();
    return;
  }
  showNext();

  // 하나를 연 뒤의 아래쪽: 남았으면 [다음], 다 열었으면 완료 안내
  function footer() {
    const left = pendingItems(ctx.profile.pending).length;
    if (left) return h('button', { class: 'primary', onclick: showNext }, `다음 친구 만나기 ▶ (${left}번 남음)`);
    if (inMission) return h('button', { class: 'primary', onclick: leave }, '▶ 이어서 걷기');
    if (!complete) return [
      h('div', { class: 'card center' }, h('b', {}, '여기까지 만난 친구는 모두 내 친구!'),
        h('div', { class: 'dim' }, '🏪 상점은 목표를 끝까지 걸은 날에 열려요.')),
      h('button', { class: 'primary', onclick: leave }, '🏠 홈으로')];
    return [
      h('div', { class: 'card center' }, h('h2', {}, '🎉 오늘 목표 완료!'),
        h('div', { class: 'dim' }, `${total}칸을 모두 걸었어요. ${avgKmh && avgKmh <= DEFAULTS.gps.maxSpeedKmh ? '평균 ' + avgKmh.toFixed(1) + 'km/h' : ''}`),
        h('div', { class: 'dim' }, '🏪 상점이 열렸어요! 친구를 팔 수 있어요.')),
      h('button', { class: 'primary', onclick: () => ctx.go('shop') }, '🏪 상점 가기'), h('button', { onclick: () => ctx.go('home') }, '🏠 홈으로'),
    ];
  }

  // 협동 보상 반쪽: 한 번 터치해서 연다
  function showHalf(item) {
    const { coopSide, coopName } = ctx.state.settings;
    const btn = h('button', { class: 'creature', 'aria-label': '선물 상자 열기', onclick: () => {
      btn.disabled = true;
      ctx.update((st) => updateActiveProfile(st, (p) => ({
        ...p,
        pending: takeFirst(p.pending),
        coopHalves: addHalf(p.coopHalves, item.weekStart, ctx.now(), sim),
      })));
      ctx.feedback.play('fanfare'); ctx.feedback.vibrate([100, 60, 100, 60, 300]);
      show(root,
        h('div', { class: 'reveal card center' }, h('h2', {}, `🎊 ${coopName} 반쪽을 찾았어요!`), halfIcon(coopSide, { big: true }),
          h('b', {}, `${SIDE_LABEL[coopSide]} 반쪽`), h('div', { class: 'dim' }, `형제의 반쪽과 합치면 ${coopName}! 두 폰을 부모님께 보여 주세요.`)),
        footer());
    } }, '🎁');
    show(root,
      h('div', { class: 'banner' }, '👀 멈춰 섰나요? 주변을 확인하고 화면을 보세요.'),
      h('div', { class: 'center' }, h('h2', {}, '깜짝 선물이 나타났어요!'), h('div', { class: 'dim' }, '1번 톡!')),
      h('div', { class: 'stage' }, btn));
  }

  function showNext() {
    const items = pendingItems(ctx.profile.pending);
    if (!items.length) { leave(); return; }
    const item = items[0];
    if (item.kind === 'half') { showHalf(item); return; }
    const number = item.slot ?? total - slotsIn(items) + 1;
    const isPouch = item.kind === 'pouch';
    const ch = isPouch ? null : byId(item.charId);
    const need = isPouch ? 1 : DEFAULTS.collectTapsNeeded;
    let taps = 0;

    const dots = h('div', { class: 'dots' });
    const renderDots = () => dots.replaceChildren(...Array.from({ length: need }, (_, i) => h('span', {}, i < taps ? '⭐' : '☆')));
    renderDots();

    const creature = h('button', { class: 'creature', 'aria-label': isPouch ? '돈 주머니 열기' : '캐릭터 터치' }, isPouch ? '💰' : ch.emoji);
    creature.addEventListener('click', () => {
      if (taps >= need) return;            // 이미 열었으면 무시(연타로 두 번 받는 것 방지)
      taps++;
      ctx.feedback.play('pop'); ctx.feedback.vibrate(40);
      creature.classList.remove('hit'); void creature.offsetWidth; creature.classList.add('hit');
      renderDots();
      if (taps >= need) collected();
    });

    show(root,
      h('div', { class: 'banner' }, '👀 멈춰 섰나요? 주변을 확인하고 화면을 보세요.'),
      h('div', { class: 'center' },
        h('h2', {}, `신호 포착 ${number}/${total}! ${isPouch ? '주머니를 열어요' : '터치해서 잡아요'}`),
        h('div', { class: 'dim' }, `${need}번 톡${'톡'.repeat(need - 1)}!${item.stars > 0 ? '  ' + '⭐'.repeat(item.stars) : ''}`)),
      h('div', { class: 'stage' }, creature),
      dots,
    );

    function collected() {
      const wasNew = !isPouch && !(ctx.profile.collection[ch.id] > 0);
      ctx.update((st) => updateActiveProfile(st, (p) => ({
        ...p,
        pending: takeFirst(p.pending),
        collection: isPouch ? p.collection : { ...p.collection, [ch.id]: (p.collection[ch.id] || 0) + 1 },
        ledger: isPouch ? append(p.ledger, makeEntry({ type: 'find', amount: item.amount, ts: ctx.now(), note: '돈 주머니', sim, account: 'wallet' })) : p.ledger,
      })));
      ctx.feedback.play('fanfare'); ctx.feedback.vibrate([100, 60, 100, 60, 300]);
      creature.classList.add('gone');
      setTimeout(() => {
        show(root,
          h('div', { class: 'reveal card center' },
            isPouch
              ? [h('h2', {}, '💰 돈 주머니를 찾았어요!'), h('div', { class: 'emoji' }, '💰'), h('div', { class: 'big-money' }, `+${won(item.amount)}`), h('div', { class: 'dim' }, '👛 지갑에 들어왔어요')]
              : [h('h2', {}, wasNew ? '🎉 새 친구를 만났어요!' : '또 만났어요!'), h('div', { class: 'emoji' }, ch.emoji), h('h2', {}, ch.name),
                 h('div', { class: `rarity-${ch.rarity}`, style: { fontWeight: 800 } }, RARITY_LABEL[ch.rarity]),
                 !wasNew && h('div', { class: 'dim' }, `지금까지 ${ctx.profile.collection[ch.id]}번 만났어요`)],
            item.stars > 0 && h('div', { class: 'banner' }, `${'⭐'.repeat(item.stars)} 이 칸을 빠르게 걸어서 좋은 친구가 잘 나오는 걸음이었어요`)),
          footer(),
        );
      }, 500);
    }
  }
}

// 안전 상한(오래 켜 둠)으로 끝났을 때. 보상은 없다.
export function failScreen(ctx, root, args = {}) {
  const canRetry = (ctx.state.settings.simMode && ctx.parentUnlocked) || args.remainingToday > 0;
  push(root,
    h('div', { class: 'card center' },
      h('h2', {}, '⏰ 미션이 끝났어요'),
      h('div', { class: 'dim' }, args.slots > 0 ? '너무 오래 지나서 미션이 멈췄어요. 채운 칸의 친구는 만날 수 있어요.' : '너무 오래 지나서 미션이 멈췄어요. 이번에는 보상이 없어요.')),
    pendingItems(ctx.profile.pending).length > 0 ? h('button', { class: 'primary', onclick: () => ctx.go('collect') }, '🐾 친구 만나러 가기')
      : canRetry ? h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.go('mission'); } }, '🔁 다시 도전')
             : h('div', { class: 'card dim center' }, '오늘 미션은 다 했어요. 내일 또 만나요!'),
    h('button', { onclick: () => ctx.go('home') }, '🏠 홈으로'),
  );
}
