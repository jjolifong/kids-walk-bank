// ① 레이더(미션 진행) + 포켓 모드
import { h, mmss, push, show } from './dom.js';
import { art, buddyImg, heroImg, friendImg, say, starRow } from './art.js';
import { collectScreen } from './collect.js';
import { DEFAULTS } from '../core/defaults.js';
import { createTracker, addFix } from '../core/speed.js';
import { createMission, clearSlow, targetKmhOf, setWarnKmh, minutesFor, avgEffectiveKmh, applyFix, tick, gaugePct, elapsedSec, segmentAvgKmh, starsFor, slotEndM, forceCharge, abort, buildTiers, snapshotMission, pauseSnapshot, isResumable, restoreMission } from '../core/mission.js';
import { paceRow } from './pace.js';
import { rollSlotReward } from '../core/spawn.js';
import { grantSlots, completeMission } from '../core/reward.js';
import { earnLeft, finishBonusFor } from '../core/earnings.js';
import { CHARACTER_POOL } from '../core/characters.js';
import { companionOf, withName, lockedCompanions } from '../core/companions.js';
import { updateActiveProfile, missionsUsedToday, pendingItems } from '../core/state.js';
import { createGps } from '../device/gps.js';
import { saveCheckpoint, loadCheckpoint, clearCheckpoint } from '../device/storage.js';

