import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, defaultSettings } from '../js/core/defaults.js';
import { cameraAim, relativeAim, wrap180, hideSpot, createFinder, stepFinder } from '../js/core/finder.js';

const F = DEFAULTS.finder;
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);
const run = (s, aim, ms, opt = {}) => { for (let t = 0; t < ms; t += 50) s = stepFinder(s, { aim, dtMs: 50, ...opt }); return s; };

test('폰 방향: 오른쪽으로 돌면 yaw가, 위로 들면 pitch가 커진다', () => {
  const up = cameraAim({ alpha: 0, beta: 90, gamma: 0 });
  near(up.yaw, 0); near(up.pitch, 0);
  near(cameraAim({ alpha: 330, beta: 90, gamma: 0 }).yaw, 30);
  near(cameraAim({ alpha: 30, beta: 90, gamma: 0 }).yaw, -30);
  near(cameraAim({ alpha: 0, beta: 110, gamma: 0 }).pitch, 20);
  near(cameraAim({ alpha: 0, beta: 60, gamma: 0 }).pitch, -30);
});

test('폰 방향: 세워 든 근처에서 튀지 않는다', () => {
  // 같은 자세를 뜻하는 두 표현(기울기 센서가 90°를 넘으며 뒤집힐 때)
  const a = cameraAim({ alpha: 10, beta: 89.9, gamma: 0 }); const b = cameraAim({ alpha: 10, beta: 90.1, gamma: 0 });
  near(a.yaw, b.yaw, 0.5); near(a.pitch, b.pitch, 0.5);
});

test('북쪽을 지나 돌아도 이어진다', () => {
  assert.equal(wrap180(190), -170); assert.equal(wrap180(-190), 170);
  near(relativeAim({ yaw: -175, pitch: 5 }, { yaw: 175, pitch: 0 }).yaw, 10);
});

test('숨는 곳은 정한 범위 안이고, 처음부터 돋보기 안에 있지 않다', () => {
  for (const mode of ['motion', 'drag']) for (const a of [0, 0.49, 0.5, 0.999]) for (const b of [0, 0.5, 0.999]) {
    const v = [a, b, b]; const t = hideSpot(() => v.shift(), mode); const r = F.hide[mode];
    assert.ok(Math.abs(t.yaw) >= r.yawMin && Math.abs(t.yaw) <= r.yawMax && Math.abs(t.pitch) <= r.pitch);
    assert.ok(Math.hypot(t.yaw, t.pitch) > F.lensDeg);
  }
});

test('돋보기 안에 잠깐 머물러야 찾는다. 휙 지나가면 아니다', () => {
  const T = { yaw: 40, pitch: 0 };
  let s = run(createFinder(T), T, F.holdMs - 50);
  assert.equal(s.phase, 'search');
  s = run(s, { yaw: 0, pitch: 0 }, 50); assert.equal(s.inLensMs, 0);
  assert.equal(run(s, T, F.holdMs).phase, 'found');
});

test('가까우면 화살표가 친구 쪽을 가리킨다', () => {
  const s = run(createFinder({ yaw: 40, pitch: 0 }), { yaw: 40 - F.nearDeg + 1, pitch: 0 }, 50);
  assert.equal(s.zone, 'near'); near(s.arrow, 0);
  const far = run(createFinder({ yaw: 60, pitch: 0 }), { yaw: 0, pitch: 0 }, 50);
  assert.equal(far.zone, 'far'); assert.equal(far.arrow, null);
  const up = run(createFinder({ yaw: 0, pitch: 20 }), { yaw: 0, pitch: 0 }, 50); near(up.arrow, -90);
});

test('못 찾아도 시간이 지나면 친구가 온다(가만히 있어도)', () => {
  let s = run(createFinder({ yaw: -60, pitch: 10 }), { yaw: 0, pitch: 0 }, F.helpSec * 1000 - 100);
  assert.equal(s.phase, 'search');
  s = run(s, { yaw: 0, pitch: 0 }, 6000); assert.equal(s.phase, 'found');
});

test('걷는 중에는 찾을 수 없고, 멈추면 찾는다. 바로 만나기는 언제나 열린다', () => {
  const T = { yaw: 30, pitch: 0 };
  let s = run(createFinder(T), T, F.skipSec * 1000 + 100, { moving: true });
  assert.equal(s.phase, 'search'); assert.equal(s.arrow, null); assert.equal(s.canSkip, true);
  assert.equal(run(s, T, F.holdMs + 50).phase, 'found');
});

test('처음에는 꺼져 있다', () => assert.equal(defaultSettings().finderOn, false));
