// ① 레이더(미션 진행) + 포켓 모드
import { h, mmss, push } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { createTracker, addFix } from '../core/speed.js';
import { createMission, applyFix, tick, gaugePct, elapsedSec, segmentAvgKmh, starsFor, forceCharge, abort, buildTiers, snapshotMission, isResumable, restoreMission } from '../core/mission.js';
import { rollSlotReward } from '../core/spawn.js';
import { rollHalfSlot, withHalf } from '../core/coop.js';
import { CHARACTER_POOL } from '../core/characters.js';
import { updateActiveProfile, missionsToday } from '../core/state.js';
import { createGps } from '../device/gps.js';
import { saveCheckpoint, loadCheckpoint, clearCheckpoint } from '../device/storage.js';

export function missionScreen(ctx, root, args = {}) {
  const settings = ctx.state.settings;
  const useSim = settings.simMode && ctx.parentUnlocked;   // 시뮬레이션은 부모 모드를 연 상태에서만
  let usedTestTool = false;
  const params = { distanceM: settings.distanceM, minSpeedKmh: settings.minSpeedKmh, slotM: settings.slotM };
  const tiers = buildTiers(settings.star1Kmh, settings.star2Kmh);
  // 이어하기: 앱이 닫혔다 다시 열린 경우 저장해 둔 진행 상황을 잇는다(시뮬레이션 미션은 저장하지 않음)
  const snap = args.resume ? loadCheckpoint() : null;
  const resumed = !!snap && isResumable(snap, ctx.now()) && !useSim;
  let mission = resumed ? restoreMission(snap, ctx.now(), DEFAULTS.feedback, tiers) : createMission(params, ctx.now(), DEFAULTS.feedback, tiers);
  if (!resumed) clearCheckpoint();
  let tracker = createTracker();
  let lastResult = null;
  let gpsError = null;
  let pocketOn = false;
  let nextRoute = null;       // 포켓 모드 중에 미션이 끝나면 해제 후 이동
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
    radar: h('div', { class: 'radar' }, h('div', { class: 'rings' }), h('div', { class: 'sweep' }),
      h('div', { class: 'pct' }, h('span', { id: 'pct' }, '0'), h('small', {}, '%'))),
    time: h('b', {}, '00:00'), speed: h('b', {}, '-'), dist: h('b', {}, '0m'),
    stars: h('div', { class: 'status-line stars-line' }, ''),
    notice: h('div', { class: 'banner', style: { display: 'none' } }),
    status: h('div', { class: 'status-line' }, '준비 중…'),
  };
  const abortBtn = h('button', { class: 'danger', onclick: onAbort }, '그만하기');
  const testBar = ctx.parentUnlocked ? buildTestBar() : null;

  push(root, 
    h('div', { class: 'topbar' }, h('h2', {}, '🚀 미션 중'), useSim && h('span', { class: 'sim-badge' }, '🧪 시뮬레이션')),
    el.radar,
    el.status,
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, el.time, h('span', { class: 'dim' }, '걸은 시간')),
      h('div', { class: 'stat' }, el.speed, h('span', { class: 'dim' }, '내 속도 km/h'))),
    h('div', { class: 'stat' }, el.dist, h('span', { class: 'dim' }, `목표 ${params.distanceM}m · ${mission.slotsTotal}칸 · 시속 ${params.minSpeedKmh}km 이상이면 충전`)),
    el.stars,
    el.notice,
    h('button', { class: 'primary', onclick: () => setPocket(true) }, '📱 포켓 모드'),
    testBar,
    abortBtn,
  );

  /* ---------- 포켓 모드 ---------- */
  const pocketPct = h('div', { class: 'pp' }, '0%');
  const holdBar = h('i');
  const pocket = h('div', { id: 'pocket' }, pocketPct, h('div', { class: 'hint' }, '2초 길게 눌러 열기'), h('div', { class: 'hold' }, holdBar));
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
    if (on) { ctx.feedback.speak('포켓 모드 시작'); }
    if (!on && nextRoute) { const r = nextRoute; nextRoute = null; navigate(r); }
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
  function testCharge(pct) { usedTestTool = true; advance(forceCharge(mission, pct, ctx.now())); }

  /* ---------- 진행 ---------- */
  function advance({ mission: m, events }) {
    mission = m;
    for (const e of events) {
      if (e.type === 'timeout' || e.type === 'success') continue; // 종료는 finish에서
      ctx.feedback.handle(e);
    }
    if (events.some((e) => e.type === 'success')) finish('success');
    else if (events.some((e) => e.type === 'timeout')) finish('failed');
    else render();
  }

  // 걷는 중 진행 상황을 몇 초마다 임시 저장(이어하기용). 화면이 가려질 때도 저장한다.
  let cpTicks = 0;
  const saveCp = () => { if (!useSim && !done && mission.status === 'running') saveCheckpoint(snapshotMission(mission, ctx.now())); };
  const timer = setInterval(() => {
    if (disposed) return;
    advance(tick(mission, ctx.now()));
    if (++cpTicks % DEFAULTS.mission.checkpointEverySec === 0) saveCp();
  }, 1000);

  function statusText() {
    if (gpsError) return gpsError.code === 1 ? '🚫 위치 권한을 허용해 주세요' : `📡 GPS 문제: ${gpsError.message}`;
    const sinceOk = (ctx.now() - mission.lastFixOkAt) / 1000;
    if (sinceOk > 5) return '📡 신호를 찾고 있어요';
    if (lastResult && lastResult.tooFast) return '🚫 탈것은 안 돼요!';
    if (mission.lastAvgKmh == null) return '⏳ 준비 중…';
    return mission.lastAvgKmh >= mission.minSpeedKmh ? '🟢 좋아요! 이 속도로!' : '🐢 조금 더 빠르게!';
  }

  function render() {
    const pct = gaugePct(mission);
    el.radar.style.setProperty('--pct', pct);
    el.radar.querySelector('#pct').textContent = Math.floor(pct);
    el.time.textContent = mmss(elapsedSec(mission, ctx.now()));
    el.speed.textContent = mission.lastAvgKmh == null ? '-' : mission.lastAvgKmh.toFixed(1);
    el.dist.textContent = `${Math.round(mission.effectiveM)}m`;
    el.status.textContent = statusText();
    const seg = segmentAvgKmh(mission); const segStars = starsFor(seg, mission.tiers);
    el.stars.textContent = `🐾 신호 포착 ${mission.slots.length}/${mission.slotsTotal} · 이번 칸 평균 ${seg == null ? '-' : seg.toFixed(1) + 'km/h'}`
      + (segStars > 0 ? ` ${'⭐'.repeat(segStars)} 좋은 친구가 더 잘 나와요!` : ` · ${settings.star1Kmh}km/h를 넘기면 ⭐`);
    pocketPct.textContent = `${Math.floor(pct)}%`;
  }

  /* ---------- 끝내기 ---------- */
  function finish(status) {
    if (disposed || done) return;
    done = true;
    gps.stop(); ctx.wake.release(); clearInterval(timer); clearCheckpoint();
    const now = ctx.now();
    const isSim = useSim || usedTestTool;
    const rec = { startedAt: mission.startedAt, endedAt: now, status, sim: isSim, distanceM: mission.distanceM, avgKmh: mission.avgKmh, slotStars: mission.slots.map((x) => x.stars) };
    let route;
    if (status === 'success') {
      // 칸마다 보상을 뽑는다: 돈 주머니(설정에 따라) 또는 그 칸의 ⭐ 등급에 맞는 친구
      const rewards = mission.slots.map((sl) => rollSlotReward(Math.random, sl.stars, { pool: CHARACTER_POOL, pouchOn: settings.pouchOn, pouchChancePct: settings.pouchChancePct }));
      // 이번 주 협동 반쪽이 나오면 그 칸 뒤에 추가로 끼운다(친구 수는 줄지 않음)
      const halfSlot = settings.coopOn ? rollHalfSlot(Math.random, rewards.length, { missions: ctx.profile.missions, halves: ctx.profile.coopHalves, nowMs: now, sim: isSim }) : -1;
      const items = withHalf(rewards, halfSlot, now);
      ctx.update((st) => updateActiveProfile(st, (p) => ({
        ...p,
        missions: [...p.missions, rec],
        pending: { items, total: rewards.length, sim: isSim, avgKmh: mission.avgKmh },     // 앱이 꺼져도 수집할 수 있게 저장
      })));
      ctx.feedback.handle({ type: 'success' });
      route = { name: 'collect' };
    } else {
      // 안전 상한 종료: 보상 없음, 기록만 남김(하루 횟수에는 세지 않음)
      ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, missions: [...p.missions, rec] })));
      ctx.feedback.handle({ type: 'timeout' });
      route = { name: 'fail', args: { remainingToday: ctx.state.settings.dailyMissionLimit - missionsToday(ctx.profile, now) } };
    }
    render();
    if (pocketOn) nextRoute = route; else navigate(route);
  }
  function navigate(r) { disposed = true; ctx.go(r.name, r.args); }

  function onAbort() {
    if (!abortArmed) {
      abortArmed = true; abortBtn.textContent = '정말 그만할까요? 한 번 더 누르면 끝나요';
      setTimeout(() => { abortArmed = false; abortBtn.textContent = '그만하기'; }, 3000);
      return;
    }
    mission = abort(mission, ctx.now()); clearCheckpoint();
    disposed = true; ctx.go('home');   // 중도 포기는 기록·보상 없음, 오늘 횟수에도 넣지 않음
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
    el.notice.textContent = `📵 화면을 벗어난 ${gap}초 동안은 기록이 멈췄어요`;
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
    ctx.toast('미션 중에는 뒤로 갈 수 없어요');
  };
  window.addEventListener('popstate', onPop);

  /* ---------- 시작 ---------- */
  ctx.wake.acquire();
  gps.start(useSim ? 'sim' : 'real');
  ctx.feedback.speak(resumed ? '미션을 이어서 시작해요' : '미션 시작! 힘차게 걸어요');
  if (resumed) ctx.toast('걷던 미션을 이어서 해요');
  render();

  return () => {            // 화면을 떠날 때 정리
    disposed = true;
    clearInterval(timer); gps.stop(); ctx.wake.release();
    document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('pagehide', saveCp); window.removeEventListener('popstate', onPop); clearTimeout(noticeTimer);
    cancelHold(); pocket.remove();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  };
}
