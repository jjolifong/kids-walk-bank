import { h, push } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { moneyBar } from './moneybar.js';
import { missionsToday, isShopOpen, pendingItems } from '../core/state.js';
import { slotCount, isResumable } from '../core/mission.js';
import { loadCheckpoint, clearCheckpoint } from '../device/storage.js';
import { CHARACTER_POOL } from '../core/characters.js';

export function homeScreen(ctx, root) {
  const s = ctx.state.settings;
  const p = ctx.profile;
  const simActive = s.simMode && ctx.parentUnlocked;
  const doneToday = missionsToday(p, ctx.now());
  const limitReached = !simActive && doneToday >= s.dailyMissionLimit;
  const hasPending = pendingItems(p.pending).length > 0;
  const shopOpen = isShopOpen(p, ctx.now(), ctx.parentUnlocked);
  const slots = slotCount(s.distanceM, s.slotM);
  const cp = loadCheckpoint();
  const resumable = !hasPending && isResumable(cp, ctx.now());
  const owned = Object.keys(p.collection).length;

  let startBtn;
  if (resumable) {
    const m = cp.mission;
    startBtn = h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.go('mission', { resume: true }); } },
      `▶ 걷던 미션 이어하기 (${m.slots.length}/${m.slotsTotal}칸 · ${Math.round(m.effectiveM)}m)`);
  } else if (hasPending) {
    startBtn = h('button', { class: 'primary', onclick: () => ctx.go('collect') }, '📡 신호 포착! 수집하러 가기');
  } else if (limitReached) {
    startBtn = h('button', { class: 'primary', disabled: true }, '😴 오늘은 다 했어요');
  } else {
    startBtn = h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.go('mission'); } }, '🚀 미션 시작');
  }

  push(root, 
    h('div', { class: 'topbar' },
      h('h2', {}, `${p.avatar} ${p.name}`),
      simActive && h('span', { class: 'sim-badge' }, '🧪 시뮬레이션')),
    moneyBar(ctx, { big: true }),
    h('div', { class: 'radar idle', style: { '--pct': 0 } }, h('div', { class: 'rings' }), h('div', { class: 'sweep' }),
      h('div', { class: 'pct' }, '📡')),
    h('div', { class: 'center' },
      h('b', {}, `${s.distanceM}m 걷기`), h('div', { class: 'dim' }, `시속 ${s.minSpeedKmh}km 이상으로 · 시간 제한 없음`),
      h('div', { class: 'dim' }, `${s.slotM}m마다 신호 포착 (모두 ${slots}번)`),
      h('div', { class: 'dim' }, `⭐ 한 칸을 평균 ${s.star1Kmh}km/h 이상으로 걸으면 좋은 친구가 더 잘 나와요 (${s.star2Kmh}km/h 이상이면 ⭐⭐)`),
      h('div', { class: 'dim' }, simActive ? '시뮬레이션은 횟수 제한이 없어요' : `오늘 ${doneToday}/${s.dailyMissionLimit}번 했어요`)),
    startBtn,
    resumable && h('button', { class: 'small', onclick: () => { clearCheckpoint(); ctx.toast('걷던 미션을 버렸어요'); ctx.go('home'); } }, '이어하기 대신 새로 시작할래요'),
    h('div', { class: 'card dim center', style: { fontSize: '15px' } }, '💡 음악은 미션 전에 틀어요. 다른 앱으로 가면 기록이 멈춰요(분할 화면은 괜찮아요).'),
    h('div', { class: 'row' },
      h('button', { onclick: () => ctx.go('shop') }, shopOpen ? '🏪 상점' : '🏪 상점 🔒'),
      h('button', { onclick: () => ctx.go('bank') }, '🏦 은행')),
    !shopOpen && h('div', { class: 'dim center', style: { fontSize: '15px' } }, '상점은 오늘 목표를 걸은 뒤에 열려요'),
    h('div', { class: 'row' },
      h('button', { onclick: () => ctx.go('collection') }, `📖 친구들 ${owned}/${CHARACTER_POOL.length}`)),
    h('button', { class: 'small', onclick: () => ctx.go('parent') }, p.withdrawRequest ? '🔒 부모님 · 💸 출금 요청 1건' : '🔒 부모님'),
  );
}
