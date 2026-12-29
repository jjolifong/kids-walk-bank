// ⑤ 부모 모드: PIN(SHA-256 해시) · 설정 · 테스트 도구
import { h, push, won, clock } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { hashPin, downloadText, saveBeforeRestore, loadBeforeRestore, clearCheckpoint } from '../device/storage.js';
import { makeBackup, backupFileName, readBackup, summarize } from '../core/backup.js';
import { balance } from '../core/ledger.js';
import { updateActiveProfile, clearSimData } from '../core/state.js';
import { approveWithdraw, rejectWithdraw, checkWithdraw, withdrawLimitLeft } from '../core/bank.js';
import { addKey } from '../core/claw.js';
import { recordStats, monthlyBudget } from '../core/budget.js';
import { minWeekly, earnedThisWeek } from '../core/earnings.js';
import { addCell, resetCells, unusedCoupons, useCoupon } from '../core/phoneTime.js';
import { batteryRow } from './battery.js';
import { lockedCompanions } from '../core/companions.js';
import { validateRule, slotCount } from '../core/mission.js';
import { autoBackupCard } from './autoBackup.js';
import { offlineCard } from './offline.js';

// 출금 승인이 있으므로 이 화면에 들어올 때마다 PIN을 묻는다(PIN 직후·화면 새로 그리기·시뮬레이션 모드는 예외)
export function parentScreen(ctx, root, args = {}) {
  if (ctx.parentUnlocked && (args.verified || ctx.state.settings.simMode)) return panel(ctx, root);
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
        if ((await hashPin(digits)) === ctx.state.parent.pinHash) { ctx.parentUnlocked = true; ctx.go('parent', { verified: true }); return; }
        ctx.toast('PIN이 달라요'); digits = '';
      } else if (stage === 'set1') { first = digits; digits = ''; stage = 'set2'; }
      else {
        if (digits !== first) { ctx.toast('두 번이 달라요. 처음부터 다시'); stage = 'set1'; digits = ''; }
        else {
          const pinHash = await hashPin(digits);
          ctx.update((st) => ({ ...st, parent: { ...st.parent, pinHash } }));
          ctx.parentUnlocked = true; ctx.toast('PIN을 만들었어요'); ctx.go('parent', { verified: true }); return;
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

// 출금 요청 승인/거절
function withdrawCard(ctx) {
  const p = ctx.profile; const req = p.withdrawRequest; const limit = ctx.state.settings.weeklyWithdrawLimit;
  if (!req) return h('div', { class: 'card dim' }, '💸 기다리는 출금 요청이 없어요');
  const check = checkWithdraw(p.ledger, req.amount, ctx.now(), limit);
  const act = (fn, msg) => () => {
    try { ctx.update((st) => updateActiveProfile(st, fn)); ctx.toast(msg); } catch (e) { ctx.toast('처리하지 못했어요. 잔고와 한도를 확인해 주세요'); }
    ctx.go('parent', { verified: true });
  };
  return h('div', { class: 'card list' },
    h('h3', {}, `💸 출금 요청${req.sim ? ' 🧪' : ''}`),
    h('div', { class: 'big-money' }, won(req.amount)),
    h('div', { class: 'dim center' }, `${p.name} · ${clock(req.ts)} · 은행 ${won(balance(p.ledger, 'bank'))} · 이번 주 남은 한도 ${won(withdrawLimitLeft(p.ledger, ctx.now(), limit))}`),
    !check.ok && h('div', { class: 'banner' }, check.reason === 'over-limit' ? '이번 주 한도를 넘어서 지금은 승인할 수 없어요' : '은행 잔고가 모자라서 승인할 수 없어요'),
    h('div', { class: 'dim center' }, '승인하면 은행에서 빠져요. 현금은 직접 건네주세요.'),
    h('div', { class: 'row' },
      h('button', { class: 'danger', onclick: act((x) => rejectWithdraw(x, ctx.now()), '거절했어요') }, '거절'),
      h('button', { disabled: !check.ok, onclick: act((x) => approveWithdraw(x, ctx.now(), limit), `승인했어요. ${won(req.amount)}을 건네주세요`) }, '✅ 승인')));
}

// 폰 시간 보상: 쿠폰 확인([사용함])과 시간 설정
function phoneCard(ctx, { num, toggle, field }) {
  const s = ctx.state.settings; const { phone } = ctx.profile; const L = DEFAULTS.limits.phoneMinutes; const mine = unusedCoupons(phone);
  const save = (fn, msg) => { ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, phone: fn(p.phone) }))); ctx.toast(msg); ctx.go('parent', { verified: true }); };
  // 실수로 비우지 않게 한 번 더 묻는다
  const reset = h('div', { class: 'list' });
  const askReset = () => reset.replaceChildren(
    h('div', { class: 'banner' }, `지금 ${phone.cells.length}칸을 비우고 0칸부터 다시 시작할까요? 되돌릴 수 없어요. 모아 둔 쿠폰은 그대로예요.`),
    h('div', { class: 'row' }, h('button', { onclick: showReset }, '취소'),
      h('button', { class: 'danger', onclick: () => save((x) => resetCells(x, ctx.now(), s.phoneMinutes), '배터리를 비웠어요') }, '비우기')));
  const showReset = () => reset.replaceChildren(h('button', { onclick: askReset }, '🔄 배터리 비우기 (보상을 이미 줬을 때)'));
  if (phone.cells.length) showReset();
  return h('div', { class: 'card list' },
    h('h3', {}, '📱 폰 시간 보상'),
    batteryRow(phone.cells.length), phone.cells.length > 0 && reset,
    mine.length === 0 && h('div', { class: 'dim' }, '아직 쓰지 않은 쿠폰이 없어요'),
    mine.map((c) => h('div', { class: 'entry' }, h('b', {}, `폰 ${c.minutes}분${c.sim ? ' 🧪' : ''}`), h('small', {}, clock(c.ts)),
      h('button', { onclick: () => save((x) => useCoupon(x, c.id, ctx.now()), '사용했다고 표시했어요') }, '사용함'))),
    h('div', { class: 'dim', style: { fontSize: '15px' } }, `목표 거리를 다 걸은 날마다 한 칸(하루 한 칸), ${DEFAULTS.phone.cells}칸이 차면 쿠폰 1장이에요. 주가 바뀌어도 이어져서 주말에 걸은 것도 다음 쿠폰에 들어가요. 폰 사용 시간은 앱이 늘리지 못하니 직접 늘려 주고 [사용함]을 눌러 주세요.`),
    toggle('폰 시간 보상 켜기', 'phoneOn'),
    field(`쿠폰 1장의 시간 (분, ${L.min}~${L.max}) — 이미 받은 쿠폰은 그대로`, num('phoneMinutes', L)),
    s.simMode && h('button', { onclick: () => save((x) => addCell(x, { runId: ctx.now(), ts: ctx.now(), sim: true }, s.phoneMinutes), '🧪 한 칸 채웠어요') }, '🧪 시험용으로 한 칸 채우기'));
}

