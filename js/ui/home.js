// 홈: 위는 산책길 풍경(길이 곧 진행판), 아래는 장난감 게임기 조작판
import { h, push, won } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { missionsUsedToday, isShopOpen, pendingItems } from '../core/state.js';
import { isResumable } from '../core/mission.js';
import { routeSpots, spotPlace } from '../core/route.js';
import { balance } from '../core/ledger.js';
import { loadCheckpoint, clearCheckpoint } from '../device/storage.js';
import { unusedCoupons } from '../core/phoneTime.js';
import { batteryRow } from './battery.js';
import { updateNotice } from './offline.js';
import { CHARACTER_POOL } from '../core/characters.js';
import { levelOf } from '../core/level.js';
import { art, buddyImg, heroImg, friendImg } from './art.js';

const goBtn = (props, ...text) => h('button', { ...props, class: 'go-btn start' }, h('span', {}, text));
// 아래쪽 메뉴 단추: 그림 + 이름 + 상태 한마디
const menuBtn = ({ icon, name, note, hot = false, off = false, badge = null }, onclick) => h('button', { class: `key${off ? ' off' : ''}`, onclick },
  h('span', {}, art(icon, 0, 'i'), name, h('small', { class: hot ? 'hot' : '' }, note)), badge && h('i', { class: 'badge', 'aria-hidden': 'true' }, badge));

// 황금열쇠로 하는 인형뽑기. 꺼 두었어도 남은 열쇠나 상자가 있으면 보인다.
function clawButton(ctx) {
  const { claw } = ctx.profile; const n = claw.keys.length;
  if (!ctx.state.settings.clawOn && !n && !claw.prize) return null;
  return menuBtn({ icon: 'menu-claw', name: '인형뽑기', note: claw.prize ? '상자 열기!' : `열쇠 ${n}개`, hot: !!(n || claw.prize), badge: claw.prize ? '!' : n || null }, () => ctx.go('claw'));
}

// 폰 시간 배터리와, 부모가 [사용함]을 누를 때까지 남아 있는 쿠폰
function phoneCard(ctx) {
  const s = ctx.state.settings; const { cells } = ctx.profile.phone;
  const coupons = unusedCoupons(ctx.profile.phone);
  if (!s.phoneOn && !coupons.length) return null;
  return h('div', { class: 'nine' }, h('div', { class: 'list' },
    coupons.map((c) => h('div', { class: 'coupon' }, art('phone', 0, 'phone'), h('b', {}, `폰 ${c.minutes}분 쿠폰${c.sim ? ' 🧪' : ''}`))),
    coupons.length > 0 && h('div', { class: 'center' }, '부모님께 보여 드리고 써!'),
    s.phoneOn && h('div', { class: 'phone-goal' }, h('b', {}, `폰 ${s.phoneMinutes}분까지 ${DEFAULTS.phone.cells - cells.length}칸!`), batteryRow(cells.length))));
}

