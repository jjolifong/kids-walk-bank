// 꾸미기: [나]는 이름·머리·옷·소품·그림(굵은 점과 고운 점), [짝꿍]은 함께 걸을 짝꿍과 이름. 랜덤박스 상품은 뽑아야 열리고, 나머지는 모두 공짜다. 언제든 바꿀 수 있다.
import { h, show } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { COMPANIONS, companionOf, isCompanionOpen, chooseCompanion, renameCompanion } from '../core/companions.js';
import { PARTS, lookOf, choosePart, renameProfile, isLocked } from '../core/look.js';
import { levelOf } from '../core/level.js';
import { updateActiveProfile } from '../core/state.js';
import { km, levelCard } from './level.js';
import { art, backBar, buddyImg, friendImg, heroImg, heroSrc, isOldArt, scene } from './art.js';

// 한 번에 보여 주는 묶음: 모양 칸과(있으면) 색 칸
const GROUPS = [
  { label: '이름' },
  { part: 'hair', label: '머리', color: 'hairColor' }, { part: 'outfit', label: '옷', color: 'outfitColor' },
  { part: 'hat', label: '모자' }, { part: 'face', label: '얼굴' }, { part: 'back', label: '등' },
  { label: '그림', art: true },
];

export function dressupScreen(ctx, root, args = {}) {
  let who = args.tab === 'buddy' ? 'buddy' : 'me';
  const named = (p) => p.name !== renameProfile(p, '').name;
  let group = GROUPS.find((g) => g.part && g.part === args.part) || GROUPS[named(ctx.profile) ? 1 : 0];   // 아직 이름을 안 지었으면 이름부터
  const save = (fn) => ctx.update((st) => updateActiveProfile(st, fn));
  const pop = () => { ctx.feedback.play('pop'); ctx.feedback.vibrate(40); };

  // 이름 짓기 칸 (나·짝꿍 공용)
  function nameCard(label, value, isDefault, rename) {
    const input = h('input', { type: 'text', maxLength: DEFAULTS.companionNameMax, value, 'aria-label': label });
    const done = () => { rename(input.value); render(); };
    return h('div', { class: 'card list' },
      h('label', { class: 'field' }, h('span', { class: 'dim' }, `${label} (${DEFAULTS.companionNameMax}글자까지)`), input),
      h('div', { class: 'row' },
        !isDefault && h('button', { onclick: () => { input.value = ''; done(); } }, '원래 이름으로'),
        h('button', { onclick: done }, '이름 정하기')));
  }

  function optionCell(o, look, level) {
    const { part } = group; const on = look[part] === o.id;
    if (o.prize && isLocked(o, level, ctx.profile.claw.items)) {
      return h('button', { class: 'cell pick lock', onclick: () => ctx.toast('랜덤박스에서 뽑으면 입을 수 있어!') },
        h('img', { src: heroSrc({ ...look, [part]: o.id }), alt: '' }), h('b', {}, art('lock', 18), o.name), h('small', {}, '랜덤박스 상품'));
    }
    if (isLocked(o, level, ctx.profile.claw.items)) {
      return h('button', { class: 'cell pick lock', onclick: () => ctx.toast(`모두 ${km(DEFAULTS.levels[o.level - 1].needM)} 걸으면 열려!`) },
        h('img', { src: heroSrc({ ...look, [part]: o.id }), alt: '' }), h('b', {}, art('lock', 18), o.name), h('small', {}, `Lv.${o.level} 선물`));
    }
    return h('button', { class: `cell pick${on ? ' on' : ''}`, 'aria-pressed': String(on), onclick: () => { save((p) => choosePart(p, part, o.id)); pop(); render(); } },
      h('img', { src: heroSrc({ ...look, [part]: o.id }), alt: '' }), h('b', {}, o.name));
  }

  // 그림 고르기: 이 폰의 주인공·꾸미기·상품·도감 친구가 함께 바뀐다
  function styleCell(old, label, note, look) {
    const on = isOldArt() === old;
    return h('button', { class: `cell pick${on ? ' on' : ''}`, 'aria-pressed': String(on), onclick: () => { ctx.update((st) => ({ ...st, settings: { ...st.settings, artStyle: old ? 'old' : 'new' } })); pop(); render(); } },
      h('img', { class: 'big', src: heroSrc(look, 'front', old), alt: '' }), h('span', { class: 'trio' }, ['c01', 'r01', 'l01'].map((id) => friendImg(id, { old }))), h('b', {}, label), h('small', {}, note));
  }

  function me() {
    const p = ctx.profile; const look = lookOf(p); const { level } = levelOf(p);
    return [
      h('div', { class: 'chips' }, GROUPS.map((g) => h('button', { class: `tab${g === group ? ' active' : ''}`, 'aria-pressed': String(g === group), onclick: () => { group = g; render(); } }, g.label))),
      group.color && h('div', { class: 'swatches' }, PARTS[group.color].map((c) => {
        const on = look[group.color] === c.id;
        return h('button', { class: on ? 'on' : '', style: { background: c.main }, 'aria-label': `${group.label} 색 ${c.name}`, 'aria-pressed': String(on), onclick: () => { save((x) => choosePart(x, group.color, c.id)); pop(); render(); } });
      })),
      group.part && h('div', { class: 'grid' }, PARTS[group.part].filter((o) => !o.prize || ctx.state.settings.clawOn || ctx.profile.claw.items.some((x) => x.id === o.id)).map((o) => optionCell(o, look, level))),
      group.art && h('div', { class: 'grid duo' }, styleCell(true, '굵은 점', '예전 그림', look), styleCell(false, '고운 점', '지금 그림', look)),
      !group.part && !group.art && nameCard('내 이름 짓기', p.name, !named(p), (text) => { save((x) => renameProfile(x, text)); ctx.toast(`이제 ${ctx.profile.name}!`); }),
      !group.part && !group.art && levelCard(ctx),
    ];
  }

  function buddy() {
    const now = companionOf(ctx.profile);
    return [
      h('div', { class: 'grid' }, COMPANIONS.map((c) => {
        if (!isCompanionOpen(ctx.profile, c.id)) {
          return h('button', { class: 'cell pick lock', onclick: () => ctx.toast(`모두 ${km(DEFAULTS.levels[c.level - 1].needM)} 걸으면 열려! 보물 상자에서 먼저 만날 수도 있어!`) },
            buddyImg(ctx, 'wave', '', c.id), h('b', {}, art('lock', 18), c.name), h('small', {}, `Lv.${c.level} 짝꿍`));
        }
        const mine = companionOf(ctx.profile, c.id); const on = c.id === now.id;
        return h('button', { class: `cell pick${on ? ' on' : ''}`, 'aria-pressed': String(on), onclick: () => { save((p) => chooseCompanion(p, c.id)); pop(); render(); } },
          buddyImg(ctx, 'wave', '', c.id), h('b', {}, mine.name), h('small', {}, on ? '내 짝꿍!' : '고르기'));
      })),
      nameCard('짝꿍 이름 지어 주기', now.name, now.name === now.defaultName, (text) => { save((p) => renameCompanion(p, now.id, text)); ctx.toast(`이제 ${companionOf(ctx.profile).name}!`); }),
    ];
  }

  function render() {
    const tab = (id, label) => h('button', { class: `tab${who === id ? ' active' : ''}`, 'aria-pressed': String(who === id), onclick: () => { who = id; render(); } }, label);
    show(root,
      backBar(ctx, 'cap', '꾸미기'),
      h('div', { class: 'dress-top' },
        scene('walk', 'buddy-scene', heroImg(ctx, 'front', 'who hero'), buddyImg(ctx, 'wave', 'who buddy bounce'),
          h('div', { class: 'names' }, h('b', {}, ctx.profile.name), h('b', {}, companionOf(ctx.profile).name))),
        h('div', { class: 'row' }, tab('me', '나'), tab('buddy', '짝꿍'))),
      who === 'me' ? me() : buddy(),
      h('button', { class: 'primary', onclick: () => ctx.go('home') }, '다 꾸몄어!'));
  }
  render();
}
