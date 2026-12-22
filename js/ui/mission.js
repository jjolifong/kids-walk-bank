// ① 레이더(미션 진행) + 포켓 모드
import { h, mmss, push } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { createTracker, addFix } from '../core/speed.js';
import { createMission, applyFix, tick, gaugePct, remainingSec, forceCharge, abort } from '../core/mission.js';
import { rollCharacter } from '../core/spawn.js';
import { CHARACTER_POOL } from '../core/characters.js';
import { makeEntry, append } from '../core/ledger.js';
import { updateActiveProfile, missionsToday } from '../core/state.js';
import { createGps } from '../device/gps.js';

export function missionScreen(ctx, root) {
  const settings = ctx.state.settings;
  const useSim = settings.simMode && ctx.parentUnlocked;   // 시뮬레이션은 부모 모드를 연 상태에서만
  let usedTestTool = false;
  const preset = { ...DEFAULTS.presets[settings.preset] };
  let mission = createMission(preset, ctx.now());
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
    time: h('b', {}, '--:--'), speed: h('b', {}, '-'), dist: h('b', {}, '0m'),
    status: h('div', { class: 'status-line' }, '준비 중…'),
  };
  const abortBtn = h('button', { class: 'danger', onclick: onAbort }, '그만하기');
  const testBar = ctx.parentUnlocked ? buildTestBar() : null;

  push(root, 
    h('div', { class: 'topbar' }, h('h2', {}, '🚀 미션 중'), useSim && h('span', { class: 'sim-badge' }, '🧪 시뮬레이션')),
    el.radar,
    el.status,
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, el.time, h('span', { class: 'dim' }, '남은 시간')),
      h('div', { class: 'stat' }, el.speed, h('span', { class: 'dim' }, '내 속도 km/h'))),
    h('div', { class: 'stat' }, el.dist, h('span', { class: 'dim' }, `목표 ${preset.distanceM}m · 시속 ${preset.minSpeedKmh}km 이상이면 충전`)),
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
      if (e.type === 'fail' || (e.type === 'success')) continue; // 종료는 finish에서
      ctx.feedback.handle(e);
    }
    if (events.some((e) => e.type === 'success')) finish('success');
    else if (events.some((e) => e.type === 'fail')) finish('failed');
    else render();
  }

  const timer = setInterval(() => { if (!disposed) advance(tick(mission, ctx.now())); }, 1000);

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
    el.time.textContent = mmss(remainingSec(mission, ctx.now()));
    el.speed.textContent = mission.lastAvgKmh == null ? '-' : mission.lastAvgKmh.toFixed(1);
    el.dist.textContent = `${Math.round(mission.effectiveM)}m`;
    el.status.textContent = statusText();
    pocketPct.textContent = `${Math.floor(pct)}%`;
  }

  /* ---------- 끝내기 ---------- */
  function finish(status) {
    if (disposed || done) return;
    done = true;
    gps.stop(); ctx.wake.release(); clearInterval(timer);
    const now = ctx.now();
    const isSim = useSim || usedTestTool;
    const rec = { startedAt: mission.startedAt, endedAt: now, status, sim: isSim, distanceM: mission.distanceM };
    let route;
    if (status === 'success') {
      const ch = rollCharacter(Math.random, CHARACTER_POOL, DEFAULTS.rarityChances);
      const wage = ctx.state.settings.wage;
      ctx.update((st) => updateActiveProfile(st, (p) => ({
        ...p,
        missions: [...p.missions, rec],
        ledger: wage > 0 ? append(p.ledger, makeEntry({ type: 'wage', amount: wage, ts: now, note: '미션 성공', sim: isSim, account: 'wallet' })) : p.ledger,
        pending: { charId: ch.id, wage },     // 앱이 꺼져도 수집할 수 있게 저장
      })));
      ctx.feedback.handle({ type: 'success' });
      route = { name: 'collect' };
    } else {
      const ch = rollCharacter(Math.random, CHARACTER_POOL, DEFAULTS.rarityChances, 'common'); // 위로 보상: 흔함, 기본급 없음
      const comfortNew = !(ctx.profile.collection[ch.id] > 0);
      ctx.update((st) => updateActiveProfile(st, (p) => ({
        ...p, missions: [...p.missions, rec], collection: { ...p.collection, [ch.id]: (p.collection[ch.id] || 0) + 1 },
      })));
      ctx.feedback.handle({ type: 'fail' });
      const remainingToday = ctx.state.settings.dailyMissionLimit - missionsToday(ctx.profile, now);
      route = { name: 'fail', args: { comfortId: ch.id, comfortNew, remainingToday } };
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
    mission = abort(mission, ctx.now());
    disposed = true; ctx.go('home');   // 중도 포기는 기록·보상 없음, 오늘 횟수에도 넣지 않음
  }

  /* ---------- 시작 ---------- */
  ctx.wake.acquire();
  gps.start(useSim ? 'sim' : 'real');
  ctx.feedback.speak('미션 시작! 힘차게 걸어요');
  render();

  return () => {            // 화면을 떠날 때 정리
    disposed = true;
    clearInterval(timer); gps.stop(); ctx.wake.release();
    cancelHold(); pocket.remove();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  };
}
