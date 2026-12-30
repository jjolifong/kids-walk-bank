import test from 'node:test';
import assert from 'node:assert/strict';
import { heroSvg, W as BW, H as BH } from '../js/ui/hero.js';
import { oldHeroSvg, W as OW, H as OH } from '../js/ui/heroOld.js';
import { HAIRS, HAIR_COLORS, OUTFITS, OUTFIT_COLORS, HATS, FACES, BACKS, defaultLook } from '../js/core/look.js';

// SVG를 점판으로 되돌려 테두리가 끊긴 첫 자리를 찾는다. 0 빈칸, 1 테두리, 2 색칠한 점(가장자리 한 칸은 판 밖)
const INK = '#1d2b3a';
function brokenAt(svg, bw, bh) {
  const W = bw + 2; const g = new Uint8Array(W * (bh + 2));
  for (const [, fill, d] of svg.matchAll(/<path fill="([^"]+)" d="([^"]+)"/g)) {
    for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) { const at = (+y + 1) * W + +x + 1; g.fill(fill === INK ? 1 : 2, at, at + +w); }
  }
  assert.ok(g.includes(2), '그림이 비어 있다');
  for (let i = 0; i < g.length; i += 1) if (g[i] === 2 && !(g[i - 1] && g[i + 1] && g[i - W] && g[i + W])) return `${(i % W) - 1},${Math.floor(i / W) - 1}`;
  return null;
}

const STYLES = [['고운 점', heroSvg, BW, BH], ['굵은 점', oldHeroSvg, OW, OH]];

for (const [style, draw, bw, bh] of STYLES) for (const pose of ['front', 'walk', 'pass', 'run', 'tuck']) test(`모양 조합 전부(${style} ${pose}): 그림이 판 밖으로 잘리지 않고 테두리가 끊기지 않는다`, () => {
  // 머리 쪽과 몸 쪽은 따로 그려 얹고 테두리는 맨 끝에 한 번 두르므로, 두 쪽의 조합을 나눠서 모두 본다
  const check = (look) => { const bad = brokenAt(draw({ ...defaultLook(), ...look }, pose), bw, bh); if (bad) assert.fail(`${JSON.stringify(look)} ${pose} ${bad}`); };
  for (const face of FACES) {
    for (const hair of HAIRS) for (const hat of HATS) check({ hair: hair.id, hat: hat.id, face: face.id, back: 'wings', outfit: 'dino' });
    for (const outfit of OUTFITS) for (const back of BACKS) check({ outfit: outfit.id, back: back.id, face: face.id, hat: 'hornhelm', hair: 'curly' });
  }
});

test('고르는 것마다 서로 다른 그림이 나온다', () => {
  const sets = { hair: HAIRS, hairColor: HAIR_COLORS, outfit: OUTFITS, outfitColor: OUTFIT_COLORS, hat: HATS, face: FACES, back: BACKS };
  for (const [, draw] of STYLES) for (const [key, list] of Object.entries(sets)) for (const pose of ['front', 'walk', 'pass', 'run', 'tuck']) {
    assert.equal(new Set(list.map((o) => draw({ ...defaultLook(), hat: 'none', [key]: o.id }, pose))).size, list.length, `${key} ${pose}`);
  }
});

test('SVG에는 스크립트·글자·외부 주소가 없다', () => {
  for (const [, draw] of STYLES) assert.doesNotMatch(draw(defaultLook()), /<script|<text|href|foreignObject/);
});
