// 그림 도우미: 아이콘·인물·친구 그림과 짝꿍 말풍선. 그림 파일은 모두 저장소 안에 있다.
import { h } from './dom.js';
import { CHARACTER_POOL } from '../core/characters.js';
import { companionOf } from '../core/companions.js';
import { lookOf } from '../core/look.js';
import { heroSvg } from './hero.js';
import { oldHeroSvg } from './heroOld.js';

// 그림 고르기: 'new'(고운 점) 또는 'old'(예전의 굵은 점). app.js가 설정을 읽는 함수를 넣어 준다.
let styleOf = () => 'new';
export const bindArtStyle = (fn) => { styleOf = fn; };
export const isOldArt = () => styleOf() === 'old';

const nameOf = (id) => CHARACTER_POOL.find((c) => c.id === id)?.name ?? '';

// assets/ui의 그림. size를 주면 정사각형 아이콘, 없으면 class로 크기를 정한다.
export function art(name, size, cls = '') {
  const dir = isOldArt() && name.startsWith('prize-') ? 'assets/ui/old' : 'assets/ui';
  return h('img', { src: `${dir}/${name}.svg`, alt: '', class: size ? `ico ${cls}` : cls, ...(size ? { width: size, height: size } : {}) });
}
// 친구 그림. hidden이면 아직 못 만난 친구라 이름을 알려 주지 않는다.
export function friendImg(id, { cls = '', hidden = false, old = isOldArt() } = {}) {
  return h('img', { src: `assets/characters/${old ? 'old/' : ''}${id}.svg`, alt: hidden ? '아직 못 만난 친구' : nameOf(id), class: cls });
}
export function starRow(n, size = 18) {
  return h('span', { class: 'stars', role: 'img', 'aria-label': `별 ${n}개` }, Array.from({ length: n }, () => art('star', size)));
}
export const heroSrc = (look, pose, old = isOldArt()) => `data:image/svg+xml,${encodeURIComponent((old ? oldHeroSvg : heroSvg)(look, pose))}`;
// 내 캐릭터 그림(꾸민 모습). pose: front | walk | pass | run | tuck
export const heroImg = (ctx, pose, cls = '') => h('img', { src: heroSrc(lookOf(ctx.profile), pose), alt: '', class: cls });
// 짝꿍 그림. pose: face | wave | walk | pass | run | tuck | cheer | jump | bank. 동물 친구는 동작이 셋이라 가까운 것으로 바꾼다.
const POSE = { walk: 'walk', pass: 'pass', run: 'run', tuck: 'tuck', cheer: 'cheer', jump: 'cheer' };
export function buddyImg(ctx, pose, cls = '', id = undefined) {
  const c = companionOf(ctx.profile, id);
  const bipi = c.id === 'bipi';
  return h('img', { src: bipi ? `assets/ui/bipi-${pose}.svg` : `assets/companions/${c.id}-${POSE[pose] || 'stand'}.svg`, alt: '', class: `${cls}${bipi && pose === 'face' ? '' : ' animal'}` });
}
// 짝꿍이 하는 말
export function say(ctx, text, pose = 'face') {
  return h('div', { class: 'say' }, buddyImg(ctx, pose, 'ico'), h('p', {}, text));
}
// 배경 + 겹치는 요소
export function scene(bg, cls, ...children) {
  return h('div', { class: `scene ${cls}` }, art(`scene-${bg}`, 0, 'bg'), children);
}
export const backBar = (ctx, icon, title) => h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, art(icon, 26), title));
