import test from 'node:test';
import assert from 'node:assert/strict';
import { earnedThisWeek, earnLeft, finishBonusFor, minWeekly } from '../js/core/earnings.js';
import { defaultSettings } from '../js/core/defaults.js';
import { makeEntry, balance } from '../js/core/ledger.js';
import { createProfile } from '../js/core/state.js';
import { createMission, forceCharge } from '../js/core/mission.js';
import { completeMission } from '../js/core/reward.js';
import { mulberry32, rollSlotReward } from '../js/core/spawn.js';
import { CHARACTER_POOL } from '../js/core/characters.js';
import { DEFAULTS } from '../js/core/defaults.js';

const at = (d, h = 12) => new Date(2026, 11, d, h).getTime();   // 20일이 일요일
const e = (type, amount, ts, sim) => makeEntry({ type, amount, ts, sim });
const S = defaultSettings();

test('이번 주에 번 돈: 이자·저금·지난주·시뮬레이션은 빼고 센다', () => {
  const l = [e('sell', 900, at(19, 23)), e('sell', 300, at(20, 0)), e('finish', 230, at(21)), e('find', 100, at(26, 23)), e('interest', 200, at(22)), e('sell', 500, at(22), true),
    makeEntry({ type: 'deposit', amount: -300, ts: at(22) }), e('sell', 70, at(27, 0))];
  assert.equal(earnedThisWeek(l, at(25)), 630); assert.equal(earnedThisWeek(l, at(25), true), 1130);
  assert.equal(earnLeft(l, at(25), 5000), 4370); assert.equal(earnLeft(l, at(25), 500), 0); assert.equal(earnLeft(l, at(27), 5000), 4930);
});

test('완주 보너스: 빠를수록 많다', () => assert.deepEqual([0, 1, 2].map((s) => finishBonusFor(s, S)), [230, 280, 330]));

test('기본 설정으로 7일 걸으면 최저 3,000원을 넘는다(한 마리씩 팔아도)', () => {
  assert.equal(minWeekly(S, 4), 3010);
  const rng = mulberry32(3); const price = (id) => DEFAULTS.economy.sellPrice[CHARACTER_POOL.find((c) => c.id === id).rarity];
  for (let w = 0; w < 5000; w++) {
    let sum = 0;
    for (let d = 0; d < 7; d++) { sum += finishBonusFor(0, S); for (let i = 0; i < 4; i++) { const x = rollSlotReward(rng, 0, { pool: CHARACTER_POOL }); sum += x.amount ?? price(x.charId); } }
    assert.ok(sum >= 3000, String(sum));
  }
  assert.equal(minWeekly({ ...S, weeklyEarnLimit: 2000 }, 4), 2000);
});

const done = (runId) => ({ ...forceCharge(createMission({ distanceM: 400, minSpeedKmh: 3.5, slotM: 100 }, at(25)), 100, at(25)).mission, runId });
const finish = (p, runId, extra = {}) => completeMission(p, done(runId), { nowMs: at(25), sim: false, bonus: 230, weeklyEarnLimit: 5000, ...extra });

test('완주하면 지갑에 보너스가 한 번만 들어온다', () => {
  let p = finish(createProfile('p', 'a', 'x'), 1);
  assert.equal(balance(p.ledger, 'wallet'), 230); assert.equal(p.missions[0].bonus, 230);
  p = finish(p, 1); assert.equal(balance(p.ledger), 230); assert.equal(p.missions[0].bonus, 230);
  assert.equal(balance(finish(p, 2).ledger), 460);
});

test('상한이 가까우면 남은 만큼만, 다 찼으면 0원(배터리와 성공 기록은 그대로)', () => {
  const near = { ...createProfile('p', 'a', 'x'), ledger: [e('sell', 4900, at(24))] };
  assert.equal(finish(near, 1).missions[0].bonus, 100); assert.equal(balance(finish(near, 1).ledger), 5000);
  const full = finish({ ...near, ledger: [e('sell', 5000, at(24))] }, 1, { phoneMinutes: 30 });
  assert.equal(full.ledger.length, 1); assert.equal(full.missions[0].status, 'success'); assert.equal(full.phone.cells.length, 1);
});
