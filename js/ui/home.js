import { h, push } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { moneyBar } from './moneybar.js';
import { missionsUsedToday, isShopOpen, pendingItems } from '../core/state.js';
import { isResumable } from '../core/mission.js';
import { loadCheckpoint, clearCheckpoint } from '../device/storage.js';
import { unusedCoupons } from '../core/phoneTime.js';
import { batteryRow } from './battery.js';
import { updateNotice } from './offline.js';
import { CHARACTER_POOL } from '../core/characters.js';
import { companionOf } from '../core/companions.js';
import { levelOf } from '../core/level.js';
import { art, buddyImg, heroImg, friendImg, scene, starRow } from './art.js';

// 황금열쇠로 하는 인형뽑기
function clawButton(ctx) {
  const { claw } = ctx.profile; const n = claw.keys.length;
  if (!ctx.state.settings.clawOn && !n && !claw.prize) return null;
  return h('button', { class: 'claw-go', onclick: () => ctx.go('claw') }, art('claw', 30), '인형뽑기',
    h('span', { class: `pill${n || claw.prize ? ' gold' : ''}` }, claw.prize ? '상자가 기다려!' : [art('key', 20), `${n}개`]));
}

// 폰 시간 배터리와, 부모가 [사용함]을 누를 때까지 남아 있는 쿠폰
function phoneCard(ctx) {
  const s = ctx.state.settings; const { cells } = ctx.profile.phone;
  const coupons = unusedCoupons(ctx.profile.phone);
  if (!s.phoneOn && !coupons.length) return null;
  return h('div', { class: 'card center list' },
    coupons.map((c) => h('div', { class: 'coupon' }, art('phone', 0, 'phone'), h('b', {}, `폰 ${c.minutes}분 쿠폰${c.sim ? ' 🧪' : ''}`))),
    coupons.length > 0 && h('div', { class: 'dim' }, '부모님께 보여 드리고 써!'),
    s.phoneOn && [batteryRow(cells.length), h('b', { class: 'fine' }, `매일 1칸 > ${DEFAULTS.phone.cells}칸 채우면 ${s.phoneMinutes}분 보너스`)]);
}

// 걷던 거리를 버리고 새로 시작. 잘못 눌러 잃지 않게 두 번 눌러야 한다.
function restartBtn(ctx) {
  let armed = false;
  const btn = h('button', { class: 'small', onclick: () => {
    if (armed) { clearCheckpoint(); ctx.go('home'); return; }
    armed = true; btn.textContent = '걸은 거리가 사라져! 한 번 더 누르면 새로 시작';
    setTimeout(() => { armed = false; btn.textContent = '처음부터 새로 할래'; }, 3000);
  } }, '처음부터 새로 할래');
  return btn;
}

