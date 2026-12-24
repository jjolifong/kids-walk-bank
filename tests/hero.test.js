import test from 'node:test';
import assert from 'node:assert/strict';
import { heroSvg } from '../js/ui/hero.js';
import { HAIRS, HAIR_COLORS, OUTFITS, OUTFIT_COLORS, ITEMS, defaultLook } from '../js/core/look.js';

// SVG를 점판으로 되돌린다
function pixels(svg) {
  const out = new Map();
  for (const [, fill, d] of svg.matchAll(/<path fill="([^"]+)" d="([^"]+)"/g)) {
    for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) for (let i = 0; i < +w; i += 1) out.set(`${+x + i},${y}`, fill);
  }
  return out;
}
const INK = '#1d2b3a';

test('모양 조합 전부: 그림이 판 밖으로 잘리지 않고 테두리가 끊기지 않는다', () => {
  for (const hair of HAIRS) for (const outfit of OUTFITS) for (const item of ITEMS) for (const pose of ['front', 'walk']) {
    const px = pixels(heroSvg({ ...defaultLook(), hair: hair.id, outfit: outfit.id, item: item.id }, pose));
    for (const [key, c] of px) {
      if (c === INK) continue;
      const [x, y] = key.split(',').map(Number);
      for (const n of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) assert.ok(px.has(n.join(',')), `${hair.id}/${outfit.id}/${item.id}/${pose} ${key}`);
    }
  }
});

test('고르는 것마다 서로 다른 그림이 나온다', () => {
  const sets = { hair: HAIRS, hairColor: HAIR_COLORS, outfit: OUTFITS, outfitColor: OUTFIT_COLORS, item: ITEMS };
  for (const [key, list] of Object.entries(sets)) for (const pose of ['front', 'walk']) {
    assert.equal(new Set(list.map((o) => heroSvg({ ...defaultLook(), item: 'none', [key]: o.id }, pose))).size, list.length, `${key} ${pose}`);
  }
});

test('SVG에는 스크립트·글자·외부 주소가 없다', () => {
  assert.doesNotMatch(heroSvg(defaultLook()), /<script|<text|href|foreignObject/);
});
