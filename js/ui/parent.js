// ⑤ 부모 모드: PIN(SHA-256 해시) · 설정 · 테스트 도구
import { h, push } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { hashPin } from '../device/storage.js';
import { withoutSim } from '../core/ledger.js';
import { updateActiveProfile } from '../core/state.js';

export function parentScreen(ctx, root) {
  if (ctx.parentUnlocked) return panel(ctx, root);
  return pinScreen(ctx, root);
}

function pinScreen(ctx, root) {
  const hasPin = !!ctx.state.parent.pinHash;
  let stage = hasPin ? 'enter' : 'set1';
  let digits = '';
  let first = '';
  const title = h('h2', {});
  const hint = h('div', { class: 'dim center' });
  const dots = h('div', { class: 'pin-dots' });

  function paint() {
    title.textContent = { enter: '🔒 부모 PIN', set1: '🔑 새 PIN 만들기 (4자리)', set2: '🔑 한 번 더 입력' }[stage];
    hint.textContent = stage === 'enter' ? '부모님만 들어갈 수 있어요' : 'PIN은 이 기기에만 저장돼요(암호화 해시)';
    dots.textContent = '●'.repeat(digits.length) + '○'.repeat(4 - digits.length);
  }
  async function submit() {
    try {
      if (stage === 'enter') {
        if ((await hashPin(digits)) === ctx.state.parent.pinHash) { ctx.parentUnlocked = true; ctx.go('parent'); return; }
        ctx.toast('PIN이 달라요'); digits = '';
      } else if (stage === 'set1') { first = digits; digits = ''; stage = 'set2'; }
      else {
        if (digits !== first) { ctx.toast('두 번이 달라요. 처음부터 다시'); stage = 'set1'; digits = ''; }
        else {
          const pinHash = await hashPin(digits);
          ctx.update((st) => ({ ...st, parent: { ...st.parent, pinHash } }));
          ctx.parentUnlocked = true; ctx.toast('PIN을 만들었어요'); ctx.go('parent'); return;
        }
      }
    } catch (e) { ctx.toast(e.message); digits = ''; }
    paint();
  }
  const press = (d) => { if (digits.length < 4) digits += d; paint(); if (digits.length === 4) submit(); };
  const pad = h('div', { class: 'pin-pad' },
    ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => h('button', { onclick: () => press(d) }, d)),
    h('button', { onclick: () => ctx.go('home') }, '←'),
    h('button', { onclick: () => press('0') }, '0'),
    h('button', { onclick: () => { digits = digits.slice(0, -1); paint(); } }, '⌫'));
  push(root, h('div', { class: 'center' }, title), hint, dots, pad);
  paint();
}

function panel(ctx, root) {
  const s = ctx.state.settings;
  const setSetting = (patch) => ctx.update((st) => ({ ...st, settings: { ...st.settings, ...patch } }));
  const field = (label, input) => h('label', { class: 'field' }, h('span', { class: 'dim' }, label), input);
  const toggle = (label, key) => h('label', { class: 'entry' }, h('span', {}, label),
    h('input', { type: 'checkbox', checked: s[key], style: { width: '28px', minHeight: '28px' }, onchange: (e) => setSetting({ [key]: e.target.checked }) }));

  // 숫자 입력: decimals=1이면 소수 첫째 자리까지, 범위 밖이면 되돌리고 안내
  const num = (key, { min, max, step = 1 }, decimals = 0) => h('input', { type: 'number', min, max, step, value: s[key], onchange: (e) => {
    const raw = Number(e.target.value);
    const v = decimals ? Math.round(raw * 10) / 10 : Math.round(raw);
    if (Number.isFinite(v) && v >= min && v <= max) setSetting({ [key]: v }); else { e.target.value = s[key]; ctx.toast(`${min}~${max} 사이로 넣어 주세요`); }
  } });
  const L = DEFAULTS.limits;

  push(root, 
    h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '🔓 부모 모드')),
    h('div', { class: 'card list' },
      h('h3', {}, '설정'),
      field(`목표 거리 (m, ${L.distanceM.min}~${L.distanceM.max})`, num('distanceM', L.distanceM)),
      field(`최소 속도 (km/h, ${L.minSpeedKmh.min}~${L.minSpeedKmh.max}) — 이 속도 이상으로 걸어야 충전`, num('minSpeedKmh', L.minSpeedKmh, 1)),
      toggle('💰 돈 주머니 (칸마다 가끔 친구 대신 돈이 나와요)', 'pouchOn'),
      field('돈 주머니 확률 (칸당 %, 0~30)', num('pouchChancePct', { min: 0, max: 30 })),
      field('하루 미션 횟수 상한 (성공 기준)', num('dailyMissionLimit', { min: 1, max: 10 })),
      toggle('효과음', 'soundOn'), toggle('음성 안내', 'voiceOn'), toggle('진동', 'vibrateOn')),
    h('div', { class: 'card list' },
      h('h3', {}, '🧪 테스트 도구'),
      h('div', { class: 'dim' }, '시뮬레이션을 켜고 홈으로 가서 미션을 시작하면, 미션 화면에 가짜 GPS 속도 버튼과 강제 충전 버튼이 나와요. 시뮬레이션·강제 충전으로 받은 돈은 🧪 표시가 붙고, 아래 버튼으로 지울 수 있어요.'),
      toggle('시뮬레이션 모드 (가짜 GPS)', 'simMode'),
      h('button', { onclick: () => {
        ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, ledger: withoutSim(p.ledger, ctx.now()), missions: p.missions.filter((m) => !m.sim) })));
        ctx.toast('🧪 거래·기록을 지웠어요');
      } }, '🧪 시뮬레이션 거래·기록 지우기'),
      h('button', { onclick: () => {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, missions: p.missions.filter((m) => m.endedAt < today.getTime()) })));
        ctx.toast('오늘 미션 횟수를 0으로 되돌렸어요');
      } }, '오늘 미션 횟수 초기화')),
    h('button', { onclick: () => { ctx.parentUnlocked = false; ctx.toast('잠갔어요'); ctx.go('home'); } }, '🔒 잠그고 나가기'),
  );
}
