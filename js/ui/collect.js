// ② 수집(임시 간이 버전) · 실패 화면. Phase 3에서 카메라 AR·도감·가방으로 확장.
import { h, won } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { updateActiveProfile } from '../core/state.js';

const byId = (id) => CHARACTER_POOL.find((c) => c.id === id);

export function collectScreen(ctx, root) {
  const pending = ctx.profile.pending;
  if (!pending) { ctx.go('home'); return; }
  const ch = byId(pending.charId);
  const need = DEFAULTS.collectTapsNeeded;
  let taps = 0;

  const dots = h('div', { class: 'dots' });
  const renderDots = () => dots.replaceChildren(...Array.from({ length: need }, (_, i) => h('span', {}, i < taps ? '⭐' : '☆')));
  renderDots();

  const creature = h('button', { class: 'creature', 'aria-label': '캐릭터 터치' }, ch.emoji);
  creature.addEventListener('click', () => {
    taps++;
    ctx.feedback.play('pop'); ctx.feedback.vibrate(40);
    creature.classList.remove('hit'); void creature.offsetWidth; creature.classList.add('hit');
    renderDots();
    if (taps >= need) collected();
  });

  root.append(
    h('div', { class: 'banner' }, '👀 멈춰 섰나요? 주변을 확인하고 화면을 보세요.'),
    h('div', { class: 'center' }, h('h2', {}, '신호 포착! 터치해서 잡아요'), h('div', { class: 'dim' }, `${need}번 톡톡톡!`)),
    h('div', { class: 'stage' }, creature),
    dots,
  );

  function collected() {
    const wasNew = !(ctx.profile.collection[ch.id] > 0);
    ctx.update((st) => updateActiveProfile(st, (p) => ({
      ...p, pending: null, collection: { ...p.collection, [ch.id]: (p.collection[ch.id] || 0) + 1 },
    })));
    ctx.feedback.play('fanfare'); ctx.feedback.vibrate([100, 60, 100, 60, 300]);
    creature.classList.add('gone');
    setTimeout(() => {
      root.replaceChildren(
        h('div', { class: 'reveal card center' },
          h('h2', {}, wasNew ? '🎉 새 친구를 만났어요!' : '또 만났어요!'),
          h('div', { class: 'emoji' }, ch.emoji),
          h('h2', {}, ch.name),
          h('div', { class: `rarity-${ch.rarity}`, style: { fontWeight: 800 } }, RARITY_LABEL[ch.rarity]),
          !wasNew && h('div', { class: 'dim' }, `지금까지 ${ctx.profile.collection[ch.id]}번 만났어요`)),
        h('div', { class: 'card center' },
          pending.wage > 0
            ? [h('div', { class: 'dim' }, '미션 보상이 👛 지갑에 들어왔어요'), h('div', { class: 'big-money' }, `+${won(pending.wage)}`)]
            : h('div', { class: 'dim' }, '잘했어요!')),
        h('button', { class: 'primary', onclick: () => ctx.go('home') }, '🏠 홈으로'),
      );
    }, 500);
  }
}

export function failScreen(ctx, root, args = {}) {
  const ch = args.comfortId ? byId(args.comfortId) : null;
  const canRetry = ctx.state.settings.simMode && ctx.parentUnlocked
    ? true
    : args.remainingToday > 0;
  root.append(
    h('div', { class: 'card center' },
      h('h2', {}, '😢 아깝다!'),
      h('div', { class: 'dim' }, '시간이 다 됐어요. 다음엔 꼭 성공할 수 있어요!'),
      ch && [h('div', { class: 'reveal' }, h('div', { class: 'emoji' }, ch.emoji)),
             h('div', {}, `위로 선물: ${ch.name}${args.comfortNew ? ' (새 친구!)' : ''}`)]),
    canRetry ? h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.go('mission'); } }, '🔁 다시 도전')
             : h('div', { class: 'card dim center' }, '오늘 미션은 다 했어요. 내일 또 만나요!'),
    h('button', { onclick: () => ctx.go('home') }, '🏠 홈으로'),
  );
}
