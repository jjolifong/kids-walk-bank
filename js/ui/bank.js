// ④ 은행: 맡기기(입금 전표) · 찾기(출금 요청) · 거래내역 / 친구들(간이 도감)
import { h, won, clock, show, push } from './dom.js';
import { balance, deposit, TYPE_LABEL } from '../core/ledger.js';
import { withdrawLimitLeft, checkWithdraw, requestWithdraw, cancelWithdraw, previewInterest, makeGoal, goalProgress } from '../core/bank.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { updateActiveProfile, dateKey } from '../core/state.js';
import { DEFAULTS } from '../core/defaults.js';
import { moneyBar } from './moneybar.js';

const MAX_DIGITS = 7;

export function bankScreen(ctx, root) {
  let mode = 'in';          // 'in' 맡기기 | 'out' 찾기
  let digits = '';
  let stamping = false;
  let stampTimer = 0;
  let goalDraft = null;     // 목표를 적는 중이면 { name, amount } (글자 그대로)
  let goalDropArmed = false;

  const isSim = () => ctx.state.settings.simMode && ctx.parentUnlocked;
  const updateProfile = (fn) => ctx.update((st) => updateActiveProfile(st, fn));

  // 지금 모드에서 넣을 수 있는 최대 금액과, 막히는 이유
  function limits(amount) {
    const p = ctx.profile;
    if (mode === 'in') {
      const wallet = balance(p.ledger, 'wallet');
      let problem = '';
      if (wallet === 0) problem = '지갑이 비었어요. 미션을 하거나 상점에서 팔면 돈이 생겨요.';
      else if (amount > wallet) problem = `지갑에 있는 ${won(wallet)}보다 많아요.`;
      return { max: wallet, problem };
    }
    const bank = balance(p.ledger, 'bank');
    const left = withdrawLimitLeft(p.ledger, ctx.now(), ctx.state.settings.weeklyWithdrawLimit);
    let problem = '';
    if (bank <= 0) problem = '은행이 비었어요. 먼저 돈을 맡겨요.';
    else if (left === 0) problem = '이번 주에 찾을 수 있는 돈을 다 썼어요. 일요일에 다시 찾을 수 있어요.';
    else if (amount > 0) {
      const { reason } = checkWithdraw(p.ledger, amount, ctx.now(), ctx.state.settings.weeklyWithdrawLimit);
      if (reason === 'over-balance') problem = `은행에 있는 ${won(bank)}보다 많아요.`;
      if (reason === 'over-limit') problem = `이번 주에는 ${won(left)}까지 찾을 수 있어요.`;
    }
    return { max: Math.max(0, Math.min(bank, left)), problem };
  }

  function slip() {
    const p = ctx.profile;
    const out = mode === 'out';
    const amount = Number(digits || 0);
    const { max, problem } = limits(amount);
    const key = (label, fn) => h('button', { disabled: stamping || max === 0, onclick: fn }, label);
    return [
      h('div', { class: 'card slip' },
        h('h3', {}, out ? '💸 출금 요청서' : '📝 입금 전표'),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, '날짜'), h('b', {}, dateKey(ctx.now()))),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, '이름'), h('b', {}, `${p.avatar} ${p.name}`)),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, out ? '찾을 돈' : '입금액'),
          h('div', { class: 'slip-amount' }, won(amount))),
        h('div', { class: `slip-problem${problem ? ' on' : ''}` }, problem),
        stamping && h('div', { class: 'stamp' }, '맡겼어요!')),
      h('div', { class: 'pin-pad' },
        ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => key(d, () => { if (digits.length < MAX_DIGITS) { digits = (digits + d).replace(/^0+/, ''); render(); } })),
        key('전부', () => { digits = String(max); render(); }),
        key('0', () => { if (digits && digits.length < MAX_DIGITS) { digits += '0'; render(); } }),
        key('⌫', () => { digits = digits.slice(0, -1); render(); })),
      h('button', { class: 'primary', disabled: amount < 1 || !!problem || stamping, onclick: () => (out ? askWithdraw(amount) : submit(amount)) },
        out ? '🙋 부모님께 요청하기' : '🔴 도장 쾅! 맡기기'),
    ];
  }

  // 요청 중이면 입력 대신 기다리는 화면을 보여 준다
  function waiting(req) {
    return h('div', { class: 'card center list' },
      h('h3', {}, '⏳ 출금 요청 중'),
      h('div', { class: 'big-money' }, won(req.amount)),
      h('div', { class: 'dim' }, '부모님이 승인하면 은행에서 빠지고 진짜 돈을 받아요.'),
      h('button', { onclick: () => { updateProfile(cancelWithdraw); ctx.toast('요청을 취소했어요'); render(); } }, '요청 취소하기'));
  }

  function resultCard(r) {
    const ok = r.status === 'approved';
    return h('div', { class: 'card center list' },
      h('h3', {}, ok ? '✅ 출금이 승인됐어요!' : '🙅 이번 출금은 거절됐어요'),
      h('div', { class: 'dim' }, ok ? `부모님께 ${won(r.amount)}을 받으세요.` : `${won(r.amount)}은 은행에 그대로 있어요. 부모님과 이야기해 봐요.`),
      h('button', { onclick: () => { updateProfile((p) => ({ ...p, withdrawResult: null })); render(); } }, '확인했어요'));
  }

  function goalCard(p) {
    if (goalDraft) {
      const save = () => {
        const r = makeGoal(goalDraft.name, Number(goalDraft.amount || NaN), ctx.now());
        const L = DEFAULTS.limits.goalAmount;
        if (!r.ok) { ctx.toast(r.reason === 'no-name' ? '무엇을 살지 적어 주세요' : `금액은 ${won(L.min)}부터 ${won(L.max)}까지 적어 주세요`); return; }
        updateProfile((x) => ({ ...x, goal: r.goal })); goalDraft = null; ctx.feedback.play('pop'); render();
      };
      return h('div', { class: 'card list' },
        h('h3', {}, '🎯 목표 정하기'),
        h('label', { class: 'field' }, h('span', { class: 'dim' }, '무엇을 사고 싶어요?'),
          h('input', { type: 'text', maxLength: DEFAULTS.bank.goalNameMax, value: goalDraft.name, placeholder: '예: 카드 한 상자', oninput: (e) => { goalDraft.name = e.target.value; } })),
        h('label', { class: 'field' }, h('span', { class: 'dim' }, '얼마예요? (원)'),
          h('input', { type: 'number', inputMode: 'numeric', value: goalDraft.amount, placeholder: '5000', oninput: (e) => { goalDraft.amount = e.target.value; } })),
        h('div', { class: 'row' },
          h('button', { onclick: () => { goalDraft = null; render(); } }, '그만두기'),
          h('button', { onclick: save }, '🎯 정했어요')));
    }
    if (!p.goal) return h('button', { onclick: () => { goalDraft = { name: '', amount: '' }; render(); } }, '🎯 저축 목표 정하기');
    const g = goalProgress(p.goal, balance(p.ledger, 'bank'), ctx.state.settings.weeklyWithdrawLimit);
    return h('div', { class: 'card list' },
      h('h3', {}, `🎯 ${p.goal.name}`),
      h('div', { class: 'goal-bar', role: 'progressbar', 'aria-valuenow': g.pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: `${g.pct}%` } }), h('b', {}, `${g.pct}%`)),
      h('div', { class: 'center' }, g.done ? h('b', {}, `🎉 ${won(p.goal.amount)}을 다 모았어요!`) : `${won(p.goal.amount)}까지 ${won(g.left)} 남았어요`),
      g.weeks > 1 && h('div', { class: 'dim center', style: { fontSize: '15px' } }, `한 주에 ${won(ctx.state.settings.weeklyWithdrawLimit)}까지라서 ${g.weeks}주에 나눠 찾아요`),
      h('div', { class: 'row' },
        h('button', { class: 'small', onclick: () => { goalDraft = { name: p.goal.name, amount: String(p.goal.amount) }; goalDropArmed = false; render(); } }, '바꾸기'),
        h('button', { class: 'small', onclick: () => {
          if (!goalDropArmed) { goalDropArmed = true; render(); return; }
          goalDropArmed = false; updateProfile((x) => ({ ...x, goal: null })); render();
        } }, goalDropArmed ? '정말 지울까요?' : '지우기')));
  }

  function interestCard(p) {
    const s = ctx.state.settings;
    if (!(s.interestRatePct > 0 && s.interestCap > 0)) return null;
    const { min, amount } = previewInterest(p.ledger, ctx.now(), s);
    const more = balance(p.ledger, 'bank') > min;
    return h('div', { class: 'card center' },
      h('b', {}, amount > 0 ? `🌱 그대로 두면 일요일에 이자 ${won(amount)}이 붙어요` : '🌱 은행에 돈을 오래 두면 일요일마다 이자가 붙어요'),
      h('div', { class: 'dim', style: { fontSize: '15px' } }, more ? '이번 주에 새로 맡긴 돈은 다음 주부터 이자를 받아요' : '한 주 동안 가장 적었던 돈으로 계산해요'));
  }

  function render() {
    const p = ctx.profile;
    const rows = p.ledger.filter((e) => !(e.type === 'deposit' && e.account === 'wallet')).reverse().sort((a, b) => b.ts - a.ts);
    const tab = (id, label) => h('button', { class: `tab${mode === id ? ' active' : ''}`, 'aria-pressed': String(mode === id), disabled: stamping, onclick: () => { mode = id; digits = ''; render(); } }, label);

    show(root,
      h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '🏦 은행')),
      moneyBar(ctx),
      goalCard(p),
      interestCard(p),
      p.withdrawResult && resultCard(p.withdrawResult),
      h('div', { class: 'row' }, tab('in', '📝 맡기기'), tab('out', '💸 찾기')),
      mode === 'out' && p.withdrawRequest ? waiting(p.withdrawRequest) : slip(),
      h('h3', {}, '거래내역'),
      rows.length === 0
        ? h('div', { class: 'card dim center' }, '아직 거래가 없어요. 미션에 성공하면 보상이 들어와요!')
        : h('div', { class: 'list' }, rows.map((e) => h('div', { class: 'entry' },
            h('div', {}, h('div', {}, `${e.account === 'wallet' ? '👛' : '🏦'} ${TYPE_LABEL[e.type]}${e.sim ? ' 🧪' : ''}`), h('small', { class: 'dim' }, `${clock(e.ts)}${e.note ? ` · ${e.note}` : ''}`)),
            h('div', { class: `amt ${e.amount >= 0 ? 'in' : 'out'}` }, `${e.amount >= 0 ? '+' : ''}${won(e.amount)}`)))),
    );
  }

  function submit(amount) {
    try {
      updateProfile((p) => ({ ...p, ledger: deposit(p.ledger, amount, ctx.now(), { sim: isSim() }) }));
    } catch (e) { ctx.toast('입금할 수 없어요: ' + e.message); return; }
    ctx.feedback.play('fanfare'); ctx.feedback.vibrate([60, 40, 160]);
    stamping = true; digits = ''; render();
    stampTimer = setTimeout(() => { stamping = false; render(); }, 1100);
  }

  function askWithdraw(amount) {
    try {
      updateProfile((p) => requestWithdraw(p, amount, ctx.now(), ctx.state.settings.weeklyWithdrawLimit, { sim: isSim() }));
    } catch (e) { ctx.toast('요청할 수 없어요. 금액을 다시 확인해요'); render(); return; }
    ctx.feedback.play('pop');
    digits = ''; ctx.toast('부모님께 요청했어요'); render();
  }

  render();
  return () => clearTimeout(stampTimer);
}

export function collectionScreen(ctx, root) {
  const p = ctx.profile;
  push(root,
    h('div', { class: 'topbar' }, h('button', { onclick: () => ctx.go('home') }, '← 홈'), h('h2', {}, '📖 모은 친구들')),
    h('div', { class: 'dim center' }, `${Object.keys(p.collection).length} / ${CHARACTER_POOL.length} 모았어요 (팔면 도감에서 비어요)`),
    h('div', { class: 'grid' }, CHARACTER_POOL.map((c) => {
      const n = p.collection[c.id] || 0;
      return h('div', { class: `cell ${n ? '' : 'locked'}` },
        h('div', { class: 'e' }, c.emoji),
        h('b', {}, n ? c.name : '???'),
        h('small', { class: `rarity-${c.rarity}` }, RARITY_LABEL[c.rarity]),
        n > 1 && h('small', { class: 'dim' }, `x${n}`));
    })),
  );
}
