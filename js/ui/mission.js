// ① 레이더(미션 진행) + 포켓 모드
import { h, mmss, push } from './dom.js';
import { collectScreen } from './collect.js';
import { DEFAULTS } from '../core/defaults.js';
import { createTracker, addFix } from '../core/speed.js';
import { createMission, applyFix, tick, gaugePct, elapsedSec, segmentAvgKmh, starsFor, forceCharge, abort, buildTiers, snapshotMission, isResumable, restoreMission } from '../core/mission.js';
import { rollSlotReward } from '../core/spawn.js';
import { rollHalfSlot, halfItem } from '../core/coop.js';
import { grantSlots, completeMission } from '../core/reward.js';
import { CHARACTER_POOL } from '../core/characters.js';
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
  // runId: 이 미션의 번호. 칸 보상을 두 번 주지 않도록 기록과 짝을 맞춘다(이어해도 유지)
  mission = { ...mission, runId: mission.runId ?? ctx.now() };
  if (!resumed) clearCheckpoint();
  let tracker = createTracker();
  let lastResult = null;
  let gpsError = null;
  let pocketOn = false;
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
    radar: h('div', { class: 'radar' }, h('div', { class: 'rings' }), h('div', { class: 'sweep' }),
      h('div', { class: 'pct' }, h('span', { id: 'pct' }, '0'), h('small', {}, '%'))),
    time: h('b', {}, '00:00'), speed: h('b', {}, '-'), dist: h('b', {}, '0m'),
    stars: h('div', { class: 'status-line stars-line' }, ''),
    notice: h('div', { class: 'banner', style: { display: 'none' } }),
    status: h('div', { class: 'status-line' }, '준비 중…'),
  };
  const catchBtn = h('button', { class: 'primary catch', style: { display: 'none' }, onclick: openCatch }, '');
  const abortBtn = h('button', { class: 'danger', onclick: onAbort }, '그만하기');
  const testBar = ctx.parentUnlocked ? buildTestBar() : null;

  push(root, 
    h('div', { class: 'topbar' }, h('h2', {}, '🚀 미션 중'), useSim && h('span', { class: 'sim-badge' }, '🧪 시뮬레이션')),
    catchBtn,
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
    collectScreen(ctx, catching, { onDone: closeCatch });
  }
  function closeCatch() {
    if (catching) { catching.remove(); catching = null; }
    mission = { ...mission, slowSince: null };       // 멈춰서 잡은 시간은 "느림"으로 치지 않는다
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
  function testCharge(pct) { usedTestTool = true; advance(forceCharge(mission, pct, ctx.now())); }

  /* ---------- 진행 ---------- */
  function advance({ mission: m, events }) {
    mission = m;
    if (mission.slots.length > (mission.awarded || 0)) awardSlots();
    for (const e of events) {
      if (catching && (e.type === 'slow' || e.type === 'pulse')) continue;   // 잡는 동안에는 재촉하지 않는다
      if (e.type === 'timeout' || e.type === 'success') continue; // 종료는 finish에서
      ctx.feedback.handle(e);
    }
    if (events.some((e) => e.type === 'success')) finish('success');
    else if (events.some((e) => e.type === 'timeout')) finish('failed');
    else render();
  }

  // 새로 채운 칸의 보상을 바로 뽑아 저장한다. 임시 저장도 함께 남겨 이어하기에서 두 번 받지 않게 한다.
  function awardSlots() {
    const roll = (stars) => rollSlotReward(Math.random, stars, { pool: CHARACTER_POOL, pouchOn: settings.pouchOn, pouchChancePct: settings.pouchChancePct });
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

  function statusText() {
    if (gpsError) return gpsError.code === 1 ? '🚫 위치 권한을 허용해 주세요' : `📡 GPS 문제: ${gpsError.message}`;
    const sinceOk = (ctx.now() - mission.lastFixOkAt) / 1000;
    if (sinceOk > 5) return '📡 신호를 찾고 있어요';
    if (lastResult && lastResult.tooFast) return '🚫 탈것은 안 돼요!';
    if (mission.lastAvgKmh == null) return '⏳ 준비 중…';
    return mission.lastAvgKmh >= mission.minSpeedKmh ? '🟢 좋아요! 이 속도로!' : '🐢 조금 더 빠르게!';
  }

  function render() {
    const waiting = pendingItems(ctx.profile.pending).length;
    catchBtn.style.display = waiting && !done ? '' : 'none';
    catchBtn.textContent = `🐾 신호 포착! 지금 잡기${waiting > 1 ? ` (${waiting}번)` : ''}`;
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
    const sim = isSimRun();
    let route;
    if (status === 'success') {
      // 칸 보상은 걷는 동안 이미 줬다. 목표를 다 걸었을 때만 이번 주 협동 반쪽을 추첨한다.
      const others = ctx.profile.missions.filter((m) => m.runId !== mission.runId);
      const gotHalf = settings.coopOn && rollHalfSlot(Math.random, mission.slotsTotal, { missions: others, halves: ctx.profile.coopHalves, nowMs: now, sim }) >= 0;
      ctx.update((st) => updateActiveProfile(st, (p) => completeMission(p, mission, { nowMs: now, sim, half: gotHalf ? halfItem(now) : null })));
      ctx.feedback.handle({ type: 'success' });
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
  function navigate(r) { disposed = true; ctx.go(r.name, r.args); }

  function onAbort() {
    if (!abortArmed) {
      abortArmed = true; abortBtn.textContent = mission.slots.length ? '정말 그만할까요? 오늘은 상점이 안 열려요' : '정말 그만할까요? 한 번 더 누르면 끝나요';
      setTimeout(() => { abortArmed = false; abortBtn.textContent = '그만하기'; }, 3000);
      return;
    }
    mission = abort(mission, ctx.now()); clearCheckpoint();
    // 채운 칸이 있으면 그 보상은 갖고 오늘 횟수 1번을 쓴다. 한 칸도 못 채웠으면 기록도 횟수도 없다.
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
    cancelHold(); pocket.remove(); if (catching) { catching.remove(); catching = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  };
}
