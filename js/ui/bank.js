// ④ 은행: 맡기기(입금 전표) · 찾기(출금 요청) · 거래내역 / 친구들(간이 도감)
import { h, won, clock, show, push } from './dom.js';
import { balance, deposit, TYPE_LABEL } from '../core/ledger.js';
import { withdrawLimitLeft, checkWithdraw, requestWithdraw, cancelWithdraw, previewInterest, makeGoal, goalProgress } from '../core/bank.js';
import { CHARACTER_POOL, RARITY_LABEL } from '../core/characters.js';
import { updateActiveProfile, dateKey } from '../core/state.js';
import { DEFAULTS } from '../core/defaults.js';
import { moneyBar } from './moneybar.js';
import { levelOf } from '../core/level.js';
import { levelCard, levelUpOverlay } from './level.js';
import { art, buddyImg, backBar, friendImg, say } from './art.js';

const MAX_DIGITS = 7;

export function bankScreen(ctx, root) {
  let mode = 'in';          // 'in' 맡기기 | 'out' 찾기
  let digits = '';
  let stamping = 0;           // 도장이 찍히는 동안 보여 줄 방금 저금한 금액
  let stampTimer = 0;
  let levelFrom = 0;        // 저금으로 레벨이 올랐으면 오르기 전 레벨 (축하 화면을 닫으면 0)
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
      if (wallet === 0) problem = '지갑이 텅! 상점에서 친구를 팔면 돈이 생겨.';
      else if (amount > wallet) problem = `지갑에는 ${won(wallet)}뿐이야.`;
      return { max: wallet, problem };
    }
    const bank = balance(p.ledger, 'bank');
    const left = withdrawLimitLeft(p.ledger, ctx.now(), ctx.state.settings.weeklyWithdrawLimit);
    let problem = '';
    if (bank <= 0) problem = '은행이 텅! 먼저 저금하자.';
    else if (left === 0) problem = '이번 주에 찾을 돈은 다 찾았어. 일요일에 다시!';
    else if (amount > 0) {
      const { reason } = checkWithdraw(p.ledger, amount, ctx.now(), ctx.state.settings.weeklyWithdrawLimit);
      if (reason === 'over-balance') problem = `은행에는 ${won(bank)}뿐이야.`;
      if (reason === 'over-limit') problem = `이번 주에는 ${won(left)}까지 돼.`;
    }
    return { max: Math.max(0, Math.min(bank, left)), problem };
  }

  function slip() {
    const p = ctx.profile;
    const out = mode === 'out';
    const amount = stamping || Number(digits || 0);
    const { max, problem } = stamping ? { max: 0, problem: '' } : limits(amount);
    const key = (label, fn) => h('button', { disabled: max === 0, onclick: fn }, label);
    return [
      h('div', { class: 'card slip' },
        h('h3', {}, art(out ? 'coin' : 'bank', 24), out ? '찾기 요청서' : '저금 전표'),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, '날짜'), h('b', {}, dateKey(ctx.now()))),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, '이름'), h('b', {}, p.name)),
        h('div', { class: 'slip-row' }, h('span', { class: 'dim' }, out ? '찾을 돈' : '맡길 돈'),
          h('div', { class: 'slip-amount' }, won(amount))),
        h('div', { class: `slip-problem${problem ? ' on' : ''}` }, problem),
        stamping > 0 && art('stamp', 0, 'stamp')),
      h('div', { class: 'pin-pad' },
        ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => key(d, () => { if (digits.length < MAX_DIGITS) { digits = (digits + d).replace(/^0+/, ''); render(); } })),
        key('전부', () => { digits = String(max); render(); }),
        key('0', () => { if (digits && digits.length < MAX_DIGITS) { digits += '0'; render(); } }),
        key('⌫', () => { digits = digits.slice(0, -1); render(); })),
      h('button', { class: 'primary', disabled: amount < 1 || !!problem || !!stamping, onclick: () => (out ? askWithdraw(amount) : submit(amount)) },
        out ? '부모님께 부탁하기' : '도장 쾅! 저금'),
    ];
  }

  // 요청 중이면 입력 대신 기다리는 화면을 보여 준다
  function waiting(req) {
    return h('div', { class: 'card center list' },
      h('h3', {}, '요청 완료!'),
      h('div', { class: 'big-money' }, won(req.amount)),
      h('div', { class: 'dim' }, '부모님 확인을 기다리는 중이야. 승인되면 진짜 돈을 받아!'),
      h('button', { onclick: () => { updateProfile(cancelWithdraw); ctx.toast('요청을 취소했어'); render(); } }, '요청 취소'));
  }

  function resultCard(r) {
    const ok = r.status === 'approved';
    return h('div', { class: 'card center list' },
      h('h3', {}, ok ? '승인 완료!' : '이번엔 통과 못 했어'),
      h('div', { class: 'dim' }, ok ? `부모님께 ${won(r.amount)} 받자!` : `${won(r.amount)} 그대로 은행에 있어! 부모님이랑 이야기해 봐.`),
      h('button', { onclick: () => { updateProfile((p) => ({ ...p, withdrawResult: null })); render(); } }, '알겠어!'));
  }

  function goalCard(p) {
    if (goalDraft) {
      const save = () => {
        const r = makeGoal(goalDraft.name, Number(goalDraft.amount || NaN), ctx.now());
        const L = DEFAULTS.limits.goalAmount;
        if (!r.ok) { ctx.toast(r.reason === 'no-name' ? '무엇을 살지 적어 줘' : `금액은 ${won(L.min)}부터 ${won(L.max)}까지 적어 줘`); return; }
        updateProfile((x) => ({ ...x, goal: r.goal })); goalDraft = null; ctx.feedback.play('pop'); render();
      };
      return h('div', { class: 'card list' },
        h('h3', {}, '목표 정하기'),
        h('label', { class: 'field' }, h('span', { class: 'dim' }, '뭘 사고 싶어?'),
          h('input', { type: 'text', maxLength: DEFAULTS.bank.goalNameMax, value: goalDraft.name, placeholder: '예: 카드 한 상자', oninput: (e) => { goalDraft.name = e.target.value; } })),
        h('label', { class: 'field' }, h('span', { class: 'dim' }, '얼마야? (원)'),
          h('input', { type: 'number', inputMode: 'numeric', value: goalDraft.amount, placeholder: '5000', oninput: (e) => { goalDraft.amount = e.target.value; } })),
        h('div', { class: 'row' },
          h('button', { onclick: () => { goalDraft = null; render(); } }, '그만두기'),
          h('button', { onclick: save }, '정했어!')));
    }
    if (!p.goal) return h('button', { onclick: () => { goalDraft = { name: '', amount: '' }; render(); } }, art('star', 26), '사고 싶은 것 정하기');
    const g = goalProgress(p.goal, balance(p.ledger, 'bank'), ctx.state.settings.weeklyWithdrawLimit);
    return h('div', { class: 'card list' },
      h('div', { class: 'goal-head' }, h('h3', {}, `목표: ${p.goal.name}`), h('span', { class: 'pill sky' }, `${g.pct}%`)),
      h('div', { class: 'goal-art' }, art('goal-box', 0, 'box'),
        h('div', { class: 'jar' }, h('i', { style: { height: `${g.pct * 0.94}%` } })), buddyImg(ctx, g.done ? 'jump' : 'bank', 'buddy')),
      h('div', { class: 'goal-nums' }, h('b', {}, won(balance(p.ledger, 'bank'))), h('span', { class: 'dim' }, `/ ${won(p.goal.amount)}`)),
      h('div', { class: 'bar money', role: 'progressbar', 'aria-valuenow': g.pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: `${g.pct}%` } })),
      h('div', { class: 'center' }, g.done ? '다 모았어! 최고야!' : `${won(g.left)} 더 모으면 돼!`),
      g.weeks > 1 && h('div', { class: 'dim center fine' }, `한 주에 ${won(ctx.state.settings.weeklyWithdrawLimit)}까지라서 ${g.weeks}주에 나눠 찾아`),
      h('div', { class: 'row' },
        h('button', { class: 'small', onclick: () => { goalDraft = { name: p.goal.name, amount: String(p.goal.amount) }; goalDropArmed = false; render(); } }, '바꾸기'),
        h('button', { class: 'small', onclick: () => {
          if (!goalDropArmed) { goalDropArmed = true; render(); return; }
          goalDropArmed = false; updateProfile((x) => ({ ...x, goal: null })); render();
        } }, goalDropArmed ? '정말 지울래?' : '지우기')));
  }

  function interestCard(p) {
    const s = ctx.state.settings;
    if (!(s.interestRatePct > 0 && s.interestCap > 0)) return null;
    const { min, amount } = previewInterest(p.ledger, ctx.now(), s);
    const more = balance(p.ledger, 'bank') > min;
    return h('div', { class: 'card interest' }, art('coin', 34), h('div', {},
      h('b', {}, amount > 0 ? `안 꺼내면 일요일에 +${won(amount)}!` : '돈을 오래 두면 일요일마다 이자가 붙어!'),
      h('div', { class: 'dim fine' }, more ? '이번 주에 새로 넣은 돈은 다음 주부터 이자가 붙어' : '한 주 동안 가장 적었던 돈으로 계산해')));
  }

  function render() {
    const p = ctx.profile;
    const rows = p.ledger.filter((e) => !(e.type === 'deposit' && e.account === 'wallet')).reverse().sort((a, b) => b.ts - a.ts);
    const tab = (id, label) => h('button', { class: `tab${mode === id ? ' active' : ''}`, 'aria-pressed': String(mode === id), disabled: !!stamping, onclick: () => { mode = id; digits = ''; render(); } }, label);

    show(root,
      backBar(ctx, 'bank', `${p.name} 은행`),
      moneyBar(ctx),
      goalCard(p),
      levelCard(ctx),
      interestCard(p),
      p.withdrawResult && resultCard(p.withdrawResult),
      h('div', { class: 'row' }, tab('in', '저금하기'), tab('out', '찾기')),
      mode === 'out' && p.withdrawRequest ? waiting(p.withdrawRequest) : slip(),
      h('h3', {}, '통장 기록'),
      rows.length === 0
        ? h('div', { class: 'card dim center' }, '아직 기록이 없어. 돈이 들어오면 여기에 적혀!')
        : h('div', { class: 'list' }, rows.map((e) => h('div', { class: 'entry' },
            h('div', {}, h('div', { class: 'label' }, art(e.account === 'wallet' ? 'coin' : 'bank', 22), `${TYPE_LABEL[e.type]}${e.sim ? ' 🧪' : ''}`), h('small', { class: 'dim' }, `${clock(e.ts)}${e.note && e.type !== 'deposit' ? ` · ${e.note}` : ''}`)),
            h('div', { class: `amt ${e.amount >= 0 ? 'in' : 'out'}` }, `${e.amount >= 0 ? '+' : ''}${won(e.amount)}`)))),
      levelFrom > 0 && !stamping && levelUpOverlay(ctx, levelFrom, () => { levelFrom = 0; render(); }),
    );
  }

  function submit(amount) {
    const before = levelOf(ctx.profile.ledger).level;
    try {
      updateProfile((p) => ({ ...p, ledger: deposit(p.ledger, amount, ctx.now(), { sim: isSim() }) }));
    } catch (e) { ctx.toast('저금하지 못했어. 금액을 다시 확인해 줘'); return; }
    ctx.autoBackup.run('deposit');
    ctx.feedback.play('fanfare'); ctx.feedback.vibrate([60, 40, 160]);
    stamping = amount; digits = ''; render();
    stampTimer = setTimeout(() => {
      stamping = 0;
      if (levelOf(ctx.profile.ledger).level > before) { levelFrom = before; ctx.feedback.play('fanfare'); }
      render();
    }, 1100);
  }

  function askWithdraw(amount) {
    try {
      updateProfile((p) => requestWithdraw(p, amount, ctx.now(), ctx.state.settings.weeklyWithdrawLimit, { sim: isSim() }));
    } catch (e) { ctx.toast('요청하지 못했어. 금액을 다시 확인해 줘'); render(); return; }
    ctx.feedback.play('pop');
    digits = ''; ctx.toast('요청 완료! 부모님께 말씀드려'); render();
  }

  render();
  return () => clearTimeout(stampTimer);
}

export function collectionScreen(ctx, root) {
  const p = ctx.profile;
  push(root,
    backBar(ctx, 'book', '친구 도감'),
    say(ctx, `${CHARACTER_POOL.length}마리 중 ${Object.keys(p.collection).length}마리 모았어!`, 'cheer'),
    h('div', { class: 'grid' }, CHARACTER_POOL.map((c) => {
      const n = p.collection[c.id] || 0;
      return h('div', { class: `cell ${n ? `bg-${c.rarity}` : 'locked'}` },
        friendImg(c.id, { hidden: !n }),
        h('b', {}, n ? c.name : '???'),
        h('small', { class: `rarity-${c.rarity}` }, RARITY_LABEL[c.rarity]),
        n > 1 && h('small', { class: 'dim' }, `${n}마리`));
    })),
  );
}
