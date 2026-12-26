// 앱 시작점: 상태 불러오기, 화면 전환, 공용 서비스(피드백·화면 유지) 연결
import { loadState, saveState, requestPersist } from './device/storage.js';
import { createFeedback } from './device/feedback.js';
import { createWakeLock } from './device/wakelock.js';
import { activeProfile, updateActiveProfile } from './core/state.js';
import { settleInterest } from './core/bank.js';
import { levelOf } from './core/level.js';
import { won } from './ui/dom.js';
import { homeScreen } from './ui/home.js';
import { missionScreen } from './ui/mission.js';
import { collectScreen, failScreen } from './ui/collect.js';
import { bankScreen, collectionScreen } from './ui/bank.js';
import { parentScreen } from './ui/parent.js';
import { shopScreen } from './ui/shop.js';
import { dressupScreen } from './ui/dressup.js';
import { clawScreen } from './ui/claw.js';
import { finderTryScreen } from './ui/finder.js';
import { createAutoBackup } from './ui/autoBackup.js';
import { createOffline, retryImages } from './device/offline.js';

const SCREENS = { home: homeScreen, mission: missionScreen, collect: collectScreen, fail: failScreen, bank: bankScreen, collection: collectionScreen, shop: shopScreen, dressup: dressupScreen, claw: clawScreen, finderTry: finderTryScreen, parent: parentScreen };

const loaded = loadState();
const root = document.getElementById('app');
const toastEl = document.getElementById('toast');
let cleanup = null;
let toastTimer = null;

export const ctx = {
  state: loaded.state,
  parentUnlocked: false,           // 이 탭이 열려 있는 동안만 유지 (새로고침하면 잠김)
  now: () => Date.now(),
  get profile() { return activeProfile(this.state); },
  update(fn) { this.state = fn(this.state); if (!saveState(this.state)) this.toast('저장 실패! 저장 공간을 확인해 주세요'); },
  screen: null,                    // 지금 화면 이름
  go(name, args) {
    this.screen = name;
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    root.replaceChildren();
    settle();
    window.scrollTo(0, 0);
    cleanup = SCREENS[name](ctx, root, args) || null;
  },
  toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  },
};
// 일요일이 지났으면 이자를 붙인다. 화면을 옮길 때마다 확인하므로 앱을 켜 둔 채 일요일을 넘겨도 된다.
function settle() {
  const { profile, paid } = settleInterest(ctx.profile, ctx.now(), ctx.state.settings);
  if (profile === ctx.profile) return;
  const before = levelOf(ctx.profile.ledger).level; const after = levelOf(profile.ledger);
  ctx.update((st) => updateActiveProfile(st, () => profile));
  if (paid > 0) ctx.toast(`은행에 이자 +${won(paid)}!${after.level > before ? ` 레벨 업! Lv.${after.level} ${after.title}` : ''}`);
}
ctx.feedback = createFeedback(() => ctx.state.settings);
ctx.wake = createWakeLock();
ctx.autoBackup = createAutoBackup(ctx);
ctx.offline = createOffline({ isWalking: () => ctx.screen === 'mission' });

saveState(ctx.state);          // 첫 실행이면 초기 상태 저장
requestPersist();
retryImages();
ctx.go('home');
ctx.offline.start();
if (loaded.warning) ctx.toast(loaded.warning);
