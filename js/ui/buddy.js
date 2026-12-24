// 동행 친구 고르기: 여섯 친구 중 하나를 골라 함께 걷고, 이름을 지어 준다. 언제든 공짜로 바꿀 수 있다.
import { h, show } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { COMPANIONS, companionOf, chooseCompanion, renameCompanion } from '../core/companions.js';
import { updateActiveProfile } from '../core/state.js';
import { backBar, buddyImg, say, scene, art } from './art.js';

export function buddyScreen(ctx, root) {
  const save = (fn) => ctx.update((st) => updateActiveProfile(st, fn));

  function pick(id) {
    save((p) => chooseCompanion(p, id));
    ctx.feedback.play('pop'); ctx.feedback.vibrate(40);
    render();
  }

  function render() {
    const now = companionOf(ctx.profile);
    const name = h('input', { type: 'text', maxLength: DEFAULTS.companionNameMax, value: now.name, 'aria-label': '동행 친구 이름' });
    const rename = () => {
      save((p) => renameCompanion(p, now.id, name.value));
      ctx.toast(`이제 ${companionOf(ctx.profile).name}!`); render();
    };
    show(root,
      backBar(ctx, 'cap', '동행 친구'),
      say(ctx, '누구랑 같이 걸을까?', 'cheer'),
      scene('walk', 'buddy-scene', art('hero-walk', 0, 'who hero'), buddyImg(ctx, 'walk', 'who buddy bounce')),
      h('div', { class: 'grid' }, COMPANIONS.map((c) => {
        const mine = companionOf(ctx.profile, c.id); const on = c.id === now.id;
        return h('button', { class: `cell pick${on ? ' on' : ''}`, 'aria-pressed': String(on), onclick: () => pick(c.id) },
          buddyImg(ctx, 'wave', '', c.id), h('b', {}, mine.name), h('small', {}, on ? '같이 걷는 중' : '고르기'));
      })),
      h('div', { class: 'card list' },
        h('label', { class: 'field' }, h('span', { class: 'dim' }, `이름 지어 주기 (${DEFAULTS.companionNameMax}글자까지)`), name),
        h('div', { class: 'row' },
          now.name !== now.defaultName && h('button', { onclick: () => { name.value = ''; rename(); } }, '원래 이름으로'),
          h('button', { onclick: rename }, '이름 정하기'))),
      h('button', { class: 'primary', onclick: () => ctx.go('home') }, '좋아, 같이 가자!'));
  }
  render();
}
