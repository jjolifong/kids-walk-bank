// 내 캐릭터 그림: 몸·얼굴 그림(heroParts.js) 위에 고른 머리·옷·소품을 48×58 점판에 겹쳐 찍고, 바깥 테두리를 자동으로 두른 SVG를 만든다.
// 테두리를 마지막에 두르므로 어떤 조합이어도 선이 끊기지 않는다.
import { PARTS, HEAD_DY } from './heroParts.js';
import { HAIR_COLORS, OUTFIT_COLORS } from '../core/look.js';
import { INK, board, pen, ramp } from './heroDraw.js';
import { drawHair } from './heroHair.js';
import { drawBody } from './heroOutfits.js';
import { drawHat, drawFaceItem, drawBack, drawStrap, drawFront } from './heroItems.js';
export const W = 48; export const H = 58; const OX = 12; const OY = 8;
const FACE = { K: INK, W: '#fefdfc', w: '#ccd0dd', S: '#fed5ad', s: '#f49b7e', d: '#c86e4e', b: '#fba892', m: '#a83032', r: '#f46b68', e: '#5c4c59', o: '#e45128', O: '#fd732c', L: '#ffa262', R: '#a83032', Y: '#fcda4d', y: '#d99a0b' };
const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// 빈 점 가운데 색칠한 점과 맞닿은 곳에 테두리를 두르고, 같은 색이 이어진 점은 한 줄로 묶어 SVG로 만든다
export function toSvg(px, w = W, h = H) {
  const at = (x, y) => px[y]?.[x] ?? null; const edge = [];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (!at(x, y) && NEAR.some(([a, b]) => at(x + a, y + b) && at(x + a, y + b) !== INK)) edge.push([x, y]);
  for (const [x, y] of edge) px[y][x] = INK;
  const paths = {};
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w;) { const c = px[y][x]; let e = x + 1; while (e < w && px[y][e] === c) e += 1; if (c) paths[c] = `${paths[c] || ''}M${x} ${y}h${e - x}v1h${x - e}z`; x = e; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${Object.entries(paths).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</svg>`;
}

// look과 자세('front' 또는 옆모습 'walk' | 'pass' | 'run' | 'tuck')로 SVG 문자열을 만든다
export function heroSvg(look, pose = 'front') {
  const side = pose !== 'front'; const view = side ? 'side' : 'front'; const dy = HEAD_DY[pose];
  const hc = HAIR_COLORS.find((c) => c.id === look.hairColor) || HAIR_COLORS[0]; const oc = OUTFIT_COLORS.find((c) => c.id === look.outfitColor) || OUTFIT_COLORS[0];
  const hr = ramp(hc.main, hc.shade); const or = ramp(oc.main, oc.shade);
  const px = board(W, H); const p = pen(px, OX, OY);
  drawBack(p, look.back, pose);
  drawBody(p, look.outfit, or, pose, oc.id);
  drawStrap(p, look.back, pose);
  // 머리는 따로 그려서 얹는다. 모자가 머리카락을 가려도 몸과 등 소품은 지워지지 않는다.
  const hx = board(W, H); const h = pen(hx, OX, OY + dy);
  const put = (name, pal) => { const q = PARTS[name]; q.rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') h.dot(pal[c], q.x + i, q.y + j); })); };
  put(`face_${view}`, { ...FACE, h: hr[3] });
  if (look.hair !== 'short') {   // 짧은 머리 그림에 딸려 온 앞머리 그림자를 지운다
    for (let y = 5; y <= 12; y += 1) for (let x = 2; x <= 21; x += 1) { const c = h.at(x, y); if (c && (side ? y <= 10 || (y === 12 && x < 14) || (y === 11 && (x < 14 || x > 18)) : y <= 10) && !(c === INK && (x < 3 || x > 20))) h.dot(FACE.S, x, y); }
    if (!side) h.dot(FACE.S, 10, 8);
  }
  if (look.hair === 'short') put(`hair_short_${view}`, { K: INK, H: hr[1], h: hr[2], i: hr[0] }); else drawHair(h, look.hair, hr, side);
  drawFaceItem(h, look.face, side);
  drawHat(h, hx, look.hat, side, () => put(`hat_cap_${view}`, FACE), OX, OY + dy);
  const on = (x, y) => hx[y]?.[x] != null;   // 머리와 등 소품 사이의 선
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { if (on(x, y)) px[y][x] = hx[y][x]; else if (px[y][x] && y < OY + 21 + dy && NEAR.some(([a, b]) => on(x + a, y + b))) px[y][x] = INK; }
  drawFront(p, look.face, pose, dy);
  return toSvg(px);
}
export const heroSrc = (look, pose) => `data:image/svg+xml,${encodeURIComponent(heroSvg(look, pose))}`;
