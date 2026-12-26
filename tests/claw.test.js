import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyClaw, addKey, layoutBoxes, aim, assist, playRound, openPrize, missingPrizes, clearSimClaw, missHint } from '../js/core/claw.js';
import { PRIZES, lookOf, choosePart } from '../js/core/look.js';
import { CHARACTER_POOL as pool } from '../js/core/characters.js';
import { mulberry32, rollSlotReward } from '../js/core/spawn.js';
import { createInitialState, createProfile, migrate, clearSimData, activeProfile } from '../js/core/state.js';
import { makeBackup, readBackup } from '../js/core/backup.js';
import { minWeekly } from '../js/core/earnings.js';
import { DEFAULTS, defaultSettings } from '../js/core/defaults.js';

const C = DEFAULTS.claw; const rng = mulberry32(1);
const withKeys = (n, sim) => { let c = emptyClaw(); for (let i = 0; i < n; i++) c = addKey(c, { id: `k${i}`, ts: i, sim }); return c; };

test('보물 상자: 절반은 황금열쇠와 50원, 상한이면 돈 상자는 안 나오고 열쇠만 제 확률대로', () => {
  const count = (o) => { const r = mulberry32(4); const n = { key: 0, money: 0 }; for (let i = 0; i < 100000; i++) { const x = rollSlotReward(r, 0, { pool, keysOn: true, ...o }); if (x.kind === 'pouch') { n[x.key ? 'key' : 'money']++; if (x.key) assert.equal(x.amount, 50); } } return n; };
  const a = count({}); assert.ok(Math.abs(a.key / 1e5 - 0.075) < 0.005); assert.ok(Math.abs(a.money / 1e5 - 0.075) < 0.005);
  const full = count({ moneyOn: false }); assert.equal(full.money, 0); assert.ok(Math.abs(full.key / 1e5 - 0.075) < 0.005);
  assert.equal(count({ keysOn: false }).key, 0);
});

test('열쇠 상자가 있어도 7일 최저 3,010원', () => assert.equal(minWeekly(defaultSettings(), 4), 3010));

test('상자 놓기: 개수가 맞고, 판 안에 있고, 서로 겹치지 않는다', () => {
  for (let i = 0; i < 300; i++) {
    const b = layoutBoxes(rng); assert.equal(b.length, C.boxes);
    b.forEach((p, k) => { assert.ok(p.x >= C.area.minX && p.x <= C.max.x && p.y >= C.max.y && p.y <= C.area.maxY); b.slice(k + 1).forEach((q) => assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 38)); });
  }
});

test('잡기: 가운데에 가까우면 잡히고 벗어나면 꽝, 자석이면 가장 가까운 것', () => {
  const b = [{ x: 150, y: 100 }, { x: 250, y: 200 }];
  assert.equal(aim(b, 150 + C.catchRadius, 100).hit, true); assert.equal(aim(b, 151 + C.catchRadius, 100).hit, false);
  const far = aim(b, 220, 180, true); assert.equal(far.hit, true); assert.equal(far.index, 1);
  assert.equal(missHint(aim(b, 120, 101)), '위로는 딱! 오른쪽으로 조금 더!');
  assert.equal(missHint(aim(b, 151, 70)), '오른쪽은 딱! 위로 조금 덜!'); assert.equal(missHint(aim(b, 120, 130)), '오른쪽 조금 더, 위로 조금 더!');
});

test('한 판에 열쇠 하나. 꽝이 쌓이면 안내선 → 자석, 잡으면 처음으로', () => {
  let c = withKeys(4); const o = { rng, pool };
  assert.deepEqual(assist(c), { guide: false, magnet: false });
  c = playRound(c, false, o); assert.equal(c.keys.length, 3); assert.deepEqual(assist(c), { guide: true, magnet: false });
  c = playRound(c, false, o); assert.deepEqual(assist(c), { guide: true, magnet: true });
  c = playRound(c, true, o); assert.equal(c.misses, 0); assert.equal(c.keys.length, 1); assert.ok(c.prize);
  assert.throws(() => playRound(c, true, o), /prize waiting/); assert.throws(() => playRound(emptyClaw(), true, o), /no key/);
  assert.equal(addKey(c, { id: 'k3', ts: 9 }), c);
});

