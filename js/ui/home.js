import { h, won } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { balance } from '../core/ledger.js';
import { missionsToday } from '../core/state.js';
import { CHARACTER_POOL } from '../core/characters.js';

export function homeScreen(ctx, root) {
  const s = ctx.state.settings;
  const p = ctx.profile;
  const preset = DEFAULTS.presets[s.preset];
  const simActive = s.simMode && ctx.parentUnlocked;
  const doneToday = missionsToday(p, ctx.now());
  const limitReached = !simActive && doneToday >= s.dailyMissionLimit;
  const hasPending = !!p.pending;
  const owned = Object.keys(p.collection).length;

  let startBtn;
  if (hasPending) {
    startBtn = h('button', { class: 'primary', onclick: () => ctx.go('collect') }, '📡 신호 포착! 수집하러 가기');
  } else if (limitReached) {
    startBtn = h('button', { class: 'primary', disabled: true }, '😴 오늘은 다 했어요');
  } else {
    startBtn = h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.go('mission'); } }, '🚀 미션 시작');
  }

  root.append(
    h('div', { class: 'topbar' },
      h('h2', {}, `${p.avatar} ${p.name}`),
      simActive && h('span', { class: 'sim-badge' }, '🧪 시뮬레이션')),
    h('div', { class: 'card' },
      h('div', { class: 'dim center' }, '내 통장'),
      h('div', { class: 'big-money' }, won(balance(p.ledger)))),
    h('div', { class: 'radar idle', style: { '--pct': 0 } }, h('div', { class: 'rings' }), h('div', { class: 'sweep' }),
      h('div', { class: 'pct' }, '📡')),
    h('div', { class: 'center' },
      h('b', {}, `${preset.label} 미션`), h('div', { class: 'dim' }, `${preset.distanceM}m · ${Math.round(preset.timeLimitSec / 60)}분 · 시속 ${preset.minSpeedKmh}km 이상`),
      h('div', { class: 'dim' }, simActive ? '시뮬레이션은 횟수 제한이 없어요' : `오늘 ${doneToday}/${s.dailyMissionLimit}번 했어요`)),
    startBtn,
    h('div', { class: 'row' },
      h('button', { onclick: () => ctx.go('bank') }, '🏦 은행'),
      h('button', { onclick: () => ctx.go('collection') }, `📖 친구들 ${owned}/${CHARACTER_POOL.length}`)),
    h('button', { class: 'small', onclick: () => ctx.go('parent') }, '🔒 부모님'),
  );
}
