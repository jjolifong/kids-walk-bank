// 카메라 돋보기: 실제 주변을 비추며 숨은 친구를 찾는다. 찾으면 돋보기 안에서 톡톡 누를 수 있다.
// 카메라를 못 쓰면 풀숲 그림에서, 폰 움직임을 못 읽으면 손가락으로 돋보기를 끌어서 찾는다.
import { h, show } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { cameraAim, relativeAim, hideSpot, createFinder, stepFinder } from '../core/finder.js';
import { createCamera } from '../device/camera.js';
import { createMotion } from '../device/motion.js';
import { CHARACTER_POOL } from '../core/characters.js';
import { art, friendImg, say } from './art.js';

const F = DEFAULTS.finder;

/**
 * creature: 찾으면 누를 버튼. onFound: 찾은 순간 한 번. isMoving: 지금 걷는 중인가. sayTo: 말풍선 바꾸기
 * 반환 { el, start, stop } — 화면을 떠날 때 반드시 stop()을 불러 카메라를 끈다.
 */
export function createFinderStage(ctx, { creature, onFound, sayTo, hint, isMoving = () => false, sim = false }) {
  const camera = createCamera({ sim });
  let state = null; let mode = null; let aim = { yaw: 0, pitch: 0 }; let origin = null; let flat = false;
  let raf = 0; let last = 0; let buzzAt = 0; let said = ''; let live = false; let drag = null;

  const video = () => h('video', { muted: true, autoplay: true, playsInline: true });
  const back = video(); const zoom = video();      // 뒤 배경과 돋보기 속 크게 보이는 화면
  const inner = h('div', { class: 'lens-in' }, art('scene-catch', 0, 'lens-pic'), zoom, creature);
  const arrow = h('div', { class: 'lens-arrow', 'aria-hidden': 'true' }, '➤');
  const fog = h('div', { class: 'lens-fog' }, '멈추면 보여!');
  const lens = h('div', { class: 'lens' }, inner, fog, arrow);
  const skip = h('button', { class: 'quiet skip', style: { display: 'none' }, onclick: () => found() }, '바로 만나기');
  const el = h('div', { class: 'scene stage finder' }, art('scene-catch', 0, 'bg'), back, lens, skip);
  creature.disabled = true;                                // 찾기 전에는 숨긴다: 준비 중에는 아예 없고, 찾는 동안에는 까만 그림자(app.css)

  const tell = (key, text, pose) => { if (said !== key) { said = key; sayTo(text, pose); } };
  const begin = (m) => { mode = m; el.classList.toggle('drag', m === 'drag'); el.classList.add('seeking'); state = createFinder(hideSpot(Math.random, m)); };

  const motion = createMotion({
    sim, waitMs: F.motionWaitMs,
    onAngles: (angles) => {
      const now = cameraAim(angles);
      if (mode === 'drag') return;
      if (!state) begin('motion');
      flat = now.pitch < F.flatPitch;                      // 바닥을 보게 눕히면 좌우 방향을 알 수 없다
      if (flat) return;
      if (!origin) origin = now;
      aim = relativeAim(now, origin);
    },
    onNone: () => { if (!state) begin('drag'); },
  });

  // 손가락 끌기: 돋보기가 손가락을 따라간다
  const ppd = () => el.clientWidth / F.viewDeg;
  el.addEventListener('pointerdown', (e) => { if (mode !== 'drag' || state?.phase !== 'search' || e.target === skip) return; drag = { x: e.clientX, y: e.clientY, aim }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const lim = (v, m) => Math.max(-m, Math.min(m, v));
    aim = { yaw: lim(drag.aim.yaw + (e.clientX - drag.x) / ppd(), 20), pitch: lim(drag.aim.pitch - (e.clientY - drag.y) / ppd(), 24) };
  });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { drag = null; });

  function found() {
    if (!live || creature.disabled === false) return;
    state = { ...(state || createFinder({ yaw: 0, pitch: 0 })), phase: 'found' };
    motion.stop(); cancelAnimationFrame(raf);
    creature.disabled = false; creature.style.translate = ''; lens.style.transform = '';
    el.classList.add('found'); el.classList.remove('moving', 'seeking'); arrow.style.display = 'none'; skip.style.display = 'none';
    ctx.feedback.play('rise'); ctx.feedback.vibrate([60, 40, 120]);
    onFound();
  }

  function frame(t) {
    if (!live) return;
    raf = requestAnimationFrame(frame);
    const dtMs = Math.min(100, last ? t - last : 0); last = t;
    if (!state) return;                                    // 움직임 값을 기다리는 중
    const moving = isMoving();
    state = stepFinder(state, { aim, dtMs, moving });
    if (state.phase === 'found') { found(); return; }
    const k = ppd(); const dx = (state.target.yaw - aim.yaw) * k; const dy = -(state.target.pitch - aim.pitch) * k;
    creature.style.translate = `${dx}px ${dy}px`;
    if (mode === 'drag') lens.style.transform = `translate(${aim.yaw * k}px, ${-aim.pitch * k}px)`;
    el.classList.toggle('moving', moving);
    arrow.style.display = state.arrow == null ? 'none' : '';
    if (state.arrow != null) arrow.style.transform = `rotate(${state.arrow}deg) translateX(calc(var(--lens) / 2 + 4px)) `;
    skip.style.display = state.canSkip ? '' : 'none';
    if (moving) tell('moving', '잠깐! 멈추면 보여!', 'wave');
    else if (flat) tell('flat', '폰을 세워서 앞을 비춰 봐!', 'wave');
    else if (state.zone !== 'far') {
      tell('near', mode === 'drag' ? '가까워! 돋보기를 화살표 쪽으로 끌어 봐!' : '가까워! 화살표 쪽으로 조금만!', 'cheer');
      if (t - buzzAt > F.buzzMs) { buzzAt = t; ctx.feedback.vibrate(30); }
    } else tell('far', mode === 'drag' ? `${hint} 돋보기를 손가락으로 끌어 봐!` : `${hint} 제자리에서 폰을 천천히 돌려 봐!`, 'walk');
  }

  async function openCamera() {
    const stream = await camera.start();
    el.classList.toggle('cam', !!stream);
    for (const v of [back, zoom]) { v.srcObject = stream; if (stream) v.play().catch(() => {}); }
  }
  // 다른 앱으로 가면 카메라를 끄고, 돌아오면 다시 켠다
  const onVisibility = () => { if (document.visibilityState === 'hidden') camera.stop(); else if (live) openCamera(); };

  return {
    el,
    async start() {
      live = true;
      document.addEventListener('visibilitychange', onVisibility);
      await openCamera();                                  // 처음이면 폰이 허용을 묻는다. 답한 뒤에 찾기를 시작한다
      if (!live) return;
      motion.start(); last = 0; raf = requestAnimationFrame(frame);
    },
    stop() {
      live = false; cancelAnimationFrame(raf); motion.stop(); camera.stop();
      document.removeEventListener('visibilitychange', onVisibility);
      for (const v of [back, zoom]) v.srcObject = null;
    },
  };
}

