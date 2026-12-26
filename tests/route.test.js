import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { routeSpots, spotPlace, markMet } from '../js/core/route.js';
import { grantSlots, completeMission, takeFirst } from '../js/core/reward.js';
import { createInitialState } from '../js/core/state.js';
import { PRIZES } from '../js/core/look.js';

const NOW = new Date(2026, 11, 27, 15).getTime();
const base = { distanceM: 2000, slotM: 500, nowMs: NOW };
const person = () => { const s = createInitialState(NOW); return s.profiles[0]; };
const mission = (n, awarded = 0) => ({ runId: 'r1', startedAt: NOW - 1000, distanceM: 2000, avgKmh: 4, slotsTotal: 4, awarded, slots: Array.from({ length: n }, () => ({ stars: 1 })) });
const grant = (p, m) => grantSlots(p, m, { nowMs: NOW, sim: false, roll: () => ({ kind: 'char', charId: 'c01' }) });

test('걷기 전에는 목표 칸 수만큼 못 만난 친구가 서 있다', () => {
  assert.deepEqual(routeSpots(person(), base).map((x) => x.state), ['todo', 'todo', 'todo', 'todo']);
  assert.equal(routeSpots(person(), { ...base, distanceM: 1000 }).length, 2);
});

test('칸을 채우면 기다리는 친구, 열면 만난 친구로 바뀌고 다음 칸·완주 뒤에도 남는다', () => {
  let g = grant(person(), mission(1));
  assert.deepEqual(routeSpots(g.profile, { ...base, mission: g.mission }).map((x) => x.state), ['waiting', 'todo', 'todo', 'todo']);
  let p = { ...g.profile, pending: takeFirst(g.profile.pending), missions: markMet(g.profile.missions, 1, 'c01') };
  g = grant(p, { ...g.mission, slots: mission(4).slots });
  p = completeMission(g.profile, g.mission, { nowMs: NOW, sim: false });
  const spots = routeSpots(p, { ...base, ended: true });
  assert.deepEqual(spots[0], { n: 1, state: 'met', who: 'c01' });
  assert.deepEqual(spots.slice(1).map((x) => x.state), ['waiting', 'waiting', 'waiting']);
});

test('누구였는지 적히지 않은 예전 기록도 읽고, 다음 날에는 길이 비워진다', () => {
  const g = grant(person(), mission(4)); const p = { ...g.profile, pending: null };
  assert.deepEqual(routeSpots(p, { ...base, ended: true })[0], { n: 1, state: 'met', who: null });
  assert.ok(routeSpots(p, { ...base, nowMs: NOW + 86400000 }).every((x) => x.state === 'todo'));
  assert.ok(routeSpots(p, base).every((x) => x.state === 'todo'), '한 번 더 걸을 수 있으면 새 길');
});

test('칸 번호가 없거나 기록이 없으면 그대로 둔다', () => {
  assert.deepEqual(markMet([], 1, 'c01'), []);
  const m = [{ runId: 'a' }]; assert.equal(markMet(m, undefined, 'c01'), m);
});

test('칸이 1개든 10개든 자리가 그림 안이고 뒤로 갈수록 멀다', () => {
  for (let n = 1; n <= 10; n += 1) for (let i = 0; i < n; i += 1) {
    const a = spotPlace(i, n); assert.ok(a.x > 60 && a.x < 90 && a.y <= 91 && a.y >= 55 && a.h > 3);
    if (i) assert.ok(a.y < spotPlace(i - 1, n).y);
  }
});

test('화면 코드와 스타일이 부르는 그림이 모두 저장소에 있다', () => {
  const css = ['app.css', 'toy.css'].flatMap((f) => [...readFileSync(`css/${f}`, 'utf8').matchAll(/url\(\.\.\/(assets\/[^)]+)\)/g)].map((m) => m[1]));
  const js = readdirSync('js/ui').flatMap((f) => { const s = readFileSync(`js/ui/${f}`, 'utf8');
    return [...[...s.matchAll(/art\('([a-z0-9-]+)'/g)].map((m) => `assets/ui/${m[1]}.svg`), ...[...s.matchAll(/'(assets\/ui\/[^'$]+)'/g)].map((m) => m[1]), ...[...s.matchAll(/scene\('([a-z]+)'/g)].map((m) => `assets/ui/scene-${m[1]}.svg`)]; });
  const made = [...PRIZES.map((p) => `prize-${p.id}`), 'box-a', 'box-b', 'box-c', 'menu-claw', 'menu-shop', 'menu-shop-shut', 'menu-book', ...['x', 'y'].flatMap((a) => ['', '-down', '-off'].map((e) => `claw-btn-${a}${e}`))].map((n) => `assets/ui/${n}.svg`);
  for (const f of new Set([...css, ...js, ...made])) assert.ok(existsSync(f), f);
});
