// ② 잡기 · 목표 달성 · 실패 화면. 부모가 켜 두면 카메라 돋보기로 숨은 친구를 찾는다(js/ui/finder.js).
// 칸마다 확보한 보상(친구 또는 보물 상자)을 차례로 연다. 하나 열 때마다 저장해서 앱이 꺼져도 이어진다.
// 걷는 중에는 미션 화면 위에 겹쳐 열리고(args.onDone), 미션 뒤에는 홈·미션 화면에서 단독으로 열린다.
import { h, won, show, push } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { updateActiveProfile, pendingItems } from '../core/state.js';
import { makeEntry, append } from '../core/ledger.js';
import { takeFirst } from '../core/reward.js';
import { isResumable } from '../core/mission.js';
import { loadCheckpoint } from '../device/storage.js';
import { chargeFrom } from '../core/phoneTime.js';
import { earnLeft } from '../core/earnings.js';
import { addKey } from '../core/claw.js';
import { batteryRow } from './battery.js';
import { createFinderStage } from './finder.js';
import { isCompanionOpen, meetCompanion, companionOf } from '../core/companions.js';
import { levelOf, levelBefore } from '../core/level.js';
import { levelUpOverlay } from './level.js';
import { art, buddyImg, heroImg, friendImg, say, scene, starRow } from './art.js';

const safety = () => h('div', { class: 'banner' }, '멈췄어? 주변 먼저 확인!');

const byId = (id) => CHARACTER_POOL.find((c) => c.id === id);

