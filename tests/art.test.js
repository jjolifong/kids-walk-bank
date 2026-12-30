import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { PRIZES, PARTS, defaultLook } from '../js/core/look.js';
import { heroSvg, W, H } from '../js/ui/hero.js';
import { CHARACTER_POOL } from '../js/core/characters.js';
import { COMPANIONS } from '../js/core/companions.js';

test('화면 코드와 스타일이 부르는 그림이 모두 저장소에 있다', () => {
  const css = ['app.css', 'toy.css'].flatMap((f) => [...readFileSync(`css/${f}`, 'utf8').matchAll(/url\(\.\.\/(assets\/[^)]+)\)/g)].map((m) => m[1]));
  const js = readdirSync('js/ui').flatMap((f) => { const s = readFileSync(`js/ui/${f}`, 'utf8');
    return [...[...s.matchAll(/art\('([a-z0-9-]+)'/g)].map((m) => `assets/ui/${m[1]}.svg`), ...[...s.matchAll(/'(assets\/ui\/[^'$]+)'/g)].map((m) => m[1]), ...[...s.matchAll(/scene\('([a-z]+)'/g)].map((m) => `assets/ui/scene-${m[1]}.svg`)]; });
  const made = [...PRIZES.map((p) => `prize-${p.id}`), 'box-a', 'box-b', 'box-c', 'menu-claw', 'menu-shop', 'menu-shop-shut', 'menu-book', ...['x', 'y'].flatMap((a) => ['', '-down', '-off'].map((e) => `claw-btn-${a}${e}`)),
    ...['cloud', 'far', 'hill', 'ground'].map((n) => `trail-${n}`), ...['walk', 'pass', 'run', 'tuck', 'jump'].map((p) => `bipi-${p}`)].map((n) => `assets/ui/${n}.svg`);
  for (const f of new Set([...css, ...js, ...made])) assert.ok(existsSync(f), f);
});

test('예전 그림(굵은 점)도 친구와 랜덤박스 상품이 빠짐없이 있다', () => {
  for (const f of [...CHARACTER_POOL.flatMap((c) => [`assets/characters/${c.id}.svg`, `assets/characters/old/${c.id}.svg`]), ...PRIZES.map((p) => `assets/ui/old/prize-${p.id}.svg`)]) assert.ok(existsSync(f), f);
});

test('모든 짝꿍은 두 그림(고운 점·굵은 점)에 자세가 빠짐없이 있다', () => {
  for (const { id } of COMPANIONS) for (const old of ['', 'old/']) {
    const list = id === 'bipi' ? ['walk', 'pass', 'run', 'tuck', 'cheer', 'jump', 'wave', 'face', 'bank'].map((p) => `assets/ui/${old}bipi-${p}.svg`) : ['walk', 'pass', 'run', 'tuck', 'stand', 'cheer'].map((p) => `assets/companions/${old}${id}-${p}.svg`);
    for (const f of list) { assert.ok(existsSync(f), f); assert.doesNotMatch(readFileSync(f, 'utf8'), /<script|<text|href|foreignObject/, f); }
  }
});

test('걷고 뛰는 네 자세가 모든 옷에서 서로 다르고 점판을 벗어나지 않는다', () => {
  for (const o of PARTS.outfit) {
    const svgs = ['walk', 'pass', 'run', 'tuck'].map((p) => heroSvg({ ...defaultLook(), outfit: o.id }, p));
    assert.equal(new Set(svgs).size, 4, o.id);
    for (const s of svgs) for (const m of s.matchAll(/M(\d+) (\d+)h(\d+)/g)) assert.ok(+m[1] + +m[3] <= W && +m[2] < H);
  }
});
