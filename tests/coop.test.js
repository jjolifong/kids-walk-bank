import test from 'node:test';
import assert from 'node:assert/strict';
import { successesThisWeek, halfThisWeek, unusedHalves, rollHalfSlot, withHalf, addHalf, useHalf, weeklyHalfChance } from '../js/core/coop.js';
import { weekStart } from '../js/core/state.js';
import { mulberry32 } from '../js/core/spawn.js';

const at = (day, hour = 12) => new Date(2026, 11, day, hour).getTime();   // 12/20 = 일요일
const NOW = at(25);
const wins = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ status: 'success', endedAt: at(20 + i), ...extra }));
const never = () => 0.99; const always = () => 0;
const roll = (rng, o = {}) => rollHalfSlot(rng, 4, { missions: [], halves: [], nowMs: NOW, ...o });

test('이번 주 성공만 센다(지난주·실패·시뮬레이션 제외)', () => {
  const m = [...wins(2), { status: 'success', endedAt: at(19, 23) }, { status: 'failed', endedAt: at(21) }, ...wins(1, { sim: true })];
  assert.equal(successesThisWeek(m, NOW), 2); assert.equal(successesThisWeek(m, NOW, true), 3);
});

test('확률: 칸당 5% — 5% 바로 아래면 첫 칸, 5%면 안 나온다', () => {
  assert.equal(roll(always), 0); assert.equal(roll(() => 0.0499), 0); assert.equal(roll(() => 0.05), -1);
  const seq = [0.5, 0.5, 0.01]; assert.equal(roll(() => seq.shift()), 2);
});

test('그 주 5번째 성공 미션에서 보장: 앞선 성공이 3번이면 아니고 4번이면 나온다', () => {
  assert.equal(roll(never, { missions: wins(3) }), -1);
  assert.equal(roll(never, { missions: wins(4) }), 3);
  assert.equal(roll(never, { missions: [...wins(3), ...wins(3, { sim: true })] }), -1);
  assert.equal(roll(never, { missions: wins(4), nowMs: at(27) }), -1);   // 새 주
});

test('매주 1개: 이미 찾았으면(썼어도) 안 나오고, 다음 주에는 다시 나온다', () => {
  const halves = addHalf([], weekStart(NOW), NOW);
  assert.equal(roll(always, { halves, missions: wins(4) }), -1);
  assert.equal(roll(always, { halves: useHalf(halves, halves[0].id, NOW) }), -1);
  assert.equal(roll(always, { halves, nowMs: at(27) }), 0);
});

test('시뮬레이션으로 찾은 반쪽은 실제 미션을 막지 않는다', () => {
  const halves = addHalf([], weekStart(NOW), NOW, true);
  assert.equal(roll(always, { halves }), 0); assert.equal(roll(always, { halves, sim: true }), -1);
  assert.equal(halfThisWeek(halves, NOW), null);
});

test('반쪽은 추가 보상: 친구·주머니는 그대로 남는다', () => {
  const items = [{ kind: 'char', charId: 'c01' }, { kind: 'pouch', amount: 100 }];
  const out = withHalf(items, 0, NOW);
  assert.deepEqual(out.map((x) => x.kind), ['char', 'half', 'pouch']); assert.equal(out[1].weekStart, at(20, 0));
  assert.equal(withHalf(items, -1, NOW), items);
});

test('사용함: 한 개만 표시되고 나머지는 남는다', () => {
  let h = addHalf(addHalf([], at(13, 0), at(15)), at(20, 0), NOW);
  h = useHalf(h, h[0].id, NOW);
  assert.deepEqual(unusedHalves(h).map((x) => x.weekStart), [at(20, 0)]);
});

test('주간 확률 계산은 실제로 여러 주를 돌려 본 결과와 같다', () => {
  assert.equal(weeklyHalfChance(4, 1, 0), 0); assert.equal(weeklyHalfChance(4, 1, 1), 1);
  const rng = mulberry32(3); let found = 0; const N = 40000;
  for (let w = 0; w < N; w++) {
    const missions = [];
    for (let d = 0; d < 7; d++) {
      if (rng() >= 0.6) continue;
      if (rollHalfSlot(rng, 4, { missions, halves: [], nowMs: at(20 + d) }) >= 0) { found++; break; }
      missions.push({ status: 'success', endedAt: at(20 + d) });
    }
  }
  assert.ok(Math.abs(weeklyHalfChance(4, 1, 0.6) - found / N) < 0.01);
});