// 반환값: 화면을 떠날 때 부를 정리 함수(카메라 끄기)
export function collectScreen(ctx, root, args = {}) {
  const start = ctx.profile.pending;
  const inMission = !!args.onDone;                 // 걷는 중에 연 경우: 끝나면 미션 화면으로 돌아간다
  const leave = args.onDone || (() => ctx.go('home'));
  const total = args.finished?.total ?? start?.total ?? pendingItems(start).length;
  const sim = !!start?.sim;
  const avgKmh = args.finished?.avgKmh ?? start?.avgKmh ?? null;
  // 목표를 다 걸었나. 표시가 없는 예전 저장본은 성공한 미션에서만 만들어졌다.
  const complete = !!args.finished || (start?.complete ?? !pendingItems(start).some((x) => x.slot));
  if (!pendingItems(start).length) {
    if (start) ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, pending: null })));
    if (args.finished) showWin(); else leave();
    return null;
  }
  let finder = null; let ready = false;            // ready: [돋보기 켜기]를 눌러 멈춘 것을 확인했다
  const closeFinder = () => { finder?.stop(); finder = null; };
  showNext();
  return closeFinder;

  // 친구·보물 상자가 나오는 무대. 돋보기를 켜 두었으면 먼저 찾아야 누를 수 있다.
  // 찾기 전에는 무엇인지 짐작할 수 없게 제목·안내말·누르는 횟수를 똑같이 보여 준다.
  function showStage({ head, secret, creature, extra = [], after = [], foundText }) {
    if (!ctx.state.settings.finderOn) { show(root, head, safety(), say(ctx, foundText, 'cheer'), scene('catch', 'stage', creature, extra), after); return; }
    if (!ready) {
      show(root, secret, safety(), say(ctx, '근처에 뭔가 숨었어! 멈춰서 찾아보자!', 'cheer'),
        scene('catch', 'stage', h('div', { class: 'lens idle' }, art('mystery'))),
        h('button', { class: 'primary', onclick: () => { ready = true; showStage({ head, secret, creature, extra, after, foundText }); } }, '멈췄어! 돋보기 켜기'));
      return;
    }
    const top = h('div', {}, secret); const bottom = h('div', { class: 'finder-foot' });
    const bubble = h('div', {}); const sayTo = (text, pose) => show(bubble, say(ctx, text, pose));
    closeFinder();
    finder = createFinderStage(ctx, { creature, sayTo, hint: '뭐가 숨었을까?', isMoving: args.isMoving, sim: ctx.state.settings.simMode && ctx.parentUnlocked,
      onFound: () => { show(top, head); show(bottom, after); sayTo(`찾았다! ${foundText}`, 'jump'); } });
    finder.el.append(...extra);
    show(root, top, safety(), bubble, finder.el, bottom);
    sayTo('돋보기를 켜는 중이야!', 'wave'); finder.start();
  }

  // 하나를 연 뒤의 아래쪽: 남았으면 [다음], 다 열었으면 완료 안내
  function footer() {
    const left = pendingItems(ctx.profile.pending).length;
    if (left) return h('button', { class: 'primary', onclick: showNext }, `다음 친구 만나기 (${left}번 남음)`);
    if (inMission) return h('button', { class: 'primary', onclick: leave }, '▶ 이어서 걷기');
    if (complete) return h('button', { class: 'primary', onclick: showWin }, art('star', 26), '오늘 목표 완료!');
    return [say(ctx, isResumable(loadCheckpoint(), ctx.now()) ? '남은 길은 오늘 안에 이어 걷자! 다 걸으면 상점이 열려.' : '여기까지 만난 친구는 다 네 친구! 상점은 끝까지 걸은 날 열려.'), h('button', { class: 'primary', onclick: leave }, '홈으로')];
  }

  // 완주 보너스. 이번 주 상한까지 다 벌었으면 그것도 알린다.
  function bonusCard() {
    const { weeklyEarnLimit } = ctx.state.settings;
    const bonus = ctx.profile.missions.findLast((m) => m.status === 'success')?.bonus ?? 0;
    const full = earnLeft(ctx.profile.ledger, ctx.now(), weeklyEarnLimit, sim) === 0;
    if (!bonus && !full) return null;
    return h('div', { class: 'card center list' }, bonus > 0 && h('b', {}, `완주 보너스 +${won(bonus)}`), full && h('div', {}, `이번 주 ${won(weeklyEarnLimit)} 다 벌었어! 최고!`));
  }

  // 방금 걸은 미션이 채운 폰 배터리. 가득 찼으면 쿠폰을 알린다.
  function chargeCard() {
    const run = ctx.profile.missions.findLast((m) => m.status === 'success')?.runId;
    const got = ctx.state.settings.phoneOn && chargeFrom(ctx.profile.phone, run);
    if (!got) return null;
    const left = DEFAULTS.phone.cells - got.count;
    return h('div', { class: `card center list${got.coupon ? ' bg-legend' : ''}` }, batteryRow(got.count, { big: true, fresh: true }),
      h('b', {}, got.coupon ? `배터리 가득! 폰 ${got.coupon.minutes}분 쿠폰 획득!` : `폰 배터리 한 칸 충전! ${left}칸 남았어`),
      got.coupon && h('div', { class: 'dim' }, '홈에서 부모님께 쿠폰을 보여 드려!'));
  }

  // 목표 달성: 활짝 열린 상점 앞에서 친구들과 함께 축하한다
  function showWin() {
    const crew = CHARACTER_POOL.filter((c) => ctx.profile.collection[c.id] > 0).slice(-4);
    const avg = avgKmh && avgKmh <= DEFAULTS.gps.maxSpeedKmh ? `평균 시속 ${avgKmh.toFixed(1)}km로 ` : '';
    show(root,
      h('div', { class: 'card win center' }, h('span', { class: 'pill green' }, '오늘 목표 완료!'), h('h2', {}, `${total}칸 클리어! 상점 열림!`)),
      scene('win', 'win-scene', heroImg(ctx, 'front', 'who hero'), buddyImg(ctx, 'jump', 'who buddy bounce'),
        h('div', { class: 'crew' }, crew.map((c) => friendImg(c.id)))),
      bonusCard(),
      chargeCard(),
      say(ctx, `${avg}끝까지 걸었어. 최고야!`, 'jump'),
      h('button', { class: 'primary', onclick: () => ctx.go('shop') }, art('shop', 28), '상점 가기'),
      h('button', { class: 'quiet', onclick: () => ctx.go('home') }, '홈으로'));
    // 오늘 걸은 거리로 레벨이 올랐으면 축하한다
    const run = ctx.profile.missions.findLast((m) => m.status === 'success')?.runId; const from = levelBefore(ctx.profile, run);
    if (levelOf(ctx.profile).level > from) { const over = levelUpOverlay(ctx, from, () => over.remove()); root.append(over); ctx.feedback.play('fanfare'); }
  }

  function showNext() {
    const items = pendingItems(ctx.profile.pending);
    if (!items.length) { leave(); return; }
    const item = items[0];
    const number = item.slot ?? total - items.length + 1;
    const isPouch = item.kind === 'pouch';
    const ch = item.charId ? byId(item.charId) : null;   // 보물 상자에도 친구가 들어 있을 수 있다
    const need = isPouch ? 1 : DEFAULTS.collectTapsNeeded;
    let taps = 0;

    const dots = h('div', { class: 'dots' });
    const tok = h('span', { class: 'tok', 'aria-hidden': 'true' });
    const renderDots = () => show(dots, Array.from({ length: need }, (_, i) => h('span', { class: i < taps ? 'on' : '' }, art(i < taps ? 'star' : 'star-empty', 30))));
    renderDots();

    const creature = h('button', { class: `creature${isPouch ? ' item' : ''}`, 'aria-label': isPouch ? '보물 상자 열기' : '친구 톡 누르기' }, isPouch ? art('chest') : friendImg(ch.id));
    creature.addEventListener('click', () => {
      if (taps >= need) return;            // 이미 열었으면 무시(연타로 두 번 받는 것 방지)
      taps++;
      ctx.feedback.play('pop'); ctx.feedback.vibrate(40);
      creature.classList.remove('hit'); void creature.offsetWidth; creature.classList.add('hit');
      renderDots(); tok.textContent = '톡!';
      if (taps >= need) collected();
    });

    const headOf = (title) => h('div', { class: 'topbar' }, h('h2', {}, title), item.stars > 0 && starRow(item.stars, 24), h('span', { class: 'pill gold' }, `${number} / ${total}`));
    showStage({
      head: headOf(`${number}번 ${isPouch ? '보물' : '친구'}`), secret: headOf(`${number}번 신호! 뭘까?`),
      creature, extra: [tok], after: [dots],
      foundText: isPouch ? '보물 상자다! 한 번 톡!' : '톡! 톡! 톡! 세 번이면 잡아',
    });

    function collected() {
      // 상자 속 돈도 이번 주에 남은 금액까지만
      const found = item.amount ? Math.min(item.amount, earnLeft(ctx.profile.ledger, ctx.now(), ctx.state.settings.weeklyEarnLimit, sim)) : 0;
      const buddyNew = !!item.buddy && !isCompanionOpen(ctx.profile, item.buddy);
      const wasNew = !!ch && !(ctx.profile.collection[ch.id] > 0);
      ctx.update((st) => updateActiveProfile(st, (p) => ({
        ...p,
        pending: takeFirst(p.pending),
        claw: item.key ? addKey(p.claw, { id: `k${ctx.now()}-${items.length}`, ts: ctx.now(), sim }) : p.claw,
        ...(buddyNew ? { buddies: meetCompanion(p, { id: item.buddy, ts: ctx.now(), sim }).buddies } : {}),
        collection: !ch ? p.collection : { ...p.collection, [ch.id]: (p.collection[ch.id] || 0) + 1 },
        ledger: found > 0 ? append(p.ledger, makeEntry({ type: 'find', amount: found, ts: ctx.now(), note: '보물 상자', sim, account: 'wallet' })) : p.ledger,
      })));
      ctx.feedback.play('fanfare'); ctx.feedback.vibrate([100, 60, 100, 60, 300]);
      creature.classList.add('gone');
      setTimeout(() => {
        closeFinder();
        show(root,
          h('div', { class: `reveal card center bg-${ch ? ch.rarity : 'legend'}` },
            !ch
              ? [h('h2', {}, item.buddy ? (buddyNew ? '새 짝꿍을 만났어!' : '벌써 네 짝꿍이야!') : item.key ? '황금열쇠 발견!' : '돈이 들었어!'), item.buddy ? buddyImg(ctx, 'cheer', '', item.buddy) : art(item.key ? 'key' : 'chest'),
                 item.buddy && h('h2', {}, companionOf(ctx.profile, item.buddy).name), buddyNew && h('b', {}, '꾸미기에서 함께 걸을 수 있어!'), item.key && h('b', {}, '홈에서 랜덤박스 한 판!'), found > 0 && h('div', { class: 'big-money' }, `+${won(found)}`), h('div', { class: 'dim' }, found < item.amount ? '이번 주에 벌 수 있는 돈을 다 벌었어!' : '돈은 지갑에 쏙 넣었어')]
              : [h('h2', {}, isPouch ? '상자에서 친구가 나왔어!' : wasNew ? '새 친구 저장 완료!' : '또 만났네!'), friendImg(ch.id), h('h2', {}, ch.name),
                 h('span', { class: `pill rarity-${ch.rarity}` }, RARITY_LABEL[ch.rarity]),
                 !wasNew && h('div', { class: 'dim' }, `지금 ${ctx.profile.collection[ch.id]}마리 있어`)],
            !isPouch && item.stars > 0 && h('div', { class: 'banner' }, starRow(item.stars), ' 빠르게 걸어서 확률 업된 칸이었어!')),
          footer(),
        );
      }, 500);
    }
  }
}

