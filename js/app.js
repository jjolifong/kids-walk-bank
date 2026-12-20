// 앱 시작점: 상태 불러오기, 화면 전환, 공용 서비스(피드백·화면 유지) 연결
import { loadState, saveState, requestPersist } from './device/storage.js';
import { createFeedback } from './device/feedback.js';
import { createWakeLock } from './device/wakelock.js';
import { activeProfile } from './core/state.js';
import { homeScreen } from './ui/home.js';
import { missionScreen } from './ui/mission.js';
import { collectScreen, failScreen } from './ui/collect.js';
import { bankScreen, collectionScreen } from './ui/bank.js';
import { parentScreen } from './ui/parent.js';
import { shopScreen } from './ui/shop.js';

const SCREENS = { home: homeScreen, mission: missionScreen, collect: collectScreen, fail: failScreen, bank: bankScreen, collection: collectionScreen, shop: shopScreen, parent: parentScreen };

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
  go(name, args) {
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    root.replaceChildren();
    window.scrollTo(0, 0);
    cleanup = SCREENS[name](ctx, root, args) || null;
  },
  toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  },
};
ctx.feedback = createFeedback(() => ctx.state.settings);
ctx.wake = createWakeLock();

saveState(ctx.state);          // 첫 실행이면 초기 상태 저장
requestPersist();
ctx.go('home');
if (loaded.warning) ctx.toast(loaded.warning);
