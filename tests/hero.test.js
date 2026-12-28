import test from 'node:test';
import assert from 'node:assert/strict';
import { heroSvg } from '../js/ui/hero.js';
import { HAIRS, HAIR_COLORS, OUTFITS, OUTFIT_COLORS, HATS, FACES, BACKS, defaultLook } from '../js/core/look.js';

// SVG를 점판으로 되돌려 테두리가 끊긴 첫 자리를 찾는다. 0 빈칸, 1 테두리, 2 색칠한 점(가장자리 한 칸은 판 밖)
const W = 40; const INK = '#1d2b3a';
function brokenAt(svg) {
  const g = new Uint8Array(W * W);
  for (const [, fill, d] of svg.matchAll(/<path fill="([^"]+)" d="([^"]+)"/g)) {
    for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) { const at = (+y + 1) * W + +x + 1; g.fill(fill === INK ? 1 : 2, at, at + +w); }
  }
  assert.ok(g.includes(2), '그림이 비어 있다');
  for (let i = 0; i < g.length; i += 1) if (g[i] === 2 && !(g[i - 1] && g[i + 1] && g[i - W] && g[i + W])) return `${(i % W) - 1},${Math.floor(i / W) - 1}`;
  return null;
}

for (const pose of ['front', 'walk', 'pass', 'run', 'tuck']) test(`모양 조합 전부(${pose}): 그림이 판 밖으로 잘리지 않고 테두리가 끊기지 않는다`, () => {
  for (const hair of HAIRS) for (const outfit of OUTFITS) for (const hat of HATS) for (const face of FACES) for (const back of BACKS) {
    const bad = brokenAt(heroSvg({ ...defaultLook(), hair: hair.id, outfit: outfit.id, hat: hat.id, face: face.id, back: back.id }, pose));
    if (bad) assert.fail(`${hair.id}/${outfit.id}/${hat.id}/${face.id}/${back.id}/${pose} ${bad}`);
  }
});

test('고르는 것마다 서로 다른 그림이 나온다', () => {
  const sets = { hair: HAIRS, hairColor: HAIR_COLORS, outfit: OUTFITS, outfitColor: OUTFIT_COLORS, hat: HATS, face: FACES, back: BACKS };
  for (const [key, list] of Object.entries(sets)) for (const pose of ['front', 'walk', 'pass', 'run', 'tuck']) {
    assert.equal(new Set(list.map((o) => heroSvg({ ...defaultLook(), hat: 'none', [key]: o.id }, pose))).size, list.length, `${key} ${pose}`);
  }
});

test('SVG에는 스크립트·글자·외부 주소가 없다', () => {
  assert.doesNotMatch(heroSvg(defaultLook()), /<script|<text|href|foreignObject/);
});
