// 인형뽑기 화면: 위에서 내려다본 기계. [오른쪽]과 [위로]를 한 번씩만 누르고 있다가 떼어 랜덤박스를 잡고,
// 잡은 상자를 세 번 두드리면 빛이 새어 나오다가 상품으로 변한다. 규칙과 저장은 js/core/claw.js.
import { h, show } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { PRIZES, lookOf, choosePart } from '../core/look.js';
import { layoutBoxes, aim, assist, playRound, openPrize, missHint, missingPrizes } from '../core/claw.js';
import { updateActiveProfile } from '../core/state.js';
import { heroSrc } from './hero.js';
import { art, backBar, friendImg, say } from './art.js';

const C = DEFAULTS.claw;
const pct = (n) => `${(n / C.size) * 100}%`;
const place = (el, x, y) => { el.style.left = pct(x); el.style.top = pct(y); };
const LIFT = 30;                                   // 집게가 떠 있는 높이(그림자와의 간격)

export function clawScreen(ctx, root) {
  let gone = false; let raf = 0;
  const save = (fn) => ctx.update((st) => updateActiveProfile(st, fn));
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const wearing = (p) => heroSrc({ ...lookOf(ctx.profile), hat: 'none', face: 'none', back: 'none', [p.part]: p.id });

  if (ctx.profile.claw.prize) opening(); else machine();
  return () => { gone = true; cancelAnimationFrame(raf); };

  function status() {
    const { keys, misses } = ctx.profile.claw; const need = C.magnetAfter; const full = Math.min(misses, need);
    return h('div', { class: 'claw-top' }, h('span', { class: 'pill gold' }, art('key', 22), `열쇠 ${keys.length}개`),
      h('span', { class: 'magnet', role: 'img', 'aria-label': `자석 ${need}칸 중 ${full}칸` }, '자석', Array.from({ length: need }, (_, i) => h('i', { class: i < full ? 'on' : '' }))));
  }

  // 나올 수 있는 상품을 미리 보여 준다
  function prizeList() {
    const { claw } = ctx.profile; const left = missingPrizes(claw).length;
    return h('div', { class: 'card list' }, h('b', { class: 'center' }, left ? `상자 속 상품 (${PRIZES.length - left}/${PRIZES.length})` : '다 모았어! 이제 친구가 나와'),
      h('div', { class: 'prize-list' }, PRIZES.map((p) => { const mine = claw.items.some((x) => x.id === p.id); return h('div', { class: mine ? 'mine' : '' }, h('img', { src: wearing(p), alt: '' }), h('small', {}, mine ? '✓ ' : '', p.name)); })));
  }

  function machine() {
    const canPlay = ctx.profile.claw.keys.length > 0; const help = assist(ctx.profile.claw);
    const boxes = layoutBoxes(Math.random);
    let { x, y } = C.home; let step = canPlay ? 'x' : 'off'; let holding = false; let last = 0; let gear = 0; let from = 0;
    const boxEls = boxes.map((b) => { const el = art('qbox', 0, 'claw-box'); place(el, b.x, b.y); return el; });
    const el = {
      shadow: h('div', { class: 'claw-shadow' }), claw: art('claw-open', 0, 'claw-hand'),
      gx: h('i', { class: 'claw-guide v' }), gy: h('i', { class: 'claw-guide h' }), mx: h('i', { class: 'claw-mark x' }), my: h('i', { class: 'claw-mark y' }),
      say: h('div', {}), pad: h('div', { class: 'claw-pad' }), top: h('div', {}),
    };
    const board = h('div', { class: 'claw-board', role: 'img', 'aria-label': '위에서 본 인형뽑기 기계' }, h('div', { class: 'claw-hole' }, art('gift')), boxEls, el.gx, el.gy, el.mx, el.my, el.shadow, el.claw);
    const talk = (text, pose) => show(el.say, say(ctx, text, pose));
    const btn = { x: h('button', { class: 'hold' }, '→ 오른쪽'), y: h('button', { class: 'hold' }, '↑ 위로') };

    function draw(height = 1) {                      // height 1: 떠 있음, 0: 바닥
      place(el.shadow, x, y); place(el.claw, x, y - LIFT * height);
      el.claw.style.width = `${height > 0.66 ? 19 : height > 0.33 ? 17 : 15}%`;   // 크기는 세 단계로만 바꿔 점 그림을 살린다
      el.shadow.style.transform = `translate(-50%, -50%) scale(${1 - 0.25 * (1 - height)})`;
      el.mx.style.left = pct(x); el.my.style.top = pct(y); el.gx.style.left = pct(x); el.gy.style.top = pct(y);
      el.gx.hidden = !(help.guide && step === 'x'); el.gy.hidden = !(help.guide && step === 'y');
      btn.x.disabled = step !== 'x'; btn.y.disabled = step !== 'y'; btn.x.classList.toggle('primary', step === 'x'); btn.y.classList.toggle('primary', step === 'y');
    }
    function frame(t) {
      if (!holding || gone) return;
      const d = Math.min(0.05, (t - last) / 1000) * C.speed; last = t;
      if (step === 'x') x = Math.min(C.max.x, x + d); else y = Math.max(C.max.y, y - d);
      if (t - gear > 130) { gear = t; ctx.feedback.play('gear'); }
      draw(); raf = requestAnimationFrame(frame);
    }
    function press(axis) {
      if (step !== axis || holding) return;
      ctx.feedback.open(); holding = true; from = axis === 'x' ? x : y; last = performance.now(); raf = requestAnimationFrame(frame);
    }
    const pause = () => { holding = false; cancelAnimationFrame(raf); };      // 전화·알림 등으로 끊기면 멈추기만 한다. 다시 누르면 이어 간다
    function release(axis) {
      if (step !== axis || !holding) return;
      pause();
      if (Math.abs((axis === 'x' ? x - C.home.x : y - C.home.y)) < C.minMove && Math.abs((axis === 'x' ? x : y) - from) < C.minMove) { talk('꾹 누르고 있어야 움직여!'); return; }
      ctx.feedback.play('clunk'); ctx.feedback.vibrate(30);
      if (axis === 'x') { step = 'y'; draw(); talk('이제 위로! 떼면 집게가 내려가'); } else drop();
    }
    for (const axis of ['x', 'y']) {
      const b = btn[axis];
      b.addEventListener('pointerdown', (e) => { try { b.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } press(axis); });
      b.addEventListener('pointerup', () => release(axis)); b.addEventListener('pointercancel', pause); b.addEventListener('contextmenu', (e) => e.preventDefault());
      b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(axis); } });
      b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release(axis); } });
      b.addEventListener('blur', pause);
    }
    const slide = async (ms, fn) => { const t0 = performance.now(); for (;;) { const k = Math.min(1, (performance.now() - t0) / ms); fn(k); if (k === 1 || gone) return; await new Promise((r) => { setTimeout(r, 16); }); } };

    async function drop() {
      step = 'busy';
      const got = aim(boxes, x, y, help.magnet);
      save((p) => ({ ...p, claw: playRound(p.claw, got.hit, { rng: Math.random, pool: CHARACTER_POOL }) }));   // 결과를 먼저 저장한다
      show(el.top, status()); talk('내려간다!');
      if (help.magnet) { const a = { x, y }; const b = boxes[got.index]; await slide(300, (k) => { x = a.x + (b.x - a.x) * k; y = a.y + (b.y - a.y) * k; draw(); }); }
      await slide(650, (k) => draw(1 - k)); if (gone) return;
      el.claw.src = 'assets/ui/claw-shut.svg'; board.classList.add('bump'); ctx.feedback.play('clunk'); ctx.feedback.vibrate(got.hit ? [40, 40, 60] : 20);
      const box = got.hit ? boxEls[got.index] : null;
      if (box) box.classList.add('held'); else boxEls[got.index].classList.add('giggle');
      await wait(300);
      const carry = (hh) => { if (box) place(box, x, y - LIFT * hh); draw(hh); };
      await slide(500, (k) => carry(k));
      if (!box) ctx.feedback.play('boing');
      const a = { x, y };
      await slide(900, (k) => { x = a.x + (C.home.x - a.x) * k; y = a.y + (C.home.y - a.y) * k; carry(1); });
      if (gone) return;
      if (box) { opening(); return; }
      const next = assist(ctx.profile.claw);
      ctx.feedback.play('low');
      talk(`꽝! ${missHint(got)}${next.magnet ? ' 자석 완성! 다음 판은 꼭 잡혀!' : ''}`, 'wave');
      again();
    }
    function again() {
      show(el.pad, ctx.profile.claw.keys.length ? h('button', { class: 'primary wide', onclick: machine }, art('key', 26), '한 판 더!') : h('button', { class: 'primary wide', onclick: () => ctx.go('home') }, '홈으로'));
    }

    show(el.top, status()); show(el.pad, btn.x, btn.y); draw();
    talk(!canPlay ? '열쇠가 없어. 걷다가 보물 상자를 만나면 나와!' : help.magnet ? '자석 켜짐! 이번엔 꼭 잡혀. 오른쪽 먼저!' : help.guide ? '안내선을 봐! 오른쪽을 꾹, 떼면 멈춰' : '오른쪽을 꾹! 떼면 멈춰. 한 번뿐이야');
    show(root, backBar(ctx, 'claw', '인형뽑기'), el.top, board, el.say, el.pad, prizeList());
  }

  // 뽑은 상자 열기: 톡톡톡 → 금이 가며 빛이 샘 → 그림자 모습 → 상품
  function opening() {
    const { prize } = ctx.profile.claw;
    const item = prize.kind === 'item' ? PRIZES.find((p) => p.id === prize.id) : null;
    const friend = item ? null : CHARACTER_POOL.find((c) => c.id === prize.charId);
    let taps = 0;
    const box = h('img', { src: 'assets/ui/qbox.svg', alt: '' });
    const target = h('button', { class: 'open-box', 'aria-label': '랜덤박스 두드리기' }, box);
    const stage = h('div', { class: 'open-stage' }, h('div', { class: 'rays' }), target);
    const talk = h('div', {}); const foot = h('div', { class: 'list' });
    target.addEventListener('click', async () => {
      if (taps >= C.taps) return;
      taps += 1; ctx.feedback.open(); ctx.feedback.play(`crack${taps}`); ctx.feedback.vibrate([25, 40, [30, 40, 60]][taps - 1] ?? 40);
      box.src = `assets/ui/qbox-${Math.min(3, taps)}.svg`; stage.dataset.light = taps;
      target.classList.remove('hit'); void target.offsetWidth; target.classList.add('hit');
      if (taps < C.taps) { show(talk, say(ctx, taps === 1 ? '빛이 새어 나와! 또 톡!' : '한 번만 더!', 'cheer')); return; }
      show(talk, say(ctx, '어… 어…?', 'cheer'));
      await wait(700); if (gone) return;
      reveal();
    });
    function reveal() {
      save((p) => openPrize(p, ctx.now()));
      ctx.feedback.play('fanfare'); ctx.feedback.vibrate([120, 60, 200]);
      const pic = item ? h('img', { src: wearing(item), alt: '', class: 'prize-pic' }) : friendImg(friend.id, { cls: 'prize-pic' });
      const bits = Array.from({ length: 12 }, (_, i) => h('i', { class: 'bit', style: { '--a': `${i * 30}deg` } }));
      bits.forEach((b, i) => b.style.setProperty('--a', `${i * 30}deg`));
      show(stage, h('div', { class: 'rays on' }), bits, pic);
      const name = item ? item.name : friend.name;
      show(talk, h('div', { class: 'card center bg-legend' }, h('h2', {}, `${name} 나왔다!`), friend && h('div', {}, `${RARITY_LABEL[friend.rarity]} 친구가 도감에 왔어`)));
      const left = ctx.profile.claw.keys.length;
      show(foot,
        item && h('button', { class: 'primary', onclick: () => { save((p) => choosePart(p, item.part, item.id)); ctx.feedback.play('pop'); ctx.go('dressup', { tab: 'me', part: item.part }); } }, art('cap', 26), '바로 입어 보기'),
        left > 0 && h('button', { class: item ? '' : 'primary', onclick: machine }, art('key', 24), `한 판 더! (열쇠 ${left}개)`),
        h('button', { class: 'quiet', onclick: () => ctx.go('home') }, '홈으로'));
    }
    show(talk, say(ctx, '잡았다! 상자를 톡톡톡 두드려!', 'jump'));
    show(root, backBar(ctx, 'claw', '인형뽑기'), stage, talk, foot);
    window.scrollTo(0, 0);
  }
}