// 지금 설정과 이 폰의 기록으로 계산한 한 달 예상 용돈
function budgetRows(ctx) {
  const s = ctx.state.settings; const p = ctx.profile;
  const stats = recordStats(p.missions, ctx.now(), s.dailyMissionLimit);
  const b = monthlyBudget({ settings: s, slots: slotCount(s.distanceM, s.slotM), stats, bankBalance: balance(p.ledger, 'bank'), children: s.budgetChildren, buddiesLeft: lockedCompanions(p).length > 0 });
  const about = (n) => `약 ${won(Math.round(n / 10) * 10)}`;
  const row = (label, value) => h('div', { class: 'entry' }, h('span', {}, label), h('b', {}, value));
  return [
    h('div', { class: 'big-money' }, about(b.total)),
    h('div', { class: 'dim center' }, `아이 ${s.budgetChildren}명 · 한 달(30일) 예상`),
    row('아이 1명', about(b.perChild)),
    row('· 미션 수입', about(b.earn)),
    row('· 이자 (지금 은행 잔고 기준)', about(b.interest)),
    row('7일 다 걸으면 (아이 1명)', `최저 ${won(minWeekly(s, slotCount(s.distanceM, s.slotM)))}`),
    row('이번 주 번 돈', `${won(earnedThisWeek(p.ledger, ctx.now()))} / ${won(s.weeklyEarnLimit)}`),
    row('미션 1번 평균', about(b.perMission)),
    s.phoneOn && row('📱 폰 시간 (아이 1명)', `월 약 ${b.phoneCoupons.toFixed(1)}장 · ${Math.round(b.phoneCoupons * s.phoneMinutes)}분`),
    b.clawPhoneMinutes > 0 && row('· 랜덤박스에서 더', `월 최대 약 ${Math.round(b.clawPhoneMinutes)}분`),
    h('div', { class: 'dim', style: { fontSize: '15px', whiteSpace: 'pre-line' } },
      `${stats.fromRecord ? `성공률 ${Math.round(stats.successRate * 100)}% (최근 ${stats.days}일 기록)` : `성공률 ${Math.round(stats.successRate * 100)}%로 가정 (기록이 ${DEFAULTS.budget.minDays}일 쌓이면 실제 값 사용)`}\n`
      + `미션 1번: ⭐ 없음 ${about(b.byStars[0])} · ⭐ ${about(b.byStars[1])} · ⭐⭐ ${about(b.byStars[2])}\n`
      + `이자는 많아도 한 명당 월 ${about(b.interestMax)}, 출금은 모두 합쳐 월 ${about(b.withdrawMax)}까지예요.\n`
      + '친구를 그날 모두 판다고 보고 계산했어요. 최저는 가장 싼 친구만 나온 경우예요. 다른 폰의 기록은 알 수 없어서 이 폰의 값을 아이 수만큼 곱해요.'),
  ];
}

