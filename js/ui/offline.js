// 데이터 없이 쓰기: 홈의 새 버전 안내와 부모 화면 칸
import { h, show } from './dom.js';
import { art } from './art.js';
import { versionLabel } from '../core/appVersion.js';

// 홈: 새 버전을 다 받았고 와이파이일 때만 보인다. 반환 { el, stop }
export function updateNotice(ctx) {
  const el = h('div', {});
  const draw = () => show(el, ctx.offline.canApply() && h('button', { class: 'update', onclick: () => ctx.offline.apply() }, art('star', 24), '새 버전이 있어! 눌러서 바꾸기'));
  draw(); return { el, stop: ctx.offline.subscribe(draw) };
}

// 부모 화면. 반환 { el, stop }
export function offlineCard(ctx) {
  const { offline } = ctx; const el = h('div', { class: 'card list' }); let busy = false;
  const RESULT = { new: '새 버전을 받았어요', latest: '지금이 가장 새 버전이에요', saved: '폰에 저장했어요', mobile: '와이파이에 연결한 뒤 눌러 주세요', failed: '받지 못했어요. 와이파이를 확인하고 잠시 뒤 다시 눌러 주세요', skip: '지금은 확인할 수 없어요' };
  async function check() { busy = true; draw(); const r = await offline.check(true); busy = false; ctx.toast(RESULT[r]); draw(); }
  function draw() {
    const { status, version } = offline.state;
    show(el, h('h3', {}, '📶 데이터 없이 쓰기'),
      status === 'off' ? h('div', { class: 'dim' }, '이 브라우저에서는 폰에 저장할 수 없어요. 크롬으로 열어 주세요.') : [
        h('div', { class: `offline-state ${status}` }, { ready: '✅ 데이터 없이 쓸 준비 완료', saving: '⏳ 폰에 저장하는 중이에요', none: '아직 폰에 저장되지 않았어요' }[status]),
        version && h('div', { class: 'entry' }, h('span', {}, '지금 버전'), h('b', {}, versionLabel(version))),
        offline.canApply() ? h('button', { class: 'primary', onclick: () => offline.apply() }, '새 버전으로 바꾸기')
          : h('button', { disabled: busy || status === 'saving', onclick: check }, busy ? '확인하는 중…' : version ? '새 버전 확인' : '폰에 저장하기'),
        h('div', { class: 'dim', style: { fontSize: '15px' } }, '새 버전은 와이파이에서만 받고, 와이파이에서만 바뀌어요. 돈과 도감은 그대로예요.')],
      !offline.installed() && (offline.canInstall() ? h('button', { onclick: () => offline.install() }, '홈 화면에 설치')
        : h('div', { class: 'dim', style: { fontSize: '15px' } }, '홈 화면 아이콘: 크롬 메뉴(⋮) → 홈 화면에 추가')));
  }
  draw(); return { el, stop: offline.subscribe(draw) };
}
