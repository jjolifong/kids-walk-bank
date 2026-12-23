// 그림 도우미: 아이콘·인물·친구 그림과 비피 말풍선. 그림 파일은 모두 저장소 안에 있다.
import { h } from './dom.js';
import { CHARACTER_POOL } from '../core/characters.js';

const nameOf = (id) => CHARACTER_POOL.find((c) => c.id === id)?.name ?? '';

// assets/ui의 그림. size를 주면 정사각형 아이콘, 없으면 class로 크기를 정한다.
export function art(name, size, cls = '') {
  return h('img', { src: `assets/ui/${name}.svg`, alt: '', class: size ? `ico ${cls}` : cls, ...(size ? { width: size, height: size } : {}) });
}
// 친구 그림. hidden이면 아직 못 만난 친구라 이름을 알려 주지 않는다.
export function friendImg(id, { cls = '', hidden = false } = {}) {
  return h('img', { src: `assets/characters/${id}.svg`, alt: hidden ? '아직 못 만난 친구' : nameOf(id), class: cls });
}
export function starRow(n, size = 18) {
  return h('span', { class: 'stars', role: 'img', 'aria-label': `별 ${n}개` }, Array.from({ length: n }, () => art('star', size)));
}
// 비피가 하는 말. pose: face | cheer | jump | bank …
export function say(text, pose = 'face') {
  return h('div', { class: 'say' }, art(`bipi-${pose}`, 48), h('p', {}, text));
}
// 배경 + 겹치는 요소
export function scene(bg, cls, ...children) {
  return h('div', { class: `scene ${cls}` }, art(`scene-${bg}`, 0, 'bg'), children);
}
export const backBar = (ctx, icon, title) => h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, art(icon, 26), title));