// 백업 파일 내보내기 · 가져오기. 가져올 때는 내용을 비교해 보여 주고 한 번 더 확인한다.
function backupCard(ctx) {
  const box = h('div', { class: 'card list' });
  const WHY = { 'not-backup': '이 앱의 백업 파일이 아니에요', newer: '더 새로운 앱에서 만든 백업이에요. 앱을 먼저 업데이트해 주세요', broken: '백업 파일이 망가져 있어서 복원하지 않았어요' };
  const line = (label, s) => h('div', { class: 'entry' }, h('span', {}, label),
    h('small', { style: { textAlign: 'right' } }, `👛 ${won(s.wallet)} · 🏦 ${won(s.bank)}`, h('br'), `친구 ${s.friends}마리 · 성공 ${s.missions}번`));

  function apply(next, msg) {
    if (!saveBeforeRestore(ctx.state)) { ctx.toast('저장 공간이 모자라 복원하지 않았어요'); return; }
    ctx.update(() => next); clearCheckpoint(); ctx.autoBackup.accept();
    ctx.toast(msg); ctx.go('parent', { verified: true });
  }
  function confirmView(title, next, msg) {
    box.replaceChildren(h('h3', {}, title), line('지금', summarize(ctx.state)), line('바뀐 뒤', summarize(next)),
      h('div', { class: 'banner' }, '⚠️ 지금 기록이 통째로 바뀌어요'),
      h('div', { class: 'row' }, h('button', { onclick: main }, '취소'), h('button', { class: 'danger', onclick: () => apply(next, msg) }, '이대로 바꾸기')));
  }
  const picker = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, onchange: async () => {
    const file = picker.files[0]; picker.value = '';
    if (!file) return;
    try {
      const { state, exportedAt } = readBackup(await file.text(), ctx.state, ctx.now());
      confirmView(`📂 ${Number.isFinite(exportedAt) ? clock(exportedAt) : ''} 백업으로 복원할까요?`, state, '복원했어요');
    } catch (e) { ctx.toast(WHY[e.message] || '파일을 읽지 못했어요'); }
  } });
  function main() {
    const undo = loadBeforeRestore(ctx.now());
    box.replaceChildren(h('h3', {}, '💾 백업 · 복원'),
      h('div', { class: 'dim' }, '잔고·도감·설정을 파일 하나로 저장해요. PIN은 들어가지 않아요.'),
      h('button', { onclick: () => { const now = ctx.now(); downloadText(backupFileName(now), makeBackup(ctx.state, now)); ctx.toast('백업 파일을 내려받았어요'); } }, '⬇️ 백업 파일 저장'),
      h('button', { onclick: () => picker.click() }, '📂 백업 파일에서 복원'), picker,
      ...(undo ? [h('button', { class: 'small', onclick: () => confirmView('↩️ 복원하기 전으로 되돌릴까요?', { ...undo, parent: ctx.state.parent }, '되돌렸어요') }, '↩️ 마지막 복원 전으로 되돌리기')] : []));
  }
  main();
  const auto = autoBackupCard(ctx, { confirmRestore: (f) => { confirmView(`📂 ${clock(f.exportedAt)} 백업으로 복원할까요?`, f.state, '복원했어요'); box.scrollIntoView({ block: 'center' }); } });
  return [auto, box];
}

