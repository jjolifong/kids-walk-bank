// ⑤ 부모 모드: PIN(SHA-256 해시) · 설정 · 테스트 도구
import { h, push, won, clock } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { hashPin, downloadText, saveBeforeRestore, loadBeforeRestore, clearCheckpoint } from '../device/storage.js';
import { makeBackup, backupFileName, readBackup, summarize } from '../core/backup.js';
import { balance } from '../core/ledger.js';
import { updateActiveProfile, clearSimData } from '../core/state.js';
import { approveWithdraw, rejectWithdraw, checkWithdraw, withdrawLimitLeft } from '../core/bank.js';
import { recordStats, monthlyBudget } from '../core/budget.js';
import { addHalf, useHalf, unusedHalves } from '../core/coop.js';
import { weekStart } from '../core/state.js';
import { halfIcon, SIDE_LABEL, weekLabel } from './half.js';
import { validateRule, slotCount } from '../core/mission.js';
import { autoBackupCard } from './autoBackup.js';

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

// 협동 보상 반쪽: 쿠폰 확인과 이름·쪽 설정
function coopCard(ctx, { setSetting, toggle, field }) {
  const s = ctx.state.settings; const mine = unusedHalves(ctx.profile.coopHalves);
  const saveHalves = (fn, msg) => { ctx.update((st) => updateActiveProfile(st, (p) => ({ ...p, coopHalves: fn(p.coopHalves) }))); ctx.toast(msg); ctx.go('parent', { verified: true }); };
  const name = h('input', { type: 'text', maxLength: DEFAULTS.coop.nameMax, value: s.coopName, onchange: () => {
    const v = name.value.trim();
    if (!v) { name.value = ctx.state.settings.coopName; ctx.toast('보상 이름을 적어 주세요'); return; }
    setSetting({ coopName: v });
  } });
  const side = h('select', { onchange: () => setSetting({ coopSide: side.value }) }, Object.entries(SIDE_LABEL).map(([v, label]) => h('option', { value: v }, `${label} 반쪽`)));
  side.value = s.coopSide;
  return h('div', { class: 'card list' },
    h('h3', {}, '🍗 형제 협동 보상'),
    mine.length === 0 && h('div', { class: 'dim' }, '이 폰에는 아직 쓰지 않은 반쪽이 없어요'),
    mine.map((x) => h('div', { class: 'entry coop-row' }, halfIcon(s.coopSide), h('b', {}, `${weekLabel(x.weekStart)}${x.sim ? ' 🧪' : ''}`),
      h('button', { onclick: () => saveHalves((all) => useHalf(all, x.id, ctx.now()), '사용했다고 표시했어요') }, '사용함'))),
    h('div', { class: 'dim', style: { fontSize: '15px' } }, `두 폰에 왼쪽·오른쪽 반쪽이 다 있으면 보상을 주고, 두 폰에서 각각 [사용함]을 눌러 주세요. 폰마다 매주 1개, 칸당 ${DEFAULTS.coop.chancePct}%이고 그 주 ${DEFAULTS.coop.guaranteeAt}번째 성공에는 꼭 나와요.`),
    toggle('협동 보상 켜기', 'coopOn'),
    field(`보상 이름 (${DEFAULTS.coop.nameMax}글자까지)`, name),
    field('이 폰의 반쪽 — 두 폰을 서로 다르게', side),
    s.simMode && h('button', { onclick: () => saveHalves((all) => addHalf(all, weekStart(ctx.now()), ctx.now(), true), '🧪 반쪽을 하나 넣었어요') }, '🧪 시험용 반쪽 넣기'));
}