export function homeScreen(ctx, root) {
  const s = ctx.state.settings;
  const p = ctx.profile;
  const buddy = companionOf(p);
  const lv = levelOf(p.ledger);
  const dress = (tab) => () => ctx.go('dressup', { tab });
  const simActive = s.simMode && ctx.parentUnlocked;
  const doneToday = missionsUsedToday(p, ctx.now());
  const limitReached = !simActive && doneToday >= s.dailyMissionLimit;
  const hasPending = pendingItems(p.pending).length > 0;
  const shopOpen = isShopOpen(p, ctx.now(), ctx.parentUnlocked);
  const cp = loadCheckpoint();
  const resumable = !simActive && isResumable(cp, ctx.now());
  const walkedM = resumable ? Math.floor(cp.mission.effectiveM) : 0;
  const owned = Object.keys(p.collection).length;

  const lastFriend = CHARACTER_POOL.findLast((c) => p.collection[c.id] > 0);   // 가진 친구 중 가장 귀한 친구

  let startBtn; let line = '같이 걷자!';
  if (resumable) {
    const m = cp.mission; line = '이어서 갈까?';
    startBtn = h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.go('mission', { resume: true }); } },
      `▶ 이어서 걷기 (${m.distanceM - walkedM}m 남음)`);
  } else if (hasPending) {
    line = '친구가 기다려!';
    startBtn = h('button', { class: 'primary', onclick: () => ctx.go('collect') }, art('star', 26), '친구 만나러 가기');
  } else if (limitReached) {
    line = '오늘도 멋졌어!';
    startBtn = h('button', { class: 'primary', disabled: true }, '오늘은 끝! 내일 또 걷자');
  } else {
    startBtn = h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.autoBackup.run('start'); ctx.go('mission'); } }, '▶ 출발!');
  }

  const notice = updateNotice(ctx);
  push(root,
    notice.el,
    h('div', { class: 'topbar' },
      h('button', { class: 'me-tag', 'aria-label': `${p.name}, 레벨 ${lv.level} ${lv.title}. 나와 동행 친구 꾸미기`, onclick: dress('me') },
        h('span', { class: 'me-face' }, heroImg(ctx, 'front')), h('span', { class: 'me-txt' }, h('b', {}, p.name), h('small', {}, `Lv.${lv.level} ${lv.title}`)), h('span', { class: 'me-go' }, '›')),
      simActive && h('span', { class: 'sim-badge' }, '🧪 시뮬레이션'),
      h('span', { class: 'pill' }, art('star', 18), `친구 ${owned}/${CHARACTER_POOL.length}`)),
    moneyBar(ctx),
    scene('home', 'home-scene', h('button', { class: 'who hero', 'aria-label': '나 꾸미기', onclick: dress('me') }, heroImg(ctx, 'front')),
      h('button', { class: 'who buddy bounce', 'aria-label': '동행 친구 바꾸기', onclick: dress('buddy') }, buddyImg(ctx, 'wave')),
      lastFriend ? friendImg(lastFriend.id, { cls: 'who friend' }) : art('mystery', 0, 'who friend'),
      h('div', { class: 'bubble' }, `${buddy.name}: ${line}`)),
    h('div', { class: 'card' },
      h('div', { class: 'goal-top' }, h('span', { class: 'pill sky' }, '오늘 목표'),
        h('span', { class: 'pill gold' }, simActive ? '연습 모드' : resumable ? `${walkedM}m 걸었어` : `오늘 ${doneToday}/${s.dailyMissionLimit}번`)),
      h('div', { class: 'goal-txt' }, `${s.distanceM}m 도전! ${s.slotM}m마다 한 마리`),
      h('div', { class: 'dim fine' }, `시속 ${s.minSpeedKmh}km보다 빠르게! 시간 제한은 없어`),
      h('div', { class: 'dim fine' }, starRow(1), ` 시속 ${s.star1Kmh}km를 넘으면 희귀 친구 확률 업!`)),
    startBtn,
    resumable && !limitReached && restartBtn(ctx),
    resumable && hasPending && h('button', { onclick: () => ctx.go('collect') }, art('star', 24), '기다리는 친구 먼저 만나기'),
    h('div', { class: 'nav3' },
      h('button', { class: shopOpen ? '' : 'locked', onclick: () => ctx.go('shop') }, art(shopOpen ? 'shop' : 'lock', 30), '상점', h('small', {}, shopOpen ? '열림' : '잠김')),
      h('button', { onclick: () => ctx.go('bank') }, art('bank', 30), '은행', h('small', {}, '저금')),
      h('button', { onclick: () => ctx.go('collection') }, art('book', 30), '친구들', h('small', {}, '도감'))),
    !shopOpen && h('div', { class: 'dim center fine' }, '상점 잠김. 끝까지 걸으면 열려!'),
    clawButton(ctx),
    phoneCard(ctx),
    h('div', { class: 'dim center fine' }, '음악은 출발 전에 틀어 줘. 다른 앱으로 가면 기록이 멈춰!'),
    h('button', { class: 'small', onclick: () => ctx.go('parent') }, art('lock', 20), p.withdrawRequest ? '부모님 · 출금 요청 1건' : ctx.autoBackup.needsParent() ? '부모님 · 백업 확인' : '부모님'),
  );
  return notice.stop;
}