export function missionScreen(ctx, root, args = {}) {
  const settings = ctx.state.settings;
  const useSim = settings.simMode && ctx.parentUnlocked;   // 시뮬레이션은 부모 모드를 연 상태에서만
  let usedTestTool = false;
  const isSimRun = () => useSim || usedTestTool;
  const params = { distanceM: settings.distanceM, minSpeedKmh: settings.minSpeedKmh, slotM: settings.slotM };
  const tiers = buildTiers(settings.star1Kmh, settings.star2Kmh);
  // 이어하기: 앱이 닫혔다 다시 열린 경우 저장해 둔 진행 상황을 잇는다(시뮬레이션 미션은 저장하지 않음)
  const snap = args.resume ? loadCheckpoint() : null;
  const resumed = !!snap && isResumable(snap, ctx.now()) && !useSim;
  let mission = resumed ? restoreMission(snap, ctx.now(), DEFAULTS.feedback, tiers) : createMission(params, ctx.now(), DEFAULTS.feedback, tiers);
  mission = setWarnKmh(mission, targetKmhOf(settings));     // 이어 걸을 때도 지금 고른 목표 속도로
  // runId: 이 미션의 번호. 칸 보상을 두 번 주지 않도록 기록과 짝을 맞춘다(이어해도 유지)
  mission = { ...mission, runId: mission.runId ?? ctx.now() };
  usedTestTool = !!mission.testTool;                       // 강제 충전을 쓴 미션은 쉬었다 이어도 테스트로 남는다
  if (!resumed && !useSim) clearCheckpoint();              // 시뮬레이션은 아이가 걷던 기록을 건드리지 않는다
  let tracker = createTracker();
  let lastResult = null;
  let gpsError = null;
  let pocketOn = false;
  let closeFinder = null;     // 친구 잡기에서 켠 카메라를 끄는 함수
  let catching = null;        // 걷는 중 친구 잡기 화면(겹쳐 열림)
  let nextRoute = null;       // 포켓 모드·친구 잡기 중에 미션이 끝나면 닫은 뒤 이동
  let abortArmed = false;
  let disposed = false;
  let done = false;

  const gps = createGps({
    now: ctx.now,
    onFix: (fix) => {
      gpsError = null;
      const r = addFix(tracker, fix);
      tracker = r.tracker; lastResult = r.result;
      advance(applyFix(mission, r.result, ctx.now()));
    },
    onError: (err) => { gpsError = err; render(); },
  });

  /* ---------- 화면 요소 ---------- */
  const el = {
    next: h('b', {}, '-'),
    pace: h('div', { class: 'pace', role: 'status' }, '준비 중…'),
    hero: heroImg(ctx, 'walk', 'who hero'), buddy: buddyImg(ctx, 'walk', 'who buddy bounce'), target: art('mystery', 0, 'who target'),
    fill: h('i', {}), dist: h('b', {}, ''), eta: h('small', {}, ''), avg: h('b', {}, '-'),
    slots: h('div', { class: 'slots', style: {} }),
    say: h('div', {}), time: h('span', {}, '00:00'), speed: h('b', {}, '-'),
    notice: h('div', { class: 'banner', style: { display: 'none' } }),
  };
  el.slots.style.setProperty('--n', mission.slotsTotal > 5 ? Math.ceil(mission.slotsTotal / 2) : mission.slotsTotal);
  const faces = {};           // 칸 번호 → 그 칸에서 나온 보상(잡은 뒤 얼굴을 보여 준다)
  let slotsKey = ''; let sayKey = '';
  const catchBtn = h('button', { class: 'primary catch', style: { display: 'none' }, onclick: openCatch });
  const pocketBtn = h('button', { class: 'pocket-btn', onclick: () => setPocket(true) }, art('pocket', 24), '포켓 모드');
  const abortBtn = h('button', { class: 'quit', onclick: onAbort }, '그만하기');
  const testBar = ctx.parentUnlocked ? buildTestBar() : null;

  push(root,
    h('div', { class: 'topbar' }, h('h2', {}, art('star', 24), '걷기'), useSim && h('span', { class: 'sim-badge' }, '🧪 시뮬레이션'),
      h('span', { class: 'pill gold' }, `목표 ${params.distanceM}m`)),
    el.notice,
    h('div', { class: 'walk' },
      h('div', { class: 'walk-top' }, el.pace),
      h('div', { class: 'scene' }, art('scene-walk', 0, 'bg'), el.target, el.hero, el.buddy,
        // 하늘에 크게: 다음 친구까지 남은 거리와 평균 속도
        h('div', { class: 'walk-stats' },
          h('div', {}, h('small', {}, '다음 친구까지'), h('div', {}, el.next, 'm'), el.eta),
          h('div', {}, h('small', {}, '평균 속도'), h('div', {}, el.avg, 'km/h'), h('small', {}, '지금 ', el.speed)))),
      h('div', { class: 'bar-row' }, h('div', { class: 'bar' }, el.fill), el.dist)),
    paceRow(ctx, { onChange: (kmh) => { mission = setWarnKmh(mission, kmh); render(); } }),
    el.slots,
    el.say,
    catchBtn,
    h('div', { class: 'walk-util' }, pocketBtn, abortBtn),
    h('div', { class: 'walk-info' }, el.time),
    testBar,
  );

  /* ---------- 포켓 모드 ---------- */
  const pocketPct = h('div', { class: 'pp' }, '0%');
  const holdBar = h('i');
  const pocket = h('div', { id: 'pocket' }, pocketPct, h('div', { class: 'hint' }, '2초 꾹 눌러 열기'), h('div', { class: 'hold' }, holdBar));
  document.body.append(pocket);
  let holdStart = 0, holdRaf = 0;
  const holdLoop = () => {
    const f = Math.min(1, (performance.now() - holdStart) / DEFAULTS.pocketHoldMs);
    holdBar.style.width = `${f * 100}%`;
    if (f >= 1) { cancelHold(); setPocket(false); } else holdRaf = requestAnimationFrame(holdLoop);
  };
  function cancelHold() { cancelAnimationFrame(holdRaf); holdStart = 0; holdBar.style.width = '0'; }
  pocket.addEventListener('pointerdown', (e) => { e.preventDefault(); holdStart = performance.now(); holdRaf = requestAnimationFrame(holdLoop); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) pocket.addEventListener(t, cancelHold);
  pocket.addEventListener('contextmenu', (e) => e.preventDefault());

  function setPocket(on) {
    pocketOn = on;
    pocket.classList.toggle('on', on);
    if (on) { ctx.feedback.speak('포켓 모드! 주머니에 쏙!'); }
    if (!on) followRoute();
  }
  // 포켓 모드와 친구 잡기가 모두 닫혔을 때만 다음 화면으로 넘어간다
  function followRoute() {
    if (!nextRoute || pocketOn || catching) return;
    const r = nextRoute; nextRoute = null; navigate(r);
  }

  /* ---------- 걷는 중 친구 잡기 ---------- */
  // 미션 화면(GPS·시간)은 뒤에서 그대로 돌고, 그 위에 수집 화면을 겹쳐 연다.
  function openCatch() {
    if (catching || disposed || !pendingItems(ctx.profile.pending).length) return;
    catching = h('div', { class: 'overlay' });
    document.body.append(catching);
    closeFinder = collectScreen(ctx, catching, { onDone: closeCatch, isMoving: () => (lastResult?.avgKmh ?? 0) >= DEFAULTS.finder.movingKmh });
  }
  function closeCatch() {
    closeFinder?.(); closeFinder = null;
    if (catching) { catching.remove(); catching = null; }
    mission = clearSlow(mission);       // 멈춰서 잡은 시간은 "느림"으로 치지 않는다
    if (nextRoute) followRoute(); else if (!disposed) render();
  }

  /* ---------- 시뮬레이션·테스트 도구 (부모 모드에서만 보임) ---------- */
  function buildTestBar() {
    const bar = h('div', { class: 'sim-bar' }, h('div', { class: 'dim' }, '🧪 부모 테스트 도구'));
    if (useSim) {
      const row = h('div', { class: 'row' });
      DEFAULTS.simSpeeds.forEach((sp) => {
        const b = h('button', { onclick: () => { gps.setSimSpeed(sp.id); [...row.children].forEach((c) => c.classList.toggle('active', c === b)); } }, sp.label);
        if (sp.id === 'stop') b.classList.add('active');
        row.append(b);
      });
      bar.append(row);
    }
    bar.append(h('div', { class: 'row', style: { marginTop: '8px' } },
      h('button', { onclick: () => testCharge(50) }, '⚡ 게이지 50%'),
      h('button', { onclick: () => testCharge(100) }, '⚡ 100% (성공)')));
    return bar;
  }
  function testCharge(pct) { usedTestTool = true; mission = { ...mission, testTool: true }; advance(forceCharge(mission, pct, ctx.now())); }

  /* ---------- 진행 ---------- */
  function advance({ mission: m, events }) {
    mission = m;
    if (mission.slots.length > (mission.awarded || 0)) awardSlots();
    for (const e of events) {
      if (catching && (e.type === 'slow' || e.type === 'recovered' || e.type === 'pulse')) continue;   // 잡는 동안에는 재촉하지 않는다
      if (e.type === 'timeout' || e.type === 'success') continue; // 종료는 finish에서
      ctx.feedback.handle(e);
    }
    if (events.some((e) => e.type === 'success')) finish('success');
    else if (events.some((e) => e.type === 'timeout')) finish('failed');
    else render();
  }

  // 새로 채운 칸의 보상을 바로 뽑아 저장한다. 임시 저장도 함께 남겨 이어하기에서 두 번 받지 않게 한다.
  function awardSlots() {
    // 이번 주에 다 벌었으면 돈이 든 상자는 나오지 않고 황금열쇠 상자만 나온다
    const moneyOn = earnLeft(ctx.profile.ledger, ctx.now(), settings.weeklyEarnLimit, isSimRun()) > 0;
    // 아직 안 열렸고, 안 연 상자에도 들어 있지 않은 짝꿍만
    const waiting = pendingItems(ctx.profile.pending).map((x) => x.buddy); const buddies = () => lockedCompanions(ctx.profile).filter((id) => !waiting.includes(id));
    const roll = (stars) => rollSlotReward(Math.random, stars, { pool: CHARACTER_POOL, pouchOn: settings.pouchOn, moneyOn, keysOn: settings.clawOn, pouchChancePct: settings.pouchChancePct, buddies: buddies() });
    const r = grantSlots(ctx.profile, mission, { nowMs: ctx.now(), sim: isSimRun(), roll });
    mission = r.mission;
    if (r.profile !== ctx.profile) ctx.update((st) => updateActiveProfile(st, () => r.profile));
    saveCp();
  }

  // 걷는 중 진행 상황을 몇 초마다 임시 저장(이어하기용). 화면이 가려질 때도 저장한다.
  let cpTicks = 0;
  const saveCp = () => { if (!useSim && !done && mission.status === 'running') saveCheckpoint(snapshotMission(mission, ctx.now())); };
  const timer = setInterval(() => {
    if (disposed) return;
    advance(tick(mission, ctx.now()));
    if (++cpTicks % DEFAULTS.mission.checkpointEverySec === 0) saveCp();
  }, 1000);

  // 지금 상태 한마디: [문구, 색 이름]. 색만으로 구별하지 않도록 문구가 항상 다르다.
  function paceState() {
    if (gpsError) return [gpsError.code === 1 ? '위치 권한을 켜 줘!' : `GPS 문제: ${gpsError.message}`, 'stop'];
    const sinceOk = (ctx.now() - mission.lastFixOkAt) / 1000;
    if (sinceOk > 5) return ['위치 찾는 중…', ''];
    if (lastResult && lastResult.tooFast) return ['바퀴 감지! 걸어야 올라가', 'stop'];
    if (mission.lastAvgKmh == null) return ['준비 중…', ''];
    if (mission.lastAvgKmh < mission.minSpeedKmh) return ['조금만 더 빠르게 걷자!', 'low'];
    if (mission.lastAvgKmh < mission.warnKmh) return ['목표보다 느려!', 'low'];
    // ⭐⭐를 이미 채운 채 더 빨리 뛰면 얻는 것 없이 지치기만 한다
    const top = mission.tiers[0]; if (mission.lastAvgKmh > top.minKmh && starsFor(segmentAvgKmh(mission), mission.tiers) === top.stars) return ['별 둘! 천천히 가도 돼', 'ok'];
    return ['속도 좋아!', 'ok'];
  }

  function renderSlots(items) {
    for (const it of items) if (it.slot) faces[it.slot] = it;
    const waiting = new Set(items.map((x) => x.slot));
    const key = `${mission.slots.length}|${[...waiting].join()}`;
    if (key === slotsKey) return;
    slotsKey = key;
    show(el.slots, Array.from({ length: mission.slotsTotal }, (_, i) => {
      const n = i + 1; const filled = n <= mission.slots.length; const face = faces[n];
      if (filled && waiting.has(n)) return h('div', { class: 'slot now' }, h('em', {}, n), art('mystery'), h('u', {}, '!'));
      if (filled) return h('div', { class: 'slot met' }, h('em', {}, n), face?.charId ? friendImg(face.charId) : art(face ? 'chest' : 'star'), h('u', {}, '✓'));
      return h('div', { class: 'slot' }, h('em', {}, n), art('mystery'));
    }));
  }

  function render() {
    const items = pendingItems(ctx.profile.pending); const waiting = items.length;
    const k = mission.slots.length;
    catchBtn.style.display = waiting && !done ? '' : 'none';
    if (waiting) show(catchBtn, art('star', 26), `지금 잡기${waiting > 1 ? ` (${waiting}번)` : ''}`);
    pocketBtn.classList.toggle('primary', !waiting);

    // 다음 친구까지 남은 거리와, 친구 쪽으로 다가가는 용사
    const from = k ? slotEndM(mission, k) : 0; const to = slotEndM(mission, Math.min(k + 1, mission.slotsTotal));
    const left = Math.max(0, to - mission.effectiveM); const part = to > from ? Math.min(1, Math.max(0, (mission.effectiveM - from) / (to - from))) : 1;
    el.next.textContent = Math.ceil(left);
    el.hero.style.left = `${3 + part * 38}%`; el.buddy.style.left = `${22 + part * 38}%`;

    const [text, cls] = paceState();
    el.pace.textContent = text; el.pace.className = `pace ${cls}`;
    const pct = gaugePct(mission);
    el.fill.style.width = `${pct}%`;
    el.dist.textContent = `${Math.floor(mission.effectiveM)}m / ${mission.distanceM}m`;
    // 다음 친구까지 걸리는 시간: 지금까지의 평균 속도로 어림한다(아직 모르면 목표 속도)
    el.eta.textContent = left > 0 ? `약 ${minutesFor(left, Math.max(mission.minSpeedKmh, segmentAvgKmh(mission) ? avgEffectiveKmh(mission) : mission.warnKmh))}분 더` : '다 걸었어!';
    // 별은 칸마다 평균으로 정해지므로 지금 칸의 평균을 보여 준다(칸이 막 바뀌었으면 전체 평균)
    const avg = segmentAvgKmh(mission) ?? avgEffectiveKmh(mission);
    el.avg.textContent = avg == null ? '-' : avg.toFixed(1);
    el.time.textContent = `걸은 시간 ${mmss(elapsedSec(mission, ctx.now()))}`;
    el.speed.textContent = mission.lastAvgKmh == null ? '-' : mission.lastAvgKmh.toFixed(1);
    const segStars = starsFor(segmentAvgKmh(mission), mission.tiers);
    renderSlots(items);
    const last = items.findLast?.((x) => x.slot)?.slot;
    const sk = waiting ? `w${last}` : `s${segStars}`;
    if (sk !== sayKey) {
      sayKey = sk;
      show(el.say, waiting ? say(ctx, last ? `삐빅! ${last}번 친구 등장. 멈추고 확인!` : '친구가 기다려. 멈추고 확인!', 'cheer')
        : segStars ? say(ctx, [starRow(segStars, 22), segStars >= 2 ? ' 전설 친구 확률 업!' : ' 희귀 친구 확률 업!'], 'cheer')
          : say(ctx, `평균 시속 ${settings.star1Kmh}km면 별이 떠! 꾸준히 걷자!`));
    }
    pocketPct.textContent = `${Math.floor(pct)}%`;
  }

  /* ---------- 끝내기 ---------- */
  function finish(status) {
    if (disposed || done) return;
    done = true;
    gps.stop(); ctx.wake.release(); clearInterval(timer);
    const now = ctx.now();
    keepRest(status === 'success' ? null : pauseSnapshot(mission, now));
    const sim = isSimRun();
    let route;
    if (status === 'success') {
      // 칸 보상은 걷는 동안 이미 줬다. 목표를 다 걸었을 때만 완주 보너스를 주고 폰 배터리를 한 칸 채운다.
      ctx.update((st) => updateActiveProfile(st, (p) => completeMission(p, mission, { nowMs: now, sim, phoneMinutes: settings.phoneOn ? settings.phoneMinutes : null,
        bonus: finishBonusFor(starsFor(mission.avgKmh, tiers), settings), weeklyEarnLimit: settings.weeklyEarnLimit })));
      ctx.feedback.handle({ type: 'success', distanceM: mission.distanceM });
      route = { name: 'collect', args: { finished: { total: mission.slotsTotal, avgKmh: mission.avgKmh } } };
    } else {
      // 안전 상한 종료: 채운 칸의 보상은 그대로 두고, 한 칸도 못 채웠으면 실패 기록만 남긴다
      if (!mission.slots.length) {
        const rec = { startedAt: mission.startedAt, endedAt: now, status, sim, distanceM: mission.distanceM, avgKmh: mission.avgKmh, slotStars: [] };
        ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, missions: [...p.missions, rec] })));
      }
      ctx.feedback.handle({ type: 'timeout' });
      route = { name: 'fail', args: { slots: mission.slots.length, remainingToday: ctx.state.settings.dailyMissionLimit - missionsUsedToday(ctx.profile, now) } };
    }
    render();
    nextRoute = route; followRoute();
  }
  // 남은 거리를 오늘 안에 이어 걸을 수 있게 남기거나(snap), 다 걸었으면 지운다
  function keepRest(snap) {
    if (useSim) return;
    if (snap) saveCheckpoint(snap); else clearCheckpoint();
  }
  function navigate(r) { disposed = true; ctx.go(r.name, r.args); }

  function onAbort() {
    if (!abortArmed) {
      abortArmed = true; abortBtn.classList.add('armed'); abortBtn.textContent = useSim ? '끝낼래? 한 번 더 누르면 끝!' : '쉴래? 오늘 이어 걸을 수 있어!';
      setTimeout(() => { abortArmed = false; abortBtn.classList.remove('armed'); abortBtn.textContent = '그만하기'; }, 3000);
      return;
    }
    // 채운 칸의 보상은 갖고, 남은 거리는 오늘 안에 이어 걷는다. 새 미션이 아니라서 하루 칸 수는 늘지 않는다.
    keepRest(pauseSnapshot(mission, ctx.now())); mission = abort(mission, ctx.now());
    disposed = true; ctx.go(pendingItems(ctx.profile.pending).length ? 'collect' : 'home');
  }

  /* ---------- 다른 앱으로 갔다 돌아왔을 때 ---------- */
  // 브라우저는 화면 밖에 있는 동안 GPS를 전달하지 않는다 → 그 시간 동안은 기록이 멈춘다.
  let hiddenAt = null; let noticeTimer = 0;
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') { hiddenAt = ctx.now(); saveCp(); return; }
    if (hiddenAt == null || mission.status !== 'running') return;
    const gap = Math.round((ctx.now() - hiddenAt) / 1000); hiddenAt = null;
    if (gap < 3) return;
    ctx.feedback.handle({ type: 'hiddenReturn' });
    el.notice.textContent = `화면을 벗어난 ${gap}초는 기록이 멈췄어!`;
    el.notice.style.display = '';
    clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { el.notice.style.display = 'none'; }, 10000);
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', saveCp);

  /* ---------- 뒤로 가기 막기 ---------- */
  // 주머니 속 제스처로 뒤로 가기가 눌려도 미션 화면에 머문다. (시스템이 페이지를 닫는 경우는 이어하기가 받쳐 준다)
  history.pushState({ mission: true }, '');
  const onPop = () => {
    if (disposed || done) return;
    history.pushState({ mission: true }, '');
    ctx.toast('걷는 중에는 뒤로 못 가!');
  };
  window.addEventListener('popstate', onPop);

  /* ---------- 시작 ---------- */
  ctx.wake.acquire();
  gps.start(useSim ? 'sim' : 'real');
  ctx.feedback.speak(resumed ? '이어서 출발!' : `출발! ${withName(companionOf(ctx.profile).name)} 같이 걷자!`);
  if (resumed) ctx.toast('아까 걷던 데서 이어서!');
  render();

  return () => {            // 화면을 떠날 때 정리
    disposed = true;
    clearInterval(timer); gps.stop(); ctx.wake.release();
    document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('pagehide', saveCp); window.removeEventListener('popstate', onPop); clearTimeout(noticeTimer);
    cancelHold(); pocket.remove(); closeFinder?.(); if (catching) { catching.remove(); catching = null; }
    ctx.feedback.hush();
  };
}
