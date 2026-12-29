// 랜덤박스 화면: 위에서 내려다본 기계. [오른쪽]과 [위로]를 한 번씩만 누르고 있다가 떼어 랜덤박스를 잡고,
// 잡은 상자를 세 번 두드리면 빛이 새어 나오다가 상품으로 변한다. 규칙과 저장은 js/core/claw.js.
import { h, show } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { PRIZES, lookOf, choosePart } from '../core/look.js';
import { layoutBoxes, aim, assist, playRound, openPrize, missHint, missingPrizes } from '../core/claw.js';
import { updateActiveProfile } from '../core/state.js';
import { heroSrc } from './hero.js';
import { art, buddyImg, friendImg } from './art.js';

const C = DEFAULTS.claw;
const pct = (n) => `${(n / C.size) * 100}%`;
const place = (el, x, y) => { el.style.left = pct(x); el.style.top = pct(y); };
const LIFT = 32;                                   // 집게가 떠 있는 높이(그림자와의 간격)

export function clawScreen(ctx, root) {
  let gone = false; let raf = 0;
  const save = (fn) => ctx.update((st) => updateActiveProfile(st, fn));
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const wearing = (p) => heroSrc({ ...lookOf(ctx.profile), hat: 'none', face: 'none', back: 'none', [p.part]: p.id });

  const page = (...children) => show(root, h('div', { class: 'toy claw' }, children));
  const talkBox = (text, pose) => h('div', { class: 'nine talk' }, h('div', {}, buddyImg(ctx, pose), h('p', {}, text)));
  const status = () => h('div', { class: 'claw-top' }, h('button', { class: 'key', onclick: () => ctx.go('home') }, h('span', {}, '← 홈')),
    h('div', { class: 'nine gold tag' }, h('span', {}, art('key', 0), `열쇠 ${ctx.profile.claw.keys.length}개`)));

  if (ctx.profile.claw.prize) opening(); else machine();
  return () => { gone = true; cancelAnimationFrame(raf); };

  // 나올 수 있는 상품을 미리 보여 준다
  function prizeList() {
    const { claw } = ctx.profile; const left = missingPrizes(claw).length;
    return h('div', { class: 'nine' }, h('div', {}, h('div', { class: 'shelf-top' }, h('b', {}, left ? '상자 속 상품' : '다 모았어!'), h('b', {}, `${PRIZES.length - left}/${PRIZES.length}`)),
      h('div', { class: 'shelf' }, PRIZES.map((p) => { const mine = claw.items.some((x) => x.id === p.id); return h('div', { class: mine ? 'mine' : '' }, art(`prize-${p.id}`), mine ? '✓ ' : '', p.name); })),
      h('div', { class: 'center fine' }, `희귀한 친구${ctx.state.settings.phoneOn ? '나 폰 시간 쿠폰' : ''}도 숨어 있어!`)));
  }

  function machine() {
    const canPlay = ctx.profile.claw.keys.length > 0; const help = assist(ctx.profile.claw);
    const boxes = layoutBoxes(Math.random);
    let { x, y } = C.home; let step = canPlay ? 'x' : 'off'; let holding = false; let last = 0; let gear = 0; let from = 0;
    const boxEls = boxes.map((b, i) => { const el = art(`box-${'abc'[i % 3]}`, 0, 'gift'); place(el, b.x, b.y); return el; });
    const shades = boxes.map((b) => { const el = h('div', { class: 'shade' }); place(el, b.x, b.y); return el; });
    const hole = art('claw-hole', 0, 'hole'); place(hole, C.home.x, C.home.y);
    const el = {
      target: h('div', { class: 'target' }, h('i'), h('i'), h('i'), h('i')), beam: h('div', { class: 'beam' }), claw: art('claw-open', 0, 'arm'),
      gx: h('i', { class: 'guide x' }), gy: h('i', { class: 'guide y' }), text: h('p', {}), deck: h('div', { class: 'deck' }), top: h('div', {}),
    };
    const board = h('div', { class: 'board', role: 'img', 'aria-label': '위에서 본 랜덤박스 기계' }, h('div', { class: 'wall' }), hole, shades, boxEls, el.gx, el.gy, el.target, el.beam, el.claw, h('div', { class: 'glass' }));
    const cabinet = h('div', { class: 'cabinet' }, board, art('claw-cabinet', 0, 'skin'), h('div', { class: 'sign' }, '랜덤박스'),
      h('div', { class: 'msg', role: 'status' }, buddyImg(ctx, 'face'), el.text), el.deck);
    const talk = (text) => { el.text.textContent = text; };
    const btn = Object.fromEntries([['x', '오른쪽'], ['y', '위로']].map(([a, name]) => [a, h('button', { class: 'push' }, art(`claw-btn-${a}`), name)]));

    function draw(height = 1) {                      // height 1: 떠 있음, 0: 바닥
      place(el.target, x, y); place(el.claw, x, y - LIFT * height); el.beam.style.top = pct(y - LIFT);
      el.claw.style.width = `${height > 0.66 ? 19 : height > 0.33 ? 17.5 : 16}%`;   // 크기는 세 단계로만 바꿔 점 그림을 살린다
      el.gx.style.left = pct(x); el.gy.style.top = pct(y);
      el.gx.hidden = !(help.guide && step === 'x'); el.gy.hidden = !(help.guide && step === 'y');
      for (const a of ['x', 'y']) {
        const off = step !== a; const src = `assets/ui/claw-btn-${a}${off ? '-off' : holding ? '-down' : ''}.svg`;
        btn[a].setAttribute('aria-disabled', String(off));
        if (btn[a].firstChild.getAttribute('src') !== src) btn[a].firstChild.src = src;
      }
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
      ctx.feedback.open(); holding = true; from = axis === 'x' ? x : y; last = performance.now(); draw(); raf = requestAnimationFrame(frame);
    }
    const pause = () => { if (!holding) return; holding = false; cancelAnimationFrame(raf); draw(); };      // 전화·알림 등으로 끊기면 멈추기만 한다. 다시 누르면 이어 간다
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
      step = 'busy'; draw();
      const got = aim(boxes, x, y, help.magnet);
      save((p) => ({ ...p, claw: playRound(p.claw, got.hit, { rng: Math.random, pool: CHARACTER_POOL, phoneOn: ctx.state.settings.phoneOn }) }));   // 결과를 먼저 저장한다
      show(el.top, status()); talk('내려간다!');
      if (help.magnet) { const a = { x, y }; const b = boxes[got.index]; await slide(300, (k) => { x = a.x + (b.x - a.x) * k; y = a.y + (b.y - a.y) * k; draw(); }); }
      await slide(650, (k) => draw(1 - k)); if (gone) return;
      el.claw.src = 'assets/ui/claw-shut.svg'; board.classList.add('bump'); ctx.feedback.play('clunk'); ctx.feedback.vibrate(got.hit ? [40, 40, 60] : 20);
      const box = got.hit ? boxEls[got.index] : null;
      if (box) { box.classList.add('held'); shades[got.index].hidden = true; } else boxEls[got.index].classList.add('giggle');
      await wait(300);
      const carry = (hh) => { if (box) place(box, x, y - LIFT * hh + 8); draw(hh); };
      await slide(500, (k) => carry(k));
      if (!box) ctx.feedback.play('boing');
      const a = { x, y };
      await slide(900, (k) => { x = a.x + (C.home.x - a.x) * k; y = a.y + (C.home.y - a.y) * k; carry(1); });
      if (gone) return;
      if (box) {                                      // 구멍 속으로 떨어진다
        await slide(350, (k) => { place(box, x, y - LIFT * (1 - k) + 8); box.style.width = `${13.7 * (1 - 0.5 * k)}%`; });
        if (!gone) opening();
        return;
      }
      const next = assist(ctx.profile.claw);
      ctx.feedback.play('low');
      talk(`꽝! ${missHint(got)}${next.magnet ? ' 다음엔 자석!' : ''}`);
      again();
    }
    function again() {
      const more = ctx.profile.claw.keys.length > 0;
      show(el.deck, h('button', { class: 'go-btn again', onclick: more ? machine : () => ctx.go('home') }, h('span', {}, more ? '한 판 더!' : '홈으로')));
    }

    show(el.top, status()); show(el.deck, btn.x, btn.y); draw();
    talk(!canPlay ? '열쇠가 없어. 걷다가 보물 상자를 만나면 나와!' : help.magnet ? '자석이 켜졌어! 이번엔 꼭 잡혀' : help.guide ? '점선을 봐! 또 꽝이면 자석을 켜 줄게' : '오른쪽을 꾹! 떼면 멈춰');
    page(el.top, cabinet, prizeList());
  }

  // 뽑은 상자 열기: 톡톡톡 → 뚜껑이 들리며 빛이 샘 → 그림자 모습 → 상품
  function opening() {
    const { prize } = ctx.profile.claw;
    const item = prize.kind === 'item' ? PRIZES.find((p) => p.id === prize.id) : null;
    const phone = prize.kind === 'phone';
    const friend = item || phone ? null : CHARACTER_POOL.find((c) => c.id === prize.charId);
    let taps = 0;
    const target = h('button', { class: 'open-box', 'aria-label': '상자 두드리기' }, h('i', { class: 'glow' }), art('box-big', 0, 'body'), art('box-big-lid', 0, 'lid'));
    const hand = art('tap-hand', 0, 'tap-hand');
    const stage = h('div', { class: 'open-stage' }, h('i', { class: 'floor' }), [-52, -26, 0, 26, 52].map((d) => h('i', { class: 'ray', style: { transform: `translateX(-50%) rotate(${d}deg)` } })), target, hand);
    const steps = h('div', { class: 'steps', role: 'img', 'aria-label': `상자를 ${C.taps}번 두드리기` }, Array.from({ length: C.taps }, (_, i) => h('i', {}, i + 1)));
    const frame = h('div', { class: 'nine navy frame' }, stage);
    const talk = h('div', {}); const foot = h('div', { class: 'list' });
    target.addEventListener('click', async () => {
      if (taps >= C.taps) return;
      taps += 1; ctx.feedback.open(); ctx.feedback.play(`crack${taps}`); ctx.feedback.vibrate([25, 40, [30, 40, 60]][taps - 1] ?? 40);
      stage.dataset.light = Math.min(3, taps); steps.children[taps - 1].className = 'on'; hand.hidden = taps >= C.taps;
      target.classList.remove('hit'); void target.offsetWidth; target.classList.add('hit');
      if (taps < C.taps) { show(talk, talkBox(taps === 1 ? '빛이 새어 나와! 또 톡!' : '한 번만 더!', 'cheer')); return; }
      show(talk, talkBox('어… 어…?', 'cheer'));
      await wait(900); if (gone) return;
      reveal();
    });
    function reveal() {
      save((p) => openPrize(p, ctx.now()));
      ctx.feedback.play('fanfare'); ctx.feedback.vibrate([120, 60, 200]);
      const bits = [[14, 30], [80, 14], [88, 40], [10, 66], [28, 84], [52, 8], [34, 14], [62, 88]].map(([left, top]) => h('i', { class: 'bit', style: { left: `${left}%`, top: `${top}%` } }));
      const pic = item ? art(`prize-${item.id}`, 0, 'prize-pic') : phone ? art('phone', 0, 'prize-pic tall') : friendImg(friend.id, { cls: 'prize-pic mid' });
      const mine = PRIZES.length - missingPrizes(ctx.profile.claw).length; const left = ctx.profile.claw.keys.length;
      steps.hidden = true;
      show(frame, h('div', { class: 'prize-stage' }, bits, pic,
        item && h('div', { class: 'nine gold tag count' }, h('span', {}, `모은 상품 ${mine}/${PRIZES.length}`)),
        item && h('div', { class: 'nine wear' }, h('div', {}, h('img', { src: wearing(item), alt: `${item.name} 꾸민 모습` })))));
      show(talk, h('div', { class: 'nine got' }, h('div', {}, h('h2', {}, `${item ? item.name : phone ? `폰 ${prize.minutes}분 쿠폰` : friend.name} 나왔다!`), phone && h('div', {}, '홈에서 부모님께 보여 드려!'), friend && h('div', {}, `${RARITY_LABEL[friend.rarity]} 친구가 도감에 왔어`))));
      const more = left > 0 && h('button', { class: 'key', onclick: machine }, h('span', {}, art('key', 0), `한 판 더! (${left}개)`));
      const home = h('button', { class: 'key', onclick: () => ctx.go('home') }, h('span', {}, '홈으로'));
      show(foot,
        item && h('button', { class: 'go-btn', onclick: () => { save((p) => choosePart(p, item.part, item.id)); ctx.feedback.play('pop'); ctx.go('dressup', { tab: 'me', part: item.part }); } }, h('span', {}, '바로 꾸미기')),
        h('div', { class: 'two' }, more, home));
    }
    show(talk, talkBox('잡았다! 상자를 톡톡톡!', 'jump'));
    page(frame, steps, talk, foot);
    window.scrollTo(0, 0);
  }
}