test('상품은 겹치지 않고 8판이면 다 모인다. 그 뒤에는 친구가 나온다. 두 번 열어도 한 번만 받는다', () => {
  let p = { ...createProfile('p', 'a', 'x'), claw: withKeys(9) };
  for (let i = 0; i < 8; i++) { p = { ...p, claw: playRound(p.claw, true, { rng, pool }) }; assert.equal(p.claw.prize.kind, 'item'); p = openPrize(p, i); assert.equal(openPrize(p, i), p); assert.equal(p.claw.items.length, i + 1); }
  assert.equal(missingPrizes(p.claw).length, 0); assert.equal(new Set(p.claw.items.map((x) => x.id)).size, PRIZES.length);
  p = { ...p, claw: playRound(p.claw, true, { rng, pool }) }; assert.equal(p.claw.prize.kind, 'char');
  const { charId } = p.claw.prize; p = openPrize(p, 9); assert.equal(p.collection[charId], 1);
});

test('첫 상품은 여덟 가지가 고르게 나온다', () => {
  const n = {}; for (let i = 0; i < 40000; i++) { const { id } = playRound(withKeys(1), true, { rng, pool }).prize; n[id] = (n[id] || 0) + 1; }
  assert.equal(Object.keys(n).length, 8); for (const v of Object.values(n)) assert.ok(Math.abs(v / 40000 - 1 / 8) < 0.01);
});

test('못 뽑은 상품은 입을 수 없고, 뽑으면 입는다', () => {
  const p = createProfile('p', 'a', 'x');
  assert.equal(choosePart(p, 'back', 'wings'), p); assert.equal(lookOf({ ...p, look: { ...p.look, back: 'wings' } }).back, 'none');
  const q = { ...p, claw: { ...p.claw, items: [{ id: 'wings', ts: 1 }] } }; assert.equal(lookOf(choosePart(q, 'back', 'wings')).back, 'wings');
});

test('v6 → v7: 다른 기록은 그대로, 주머니 확률은 기본값이던 것만 15%로', () => {
  const s = createInitialState(1); const p = s.profiles[0]; delete p.claw; p.collection = { c01: 2 };
  const v6 = structuredClone({ ...s, schemaVersion: 6, settings: { ...s.settings, ruleRev: 3, pouchChancePct: 10 } });
  const out = migrate(v6, 2); const { claw, ...rest } = activeProfile(out);
  assert.deepEqual(claw, emptyClaw()); assert.deepEqual(rest, v6.profiles[0]); assert.equal(out.settings.pouchChancePct, 15);
  assert.equal(migrate({ ...v6, settings: { ...v6.settings, pouchChancePct: 20 } }, 2).settings.pouchChancePct, 20);
});

test('백업했다 되돌려도 열쇠·상품·안 연 상자가 남고, 시험 열쇠만 지워진다', () => {
  const s = createInitialState(1); s.profiles[0].claw = { keys: [{ id: 'a', ts: 1 }, { id: 'b', ts: 2, sim: true }], misses: 1, items: [{ id: 'gum', ts: 1 }], prize: { kind: 'item', id: 'board' } };
  const back = activeProfile(readBackup(makeBackup(s, 2), createInitialState(1), 3).state); assert.deepEqual(back.claw, s.profiles[0].claw);
  assert.deepEqual(clearSimData(back, 5).claw.keys, [{ id: 'a', ts: 1 }]); assert.equal(clearSimClaw({ ...back.claw, prize: { kind: 'item', id: 'gum', sim: true } }).prize, null);
  s.profiles[0].claw.items = [{ id: 'nope', ts: 1 }]; assert.throws(() => readBackup(makeBackup(s, 2), createInitialState(1), 3), /broken/);
});
