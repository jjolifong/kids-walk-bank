import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyPhone, addCell, chargeFrom, unusedCoupons, useCoupon, clearSimPhone, resetCells } from '../js/core/phoneTime.js';
import { createInitialState, createProfile, migrate, serialize, clearSimData } from '../js/core/state.js';
import { createMission, forceCharge } from '../js/core/mission.js';
import { completeMission } from '../js/core/reward.js';
import { makeBackup, readBackup } from '../js/core/backup.js';

const DAY = 86400000;
const fill = (phone, ids, sim = false, min = 30) => ids.reduce((p, id) => addCell(p, { runId: id, ts: id * DAY, sim }, min), phone);   // 하루에 하나씩

test('다섯 칸이 차면 쿠폰 한 장, 배터리는 다시 빈다', () => {
  let p = fill(emptyPhone(), [1, 2, 3, 4]);
  assert.equal(p.cells.length, 4); assert.equal(p.coupons.length, 0);
  p = fill(p, [5]);
  assert.equal(p.cells.length, 0); assert.equal(p.coupons.length, 1); assert.equal(p.coupons[0].minutes, 30);
  assert.equal(fill(p, [6]).cells.length, 1);
});

test('같은 미션은 두 번 채우지 않는다(쿠폰이 된 뒤에도)', () => {
  let p = fill(emptyPhone(), [1, 1]); assert.equal(p.cells.length, 1);
  p = fill(p, [2, 3, 4, 5]); assert.equal(fill(p, [5, 3]), p);
});

test('하루에 두 번 완주해도 한 칸, 쿠폰이 된 날도 마찬가지. 시뮬레이션은 진짜 칸을 막지 않는다', () => {
  const noon = new Date(2026, 11, 25, 12).getTime(); const at = (runId, ts, sim) => ({ runId, ts, sim });
  let p = addCell(emptyPhone(), at(1, noon), 30);
  assert.equal(addCell(p, at(2, noon + 3600_000), 30), p);
  assert.equal(addCell(p, at(2, noon + DAY), 30).cells.length, 2);
  p = addCell(emptyPhone(), at(1, noon, true), 30); p = addCell(p, at(2, noon, true), 30); assert.equal(p.cells.length, 2);
  assert.equal(addCell(p, at(3, noon), 30).cells.length, 3);
  const full = fill(emptyPhone(), [1, 2, 3, 4, 5]); assert.equal(addCell(full, at(99, 5 * DAY + 1000), 30), full);
});

test('그 미션이 채운 칸과 완성한 쿠폰을 찾는다', () => {
  const p = fill(emptyPhone(), [1, 2, 3, 4, 5, 6]);
  assert.equal(chargeFrom(p, 5).count, 5); assert.ok(chargeFrom(p, 5).coupon);
  assert.deepEqual(chargeFrom(p, 6), { count: 1, coupon: null }); assert.equal(chargeFrom(p, 4).coupon, null); assert.equal(chargeFrom(p, 9), null);
});

test('쿠폰 시간은 받은 때의 값 그대로, 사용함은 한 장만', () => {
  let p = fill(emptyPhone(), [1, 2, 3, 4, 5], false, 30); p = fill(p, [6, 7, 8, 9, 10], false, 60);
  assert.deepEqual(p.coupons.map((c) => c.minutes), [30, 60]);
  p = useCoupon(p, p.coupons[0].id, 99); assert.deepEqual(unusedCoupons(p).map((c) => c.minutes), [60]);
  assert.equal(useCoupon(p, p.coupons[0].id, 200).coupons[0].usedAt, 99);
});

test('시뮬레이션을 지우면 진짜로 걸은 칸은 돌아온다', () => {
  const p = fill(fill(emptyPhone(), [1, 2, 3]), [4, 5, 6], true);
  assert.equal(p.coupons[0].sim, true);
  const c = clearSimPhone(p); assert.deepEqual(c.cells.map((x) => x.runId), [1, 2, 3]); assert.equal(c.coupons.length, 0);
  assert.deepEqual(clearSimData({ ...createProfile('p', 'a', 'x'), phone: p }, 9).phone, c);
});