// 부모 모드의 돋보기 연습: 진짜 카메라로 한 번 찾아 본다. 보상도 기록도 없다.
export function finderTryScreen(ctx, root) {
  let stage = null;
  const back = () => ctx.go('parent', { verified: true });
  if (!ctx.parentUnlocked) { ctx.go('home'); return null; }
  function play() {
    stage?.stop();
    const c = CHARACTER_POOL[Math.floor(Math.random() * CHARACTER_POOL.length)];
    const bubble = h('div', {}); const sayTo = (text, pose) => show(bubble, say(ctx, text, pose));
    const creature = h('button', { class: 'creature', 'aria-label': '친구 톡 누르기', onclick: () => { stage.stop(); ctx.feedback.play('fanfare'); show(root, h('div', { class: 'card center' }, h('h2', {}, '연습 성공!'), h('div', { class: 'dim' }, '연습이라 친구나 돈은 받지 않아요.')), h('button', { class: 'primary', onclick: play }, '한 번 더'), h('button', { onclick: back }, '부모 화면으로')); } }, friendImg(c.id));
    stage = createFinderStage(ctx, { creature, sayTo, hint: '어디 숨었지?', onFound: () => sayTo('찾았다! 톡 눌러 봐!', 'jump') });
    show(root, h('div', { class: 'topbar' }, h('button', { onclick: back }, '← 부모'), h('h2', {}, '돋보기 연습')), h('div', { class: 'banner' }, '멈춰 서서 해 주세요!'), bubble, stage.el);
    sayTo('카메라를 켜는 중이야!', 'wave'); stage.start();
  }
  show(root, h('div', { class: 'topbar' }, h('button', { onclick: back }, '← 부모'), h('h2', {}, '돋보기 연습')),
    h('div', { class: 'card' }, '버튼을 누르면 폰이 카메라를 써도 되는지 물어요. 허용을 눌러 주세요. 화면은 찍거나 저장하지 않아요.'),
    h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); play(); } }, '돋보기 켜기'));
  return () => stage?.stop();
}