// 지금 설정과 이 폰의 기록으로 계산한 한 달 예상 용돈
function budgetRows(ctx) {
  const s = ctx.state.settings; const p = ctx.profile;
  const stats = recordStats(p.missions, ctx.now(), s.dailyMissionLimit);
  const b = monthlyBudget({ settings: s, slots: slotCount(s.distanceM, s.slotM), stats, bankBalance: balance(p.ledger, 'bank'), children: s.budgetChildren });
  const about = (n) => `약 ${won(Math.round(n / 10) * 10)}`;
  const row = (label, value) => h('div', { class: 'entry' }, h('span', {}, label), h('b', {}, value));
  return [
    h('div', { class: 'big-money' }, about(b.total)),
    h('div', { class: 'dim center' }, `아이 ${s.budgetChildren}명 · 한 달(30일) 예상`),
    row('아이 1명', about(b.perChild)),
    row('· 미션 수입', about(b.earn)),
    row('· 이자 (지금 은행 잔고 기준)', about(b.interest)),
    row('미션 1번 평균', about(b.perMission)),
    s.coopOn && s.budgetChildren >= 2 && row(`🍗 ${s.coopName} (값은 따로)`, `월 약 ${b.coopPerMonth.toFixed(1)}번`),
    h('div', { class: 'dim', style: { fontSize: '15px', whiteSpace: 'pre-line' } },
      `${stats.fromRecord ? `성공률 ${Math.round(stats.successRate * 100)}% (최근 ${stats.days}일 기록)` : `성공률 ${Math.round(stats.successRate * 100)}%로 가정 (기록이 ${DEFAULTS.budget.minDays}일 쌓이면 실제 값 사용)`}\n`
      + `미션 1번: ⭐ 없음 ${about(b.byStars[0])} · ⭐ ${about(b.byStars[1])} · ⭐⭐ ${about(b.byStars[2])}\n`
      + `이자는 많아도 한 명당 월 ${about(b.interestMax)}, 출금은 모두 합쳐 월 ${about(b.withdrawMax)}까지예요.\n`
      + '친구를 그날 모두 판다고 보고 계산했어요. 다른 폰의 기록은 알 수 없어서 이 폰의 값을 아이 수만큼 곱해요.'),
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

  push(root, 
    h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '🔓 부모 모드')),
    withdrawCard(ctx),
    h('div', { class: 'card list' },
      h('h3', {}, '설정'),
      field(`목표 거리 (m, ${L.distanceM.min}~${L.distanceM.max})`, num('distanceM', L.distanceM)),
      field(`보상 구간 (m, ${L.slotM.min}~${L.slotM.max}) — 이 거리마다 친구 1번`, num('slotM', L.slotM)),
      ruleInfo,
      field(`최소 속도 (km/h, ${L.minSpeedKmh.min}~${L.minSpeedKmh.max}) — 이 속도 이상으로 걸어야 충전`, num('minSpeedKmh', L.minSpeedKmh, 1)),
      field('⭐ 속도 (km/h) — 한 칸을 평균 이 속도 이상으로 걸으면 ⭐', num('star1Kmh', L.starKmh, 1)),
      field('⭐⭐ 속도 (km/h) — 평균 이 속도 이상이면 ⭐⭐', num('star2Kmh', L.starKmh, 1)),
      toggle('💰 돈 주머니 (칸마다 가끔 친구 대신 돈이 나와요)', 'pouchOn'),
      field('돈 주머니 확률 (칸당 %, 0~30)', num('pouchChancePct', { min: 0, max: 30 })),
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
      h('div', { class: 'dim' }, '켜면 친구·돈 주머니·반쪽을 카메라로 주변을 비추며 찾아요. 화면은 찍거나 저장하지 않아요. 먼저 연습으로 카메라 허용을 눌러 주세요.'),
      toggle('카메라 돋보기로 찾기', 'finderOn'),
      h('button', { onclick: () => ctx.go('finderTry') }, '돋보기 연습하기')),
    coopCard(ctx, { setSetting, toggle, field }),
    backupCard(ctx),
    h('div', { class: 'card list' },
      h('h3', {}, '🧪 테스트 도구'),
      h('div', { class: 'dim' }, '시뮬레이션을 켜고 홈으로 가서 미션을 시작하면, 미션 화면에 가짜 GPS 속도 버튼과 강제 충전 버튼이 나와요. 시뮬레이션·강제 충전으로 받은 돈은 🧪 표시가 붙고, 아래 버튼으로 지울 수 있어요.'),
      toggle('시뮬레이션 모드 (가짜 GPS)', 'simMode'),
      h('div', { class: 'row' },
        h('button', { onclick: () => { setSetting({ distanceM: 400, slotM: 100 }); ctx.toast('🧪 테스트용: 400m · 100m 구간(4칸)'); } }, '🧪 테스트용으로 바꾸기 (400m / 100m 구간)'),
        h('button', { onclick: () => { setSetting({ distanceM: DEFAULTS.mission.distanceM, slotM: DEFAULTS.mission.slotM }); ctx.toast('기본값으로 되돌렸어요 (2000m / 500m 구간)'); } }, '기본값으로 되돌리기 (2000m / 500m)')),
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
}