// 산책길: 칸마다 친구가 서 있다. 먼 친구부터 그려 가까운 친구가 앞에 온다.
function routeEls(spots) {
  const pic = (s) => {
    if (s.state === 'todo') return art('mystery');
    if (s.state === 'waiting') return [art('mystery'), h('i', { class: 'call' }, '!')];
    if (s.who === 'chest') return art('chest');
    return s.who ? friendImg(s.who) : art('star');
  };
  return spots.map((s, i) => {
    const at = spotPlace(i, spots.length);
    const tall = at.h * (s.state === 'met' && s.who === 'chest' ? 0.72 : 1);      // 상자 그림은 꽉 차 있어 조금 줄인다
    return h('div', { class: `ch ${s.state}`, style: { left: `${at.x}%`, top: `${at.y}%`, height: `${tall}%` } }, pic(s));
  }).reverse();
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
  const distanceM = resumable ? cp.mission.distanceM : s.distanceM;
  const spots = routeSpots(p, { distanceM: s.distanceM, slotM: s.slotM, nowMs: ctx.now(), sim: simActive, mission: resumable ? cp.mission : null, ended: limitReached || hasPending });

  let startBtn; let line = '친구 찾으러 가자!'; let tip = `${s.slotM}m 걸을 때마다 친구 한 마리!`;
  if (resumable) {
    line = '이어서 갈까?'; tip = `${distanceM - walkedM}m만 더 걸으면 돼!`;
    startBtn = goBtn({ onclick: () => { ctx.feedback.open(); ctx.go('mission', { resume: true }); } }, '▶ 이어서 걷기');
  } else if (hasPending) {
    line = '친구가 기다려!'; tip = '길에서 만난 친구가 아직 있어!';
    startBtn = goBtn({ onclick: () => ctx.go('collect') }, '친구 만나러 가기');
  } else if (limitReached) {
    line = '오늘도 멋졌어!'; tip = '내일 또 걷자!';
    startBtn = goBtn({ disabled: true }, '오늘은 끝!');
  } else {
    if (s.dailyMissionLimit > 1 && doneToday > 0) tip = `오늘 ${doneToday}번 걸었어. 한 번 더 가자!`;
    startBtn = goBtn({ onclick: () => { ctx.feedback.open(); ctx.autoBackup.run('start'); ctx.go('mission'); } }, '▶ 출발!');
  }

  const notice = updateNotice(ctx); const claw = clawButton(ctx);
  push(root, h('div', { class: 'toy home' },
    h('div', { class: 'world' },
      h('img', { src: 'assets/ui/flag.png', alt: '', class: 'flag' }),
      h('div', { class: 'nine gold dist' }, h('div', {}, `${distanceM}m`)),
      routeEls(spots),
      h('button', { class: 'ch buddy', 'aria-label': '짝꿍 바꾸기', onclick: dress('buddy') }, buddyImg(ctx, 'wave')),
      h('button', { class: 'ch hero', 'aria-label': '나 꾸미기', onclick: dress('me') }, heroImg(ctx, 'front')),
      h('div', { class: 'nine bub' }, h('div', {}, line)),
      h('div', { class: 'hud' },
        h('button', { class: 'key', 'aria-label': `${p.name}, 레벨 ${lv.level} ${lv.title}. 나와 짝꿍 꾸미기`, onclick: dress('me') },
          h('span', {}, h('i', { class: 'face' }, heroImg(ctx, 'front')), h('span', { class: p.name.length > 4 ? 'nm long' : 'nm' }, p.name, h('small', { class: 'hot' }, `레벨 ${lv.level}`)), h('b', { class: 'go' }, '›'))),
        h('button', { class: 'key', 'aria-label': `은행 ${won(balance(p.ledger, 'bank'))}`, onclick: () => ctx.go('bank') },
          h('span', {}, art('bank', 32), h('span', { class: 'nm' }, h('small', {}, '은행'), won(balance(p.ledger, 'bank'))), h('b', { class: 'go' }, '›'))),
        h('div', {}, simActive && h('span', { class: 'sim-badge' }, '🧪 시뮬레이션')),
        h('div', { class: 'wal' }, art('coin', 24), `지갑 ${won(balance(p.ledger, 'wallet'))}`))),
    h('div', { class: 'pad' },
      notice.el,
      startBtn,
      h('div', { class: 'tip' }, tip),
      resumable && hasPending && h('button', { class: 'key', onclick: () => ctx.go('collect') }, h('span', {}, '기다리는 친구 먼저 만나기')),
      resumable && !limitReached && restartBtn(ctx),
      h('div', { class: 'menu', style: { gridTemplateColumns: `repeat(${claw ? 3 : 2}, 1fr)` } },
        claw,
        menuBtn({ icon: shopOpen ? 'menu-shop' : 'menu-shop-shut', name: '상점', note: shopOpen ? '열렸어!' : '완주하면 열려', hot: shopOpen, off: !shopOpen }, () => ctx.go('shop')),
        menuBtn({ icon: 'menu-book', name: '친구 도감', note: `${owned} / ${CHARACTER_POOL.length}` }, () => ctx.go('collection'))),
      phoneCard(ctx),
      h('div', { class: 'foot' }, h('span', {}, '음악은 출발 전에 틀어 줘.', h('br'), '다른 앱을 켜면 기록이 멈춰!'),
        h('button', { class: 'key', onclick: () => ctx.go('parent') }, h('span', {}, art('lock', 20), p.withdrawRequest ? '출금 요청 1건' : ctx.autoBackup.needsParent() ? '백업 확인' : '부모님'))))));
  return notice.stop;
}
