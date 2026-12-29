// 레벨 표시: 다음 레벨까지 막대와 레벨 업 축하
import { h } from './dom.js';
import { levelOf } from '../core/level.js';
import { giftsAt } from '../core/look.js';
import { art, buddyImg, heroImg } from './art.js';

// 1840m → '1.8km', 20000m → '20km'. 남은 거리는 0km로 보이지 않게 올림한다.
export const km = (m) => `${Math.ceil(m / 100) / 10}km`;

export function levelCard(ctx) {
  const v = levelOf(ctx.profile);
  return h('div', { class: 'card list level-card' },
    h('div', { class: 'goal-head' }, h('b', {}, `Lv.${v.level} ${v.title}`), v.next && h('span', { class: 'dim fine' }, `다음은 ${v.next.title}`)),
    h('div', { class: 'bar money', role: 'progressbar', 'aria-label': '다음 레벨까지', 'aria-valuenow': v.pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: `${v.pct}%` } })),
    h('div', { class: 'dim fine' }, v.next ? `지금까지 ${Math.floor(v.walkedM / 100) / 10}km 걸었어! ${km(v.next.leftM)} 더 걸으면 Lv.${v.next.level}` : `지금까지 ${Math.floor(v.walkedM / 100) / 10}km! 가장 높은 레벨이야. 정말 대단해!`));
}

// 레벨이 오른 순간의 축하 화면. from: 오르기 전 레벨
export function levelUpOverlay(ctx, from, onClose) {
  const v = levelOf(ctx.profile);
  const gifts = []; for (let l = from + 1; l <= v.level; l += 1) gifts.push(...giftsAt(l));
  return h('div', { class: 'overlay level-up', role: 'dialog', 'aria-label': '레벨 업' },
    h('div', { class: 'card win center' }, h('span', { class: 'pill green' }, '레벨 업!'), h('h2', {}, `Lv.${v.level} ${v.title}`)),
    h('div', { class: 'level-pair' }, heroImg(ctx, 'front', 'hero'), buddyImg(ctx, 'jump', 'bounce')),
    h('div', { class: 'card center' }, gifts.length ? `새 선물이 열렸어: ${gifts.map((g) => g.name).join(', ')}!` : `지금까지 ${Math.floor(v.walkedM / 100) / 10}km나 걸었어!`),
    gifts.length > 0 && h('button', { class: 'primary', onclick: () => ctx.go('dressup') }, art('gift', 26), '입어 보러 가기'),
    h('button', { class: gifts.length ? 'quiet' : 'primary', onclick: onClose }, '좋아!'));
}