function panel(ctx, root) {
  const cur = () => ctx.state.settings;            // 입력할 때마다 바뀌므로 항상 최신 값을 읽는다
  const s = cur();
  const budgetBox = h('div', { class: 'list' });
  const refresh = () => { budgetBox.replaceChildren(...budgetRows(ctx).filter(Boolean)); ruleInfo.textContent = ruleText(); for (const [k, inp] of Object.entries(inputs)) if (document.activeElement !== inp) inp.value = cur()[k]; };
  const setSetting = (patch) => { ctx.update((st) => ({ ...st, settings: { ...st.settings, ...patch } })); refresh(); };
  const field = (label, input) => h('label', { class: 'field' }, h('span', { class: 'dim' }, label), input);
  const toggle = (label, key) => h('label', { class: 'entry' }, h('span', {}, label),
    h('input', { type: 'checkbox', checked: s[key], style: { width: '28px', minHeight: '28px' }, onchange: (e) => setSetting({ [key]: e.target.checked }) }));

  // 숫자 입력: 범위 → 규칙(칸 수 상한, 최소 ≤ ⭐ < ⭐⭐) 검사 후 저장, 어긋나면 되돌리고 이유를 알려 준다
  const inputs = {};
  const num = (key, { min, max, step = 1 }, decimals = 0) => {
    const inp = h('input', { type: 'number', min, max, step, value: s[key], onchange: (e) => {
      const raw = Number(e.target.value);
      const v = decimals ? Math.round(raw * 10) / 10 : Math.round(raw);
      if (!Number.isFinite(v) || v < min || v > max) { e.target.value = cur()[key]; ctx.toast(`${min}~${max} 사이로 넣어 주세요`); return; }
      const check = validateRule({ ...cur(), [key]: v });
      if (!check.ok) { e.target.value = cur()[key]; ctx.toast(check.message); return; }
      setSetting({ [key]: v });
    } });
    inputs[key] = inp; return inp;
  };
  const ruleText = () => {
    const c = cur(); const n = slotCount(c.distanceM, c.slotM);
    const mins = (km) => Math.round((c.distanceM / 1000 / km) * 60);
    return `→ ${n}칸 (친구 ${n}번)${n !== 4 ? ' · 기본은 4칸이에요. 칸이 달라지면 하루 수입도 달라져요' : ''}\n최소 속도로 걸으면 약 ${mins(c.minSpeedKmh)}분, ⭐ 속도로는 약 ${mins(c.star1Kmh)}분이에요`;
  };
  const ruleInfo = h('div', { class: 'dim', style: { whiteSpace: 'pre-line' } }, '');
  const L = DEFAULTS.limits;

  const offline = offlineCard(ctx);
  push(root, 
    h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '🔓 부모 모드')),
    withdrawCard(ctx),
    h('div', { class: 'card list' },
      h('h3', {}, '설정'),
      field(`목표 거리 (m, ${L.distanceM.min}~${L.distanceM.max})`, num('distanceM', L.distanceM)),
      field(`보상 구간 (m, ${L.slotM.min}~${L.slotM.max}) — 이 거리마다 친구 1번`, num('slotM', L.slotM)),
      ruleInfo,
      field(`최소 속도 (km/h, ${L.minSpeedKmh.min}~${L.minSpeedKmh.max}) — 이 속도 이상으로 걸어야 충전`, num('minSpeedKmh', L.minSpeedKmh, 1)),
      field('⭐ 속도 (km/h) — 한 칸을 평균 이 속도 이상으로 걸으면 ⭐ (천천히 걸은 시간도 넣고, 멈춘 시간은 빼요)', num('star1Kmh', L.starKmh, 1)),
      field('⭐⭐ 속도 (km/h) — 평균 이 속도 이상이면 ⭐⭐', num('star2Kmh', L.starKmh, 1)),
      field('완주 보너스 (원) — 목표 거리를 다 걸으면', num('finishBonus', L.finishBonus)),
      field('빠르기 보너스 (원) — 전체 평균 속도의 ⭐ 하나마다 더', num('starBonus', L.starBonus)),
      field('한 주에 벌 수 있는 돈 (원) — 이자는 따로, 일요일에 새로 시작', num('weeklyEarnLimit', L.weeklyEarnLimit)),
      toggle('보물 상자 (칸마다 가끔 돈·황금열쇠·희귀한 친구·짝꿍이 든 상자가 나와요)', 'pouchOn'),
      field('보물 상자 확률 (칸당 %, 0~30)', num('pouchChancePct', { min: 0, max: 30 })),
      toggle('황금열쇠와 랜덤박스 (열쇠는 걸어서만 얻고, 돈으로 살 수 없어요)', 'clawOn'),
      field('하루 미션 횟수 상한 (목표 거리를 다 걸으면 1번, 쉬었다 이어 걸어도 같은 1번)', num('dailyMissionLimit', { min: 1, max: 10 })),
      field('한 주 출금 한도 (원) — 일요일에 새로 시작', num('weeklyWithdrawLimit', L.weeklyWithdrawLimit)),
      field(`주간 이자 (%, ${L.interestRatePct.min}~${L.interestRatePct.max}) — 한 주 최저 은행 잔고 기준`, num('interestRatePct', L.interestRatePct, 1)),
      field('이자 1회 상한 (원)', num('interestCap', L.interestCap)),
      toggle('효과음', 'soundOn'), toggle('음성 안내', 'voiceOn'), toggle('진동', 'vibrateOn')),
    h('div', { class: 'card list' },
      h('h3', {}, '🧮 한 달 예상 용돈'),
      budgetBox,
      field('아이 수 (명)', num('budgetChildren', { min: 1, max: 6 }))),
    h('div', { class: 'card list' },
      h('h3', {}, '🔍 카메라 돋보기'),
      h('div', { class: 'dim' }, '켜면 친구·보물 상자를 카메라로 주변을 비추며 찾아요. 화면은 찍거나 저장하지 않아요. 먼저 연습으로 카메라 허용을 눌러 주세요.'),
      toggle('카메라 돋보기로 찾기', 'finderOn'),
      h('button', { onclick: () => ctx.go('finderTry') }, '돋보기 연습하기')),
    phoneCard(ctx, { num, toggle, field }),
    offline.el,
    backupCard(ctx),
    h('div', { class: 'card list' },
      h('h3', {}, '🧪 테스트 도구'),
      h('div', { class: 'dim' }, '시뮬레이션을 켜고 홈으로 가서 미션을 시작하면, 미션 화면에 가짜 GPS 속도 버튼과 강제 충전 버튼이 나와요. 시뮬레이션·강제 충전으로 받은 돈은 🧪 표시가 붙고, 아래 버튼으로 지울 수 있어요.'),
      toggle('시뮬레이션 모드 (가짜 GPS)', 'simMode'),
      h('div', { class: 'row' },
        h('button', { onclick: () => { setSetting({ distanceM: 400, slotM: 100 }); ctx.toast('🧪 테스트용: 400m · 100m 구간(4칸)'); } }, '🧪 테스트용으로 바꾸기 (400m / 100m 구간)'),
        h('button', { onclick: () => { setSetting({ distanceM: DEFAULTS.mission.distanceM, slotM: DEFAULTS.mission.slotM }); ctx.toast('기본값으로 되돌렸어요 (2000m / 500m 구간)'); } }, '기본값으로 되돌리기 (2000m / 500m)')),
      h('button', { onclick: () => {
        const id = `t${ctx.now()}`; ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, claw: addKey(p.claw, { id, ts: ctx.now(), sim: true }) })));
        ctx.toast(`🧪 시험 열쇠를 넣었어요 (모두 ${ctx.profile.claw.keys.length}개)`);
      } }, '🧪 랜덤박스 시험 열쇠 넣기'),
      h('button', { onclick: () => {
        ctx.update((st) => updateActiveProfile(st, (p) => clearSimData(p, ctx.now())));
        ctx.toast('🧪 거래·기록을 지웠어요');
      } }, '🧪 시뮬레이션 거래·기록 지우기'),
      h('button', { onclick: () => {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, missions: p.missions.filter((m) => m.endedAt < today.getTime()) }))); clearCheckpoint();
        ctx.toast('오늘 미션 횟수를 0으로 되돌렸어요');
      } }, '오늘 미션 횟수 초기화')),
    h('button', { onclick: () => { ctx.parentUnlocked = false; ctx.toast('잠갔어요'); ctx.go('home'); } }, '🔒 잠그고 나가기'),
  );
  refresh();
  return offline.stop;
}