test('목표를 다 걸으면 한 칸, 꺼 두면 채우지 않는다', () => {
  const m = { ...forceCharge(createMission({ distanceM: 400, minSpeedKmh: 3.5, slotM: 100 }, 0), 100, 10).mission, runId: 7 };
  const p = createProfile('p', 'a', 'x');
  assert.equal(completeMission(p, m, { nowMs: 10, sim: false, phoneMinutes: 30 }).phone.cells.length, 1);
  assert.equal(completeMission(p, m, { nowMs: 10, sim: false }).phone.cells.length, 0);
});

test('v5 → v6: 이번 주에 걸은 만큼 칸을 이어받고, 안 연 치킨만 빠진다. 돈·도감·기록은 그대로', () => {
  const at = (d) => new Date(2026, 11, d, 12).getTime();
  const v5 = JSON.parse(serialize(createInitialState(1))); v5.schemaVersion = 5; v5.parent.pinHash = 'abc';
  Object.assign(v5.settings, { coopOn: true, coopName: '피자', coopSide: 'right' });
  const p5 = v5.profiles[0]; delete p5.phone;
  Object.assign(p5, { collection: { c01: 2 }, ledger: [{ id: 'z', type: 'sell', amount: 300, ts: 1, note: '', account: 'wallet' }], coopHalves: [{ id: 'h', weekStart: 1 }],
    missions: [{ runId: 1, status: 'success', endedAt: at(18) }, { runId: 2, status: 'success', endedAt: at(21) }, { status: 'success', endedAt: at(22) }, { runId: 4, status: 'partial', endedAt: at(23) }, { runId: 5, status: 'success', sim: true, endedAt: at(23) }],
    pending: { items: [{ kind: 'char', charId: 'c01', stars: 0, slot: 4 }, { kind: 'half', weekStart: 1, stars: 0 }], total: 4, complete: true } });
  const s = migrate(structuredClone(v5), at(25)); const { phone, pending, ...rest } = s.profiles[0]; const { pending: old, ...restOld } = p5;
  assert.deepEqual(rest, restOld); assert.equal(phone.cells.length, 2); assert.equal(phone.coupons.length, 0);
  assert.deepEqual(pending.items.map((x) => x.kind), ['char']); assert.equal(s.parent.pinHash, 'abc');
  assert.ok(!('coopOn' in s.settings)); assert.equal(s.settings.phoneOn, true);
  p5.pending = { items: [{ kind: 'half', weekStart: 1 }], total: 4 };
  assert.equal(migrate(structuredClone(v5), at(25)).profiles[0].pending, null);
});

test('배터리 비우기: 0칸부터 다시, 받은 쿠폰은 그대로, 비운 날에는 또 채우지 않는다', () => {
  const p = fill(emptyPhone(), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const r = resetCells(p, 9 * DAY + 500, 30);
  assert.equal(r.cells.length, 0); assert.deepEqual(unusedCoupons(r), p.coupons);
  assert.equal(addCell(r, { runId: 99, ts: 9 * DAY + 1000 }, 30), r);
  assert.equal(fill(r, [10, 11, 12, 13]).cells.length, 4);
  assert.equal(unusedCoupons(fill(r, [10, 11, 12, 13, 14])).length, 2);
  assert.equal(clearSimPhone(r).cells.length, 0);
});

test('배터리 비우기: 시험용 칸은 버리고, 빈 배터리는 그대로, 백업에서 되살아나지 않는다', () => {
  const mixed = fill(fill(emptyPhone(), [1, 2]), [3], true);
  const r = resetCells(mixed, 9, 30); assert.deepEqual(r.coupons[0].cells.map((c) => c.runId), [1, 2]); assert.equal(clearSimPhone(r).cells.length, 0);
  assert.deepEqual(resetCells(emptyPhone(), 9, 30), emptyPhone());
  const s = createInitialState(0); s.profiles[0].phone = r;
  assert.deepEqual(readBackup(makeBackup(s, 1), s, 1).state.profiles[0].phone, r);
});