// 안전 상한(오래 켜 둠)으로 멈췄을 때. 걸은 거리가 있으면 오늘 안에 이어 걷는다.
export function failScreen(ctx, root, args = {}) {
  const resume = !(ctx.state.settings.simMode && ctx.parentUnlocked) && isResumable(loadCheckpoint(), ctx.now());
  const canRetry = resume || (ctx.state.settings.simMode && ctx.parentUnlocked) || args.remainingToday > 0;
  push(root,
    h('div', { class: 'card center' },
      h('h2', {}, '시간이 다 됐어!'),
      h('div', { class: 'dim' }, args.slots > 0 ? '너무 오래 걸려서 멈췄어. 채운 칸의 친구는 만날 수 있어!' : '너무 오래 걸려서 멈췄어. 이번엔 만난 친구가 없네.')),
    pendingItems(ctx.profile.pending).length > 0 ? h('button', { class: 'primary', onclick: () => ctx.go('collect') }, art('star', 26), '친구 만나러 가기')
      : canRetry ? h('button', { class: 'primary', onclick: () => { ctx.feedback.open(); ctx.go('mission', { resume }); } }, resume ? '▶ 이어서 걷기' : '▶ 다시 도전!')
             : h('div', { class: 'card dim center' }, '오늘은 끝! 내일 또 걷자'),
    h('button', { onclick: () => ctx.go('home') }, '홈으로'),
  );
}
