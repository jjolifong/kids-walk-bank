// 내 캐릭터의 예전 그림(굵은 점). 꾸미기 [그림] 칸에서 고른다. 새 조각을 더하면 hero.js와 여기에 모두 그린다.
// 고른 조각(머리·옷·소품)을 28×32 점판에 겹쳐 찍고, 바깥 테두리를 자동으로 두른 SVG를 만든다.
// 테두리를 마지막에 두르므로 어떤 조합이어도 선이 끊기지 않는다.
import { HAIR_COLORS, OUTFIT_COLORS } from '../core/look.js';

export const W = 28; export const H = 32;
const VIEW = '-1 -4 30 36';   // 지금 그림(48×58 점판)과 키와 폭이 비슷하게 보이도록 둘레에 여백을 둔다
const INK = '#1d2b3a'; const SKIN = '#ffe3c2'; const SKIN_D = '#f2b98c'; const BLUSH = '#ff9a7a'; const WHITE = '#ffffff';
const GOLD = '#ffd43b'; const GOLD_D = '#c98a00'; const ORANGE = '#ff7a29'; const ORANGE_D = '#c84308';
const RED = '#e8402e'; const RED_D = '#a92e12'; const STEEL = '#d5dee8'; const STEEL_D = '#93a5b8'; const JEAN = '#1668a8'; const JEAN_D = '#0f4a7a'; const SKY = '#5bc4f5'; const LEAF = '#54c45e'; const LEAF_D = '#1a7434'; const PLUM = '#a98bea'; const PLUM_D = '#6545a8';

function board() {
  const px = Array.from({ length: H }, () => Array(W).fill(null));
  const r = (c, x, y, w = 1, h = 1) => { for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) if (px[j] && i >= 0 && i < W) px[j][i] = c; };
  return { px, r };
}

// ── 앞모습 ──
function hairBackFront(r, id, c) {
  if (id === 'curly') { r(c.main, 5, 6, 18, 8); r(c.main, 4, 7, 20, 2); r(c.main, 4, 11, 20, 2); r(c.shade, 5, 13, 2, 1); r(c.shade, 21, 13, 2, 1); }
}
function hairFront(r, id, c) {
  if (id === 'mohawk') {   // 옆은 짧고 가운데만 솟은 머리
    r(c.shade, 9, 6, 10, 1); r(c.shade, 8, 7, 12, 1); r(c.shade, 7, 8, 14, 1); r(c.shade, 7, 9, 1, 2); r(c.shade, 20, 9, 1, 2);
    r(c.main, 11, 3, 6, 6); r(c.main, 10, 2, 2, 3); r(c.main, 13, 1, 2, 2); r(c.main, 16, 2, 2, 3); r(c.shade, 13, 4, 1, 4); r(c.main, 12, 9, 4, 1); return;
  }
  if (id === 'buzz') { r(c.main, 10, 5, 8, 1); r(c.main, 8, 6, 12, 1); r(c.main, 7, 7, 14, 1); r(c.shade, 8, 8, 12, 1); r(c.main, 7, 8, 1, 2); r(c.main, 20, 8, 1, 2); return; }
  r(c.main, 10, 4, 8, 1); r(c.main, 8, 5, 12, 1); r(c.main, 7, 6, 14, 3);
  if (id === 'spiky') {
    r(c.main, 7, 3, 2, 3); r(c.main, 6, 5, 2, 2); r(c.main, 11, 2, 2, 3); r(c.main, 12, 1, 1, 1); r(c.main, 15, 2, 2, 3); r(c.main, 16, 1, 1, 1); r(c.main, 19, 3, 2, 3); r(c.main, 20, 5, 2, 2);
    r(c.main, 8, 9, 2, 1); r(c.main, 12, 9, 2, 2); r(c.main, 16, 9, 3, 1); r(c.main, 7, 9, 1, 2); r(c.main, 20, 9, 1, 2);
  } else if (id === 'curly') {
    r(c.main, 8, 2, 4, 3); r(c.main, 13, 1, 4, 4); r(c.main, 18, 3, 3, 3); r(c.main, 5, 4, 4, 4); r(c.main, 20, 5, 3, 3);
    r(c.main, 8, 9, 3, 1); r(c.main, 13, 9, 2, 1); r(c.main, 17, 9, 3, 1);
    r(c.shade, 9, 4, 2, 1); r(c.shade, 15, 3, 2, 1); r(c.shade, 18, 6, 2, 1); r(c.shade, 7, 7, 2, 1); r(c.shade, 12, 7, 2, 1);
  } else if (id === 'short') {
    r(c.main, 7, 9, 1, 2); r(c.main, 20, 9, 1, 2); r(c.main, 8, 9, 7, 1); r(c.main, 8, 10, 3, 1); r(c.main, 18, 9, 2, 1);
  } else if (id === 'bowl') {
    r(c.main, 7, 9, 14, 2); r(c.main, 7, 11, 1, 2); r(c.main, 20, 11, 1, 2); r(c.shade, 7, 10, 3, 1); r(c.shade, 18, 10, 3, 1);
  }
  if (id !== 'curly') { r(c.shade, 9, 6, 3, 1); r(c.shade, 8, 7, 1, 1); }
}
function bodyFront(r, id, c) {
  // 다리와 신발
  r(SKIN, 10, 24, 3, 3); r(SKIN, 15, 24, 3, 3);
  r(ORANGE, 9, 27, 4, 2); r(ORANGE, 15, 27, 4, 2); r(WHITE, 9, 29, 4, 1); r(WHITE, 15, 29, 4, 1);
  const pants = (m, d, long = false) => { r(m, 9, 22, 10, 2); r(m, 9, 24, 4, long ? 3 : 1); r(m, 15, 24, 4, long ? 3 : 1); r(d, 13, 23, 2, 1); };
  r(c.main, 9, 17, 10, 5); r(c.main, 7, 17, 2, 3); r(c.main, 19, 17, 2, 3); r(SKIN, 7, 20, 2, 2); r(SKIN, 19, 20, 2, 2);
  if (id === 'tee') { pants(JEAN, JEAN_D); const s = c.id === 'yellow' ? WHITE : GOLD; r(s, 13, 18, 2, 1); r(s, 11, 19, 6, 1); r(s, 12, 20, 4, 1); r(s, 12, 21); r(s, 15, 21); }
  if (id === 'hoodie') {
    pants('#4a5c6e', INK, true); r(c.main, 7, 20, 2, 1); r(c.main, 19, 20, 2, 1); r(SKIN, 7, 21, 2, 1); r(SKIN, 19, 21, 2, 1);
    r(c.shade, 9, 17, 10, 1); r(WHITE, 12, 18, 1, 2); r(WHITE, 15, 18, 1, 2); r(c.shade, 11, 20, 6, 2);
  }
  if (id === 'stripe') { pants(JEAN, JEAN_D, true); for (const y of [18, 20]) r(WHITE, 9, y, 10, 1); r(WHITE, 7, 18, 2, 1); r(WHITE, 19, 18, 2, 1); }
  if (id === 'overall') {
    r(WHITE, 7, 17, 14, 3); r(WHITE, 9, 20, 10, 1); pants(c.main, c.shade, true);
    r(c.main, 10, 19, 8, 4); r(c.main, 10, 17, 2, 2); r(c.main, 16, 17, 2, 2); r(GOLD, 10, 19, 1, 1); r(GOLD, 17, 19, 1, 1); r(c.shade, 12, 20, 4, 2);
  }
  if (id === 'soccer') {
    pants(WHITE, STEEL_D); r(WHITE, 12, 17, 4, 1); r(WHITE, 7, 19, 2, 1); r(WHITE, 19, 19, 2, 1);
    r(WHITE, 12, 19); r(WHITE, 13, 19, 1, 3); r(WHITE, 15, 19, 2, 3); r(c.main, 15, 20, 1, 1);   // 등번호 10
    r(c.main, 10, 25, 3, 2); r(c.main, 15, 25, 3, 2); r(INK, 9, 27, 4, 2); r(INK, 15, 27, 4, 2);
  }
  if (id === 'dino') {
    pants(c.main, c.shade, true); r(c.main, 7, 20, 2, 1); r(c.main, 19, 20, 2, 1); r('#fff2c6', 11, 18, 6, 5); r(GOLD_D, 11, 20, 6, 1); r(GOLD_D, 11, 22, 6, 1);
    r(c.main, 20, 23, 3, 2); r(c.main, 22, 21, 3, 3); r(c.shade, 24, 20, 1, 2); r(c.main, 9, 27, 4, 2); r(c.main, 15, 27, 4, 2);
  }
  if (id === 'hero') {
    pants(c.main, c.shade, true); r(WHITE, 9, 17, 2, 1); r(WHITE, 10, 18, 2, 1); r(WHITE, 11, 19, 2, 1); r(WHITE, 17, 17, 2, 1); r(WHITE, 16, 18, 2, 1); r(WHITE, 15, 19, 2, 1); r(WHITE, 13, 20, 2, 1);
    r(WHITE, 7, 20, 2, 2); r(WHITE, 19, 20, 2, 2); r(c.shade, 9, 22, 10, 1); r(GOLD, 13, 22, 2, 1); r(WHITE, 9, 26, 4, 3); r(WHITE, 15, 26, 4, 3); r(c.shade, 9, 29, 4, 1); r(c.shade, 15, 29, 4, 1);
  }
  if (id === 'robot') {
    pants(STEEL, STEEL_D, true); r(c.main, 6, 17, 3, 3); r(c.main, 19, 17, 3, 3); r(STEEL_D, 7, 20, 2, 1); r(STEEL_D, 19, 20, 2, 1); r(c.shade, 7, 21, 2, 1); r(c.shade, 19, 21, 2, 1);
    r(INK, 11, 18, 6, 3); r('#54c45e', 12, 19); r('#54c45e', 15, 19); r('#54c45e', 13, 20, 2, 1); r(STEEL_D, 9, 22, 10, 1);
    r(STEEL_D, 9, 25, 4, 1); r(STEEL_D, 15, 25, 4, 1); r(c.main, 8, 27, 5, 2); r(c.main, 15, 27, 5, 2); r(c.shade, 8, 29, 5, 1); r(c.shade, 15, 29, 5, 1);
  }
  if (id === 'armor') {
    pants(STEEL_D, INK, true); r(STEEL, 9, 17, 10, 5); r(STEEL, 6, 17, 3, 2); r(STEEL, 19, 17, 3, 2); r(STEEL_D, 6, 19, 3, 1); r(STEEL_D, 19, 19, 3, 1);
    r(c.main, 12, 17, 4, 5); r(GOLD, 13, 18, 2, 3); r(STEEL_D, 9, 21, 10, 1); r(GOLD, 13, 21, 2, 1); r(STEEL, 9, 26, 4, 3); r(STEEL, 15, 26, 4, 3);
  }
}
function faceFront(r) {
  r(SKIN, 8, 8, 12, 8); r(SKIN, 7, 11, 1, 2); r(SKIN, 20, 11, 1, 2); r(INK, 9, 16, 10, 1);
  for (const x of [10, 16]) { r(INK, x, 11, 2, 3); r(WHITE, x, 11, 1, 1); }
  r(BLUSH, 8, 14, 2, 1); r(BLUSH, 18, 14, 2, 1); r(RED_D, 13, 14, 2, 1);
}

// ── 걷는 모습(오른쪽을 봄) ──
function hairBackWalk(r, id, c) {
  if (id === 'curly') { r(c.main, 5, 6, 6, 8); r(c.main, 4, 7, 3, 2); r(c.main, 4, 11, 3, 2); r(c.shade, 6, 13, 3, 1); }
}
function hairWalk(r, id, c) {
  if (id === 'mohawk') { r(c.shade, 9, 6, 10, 1); r(c.shade, 8, 7, 12, 1); r(c.shade, 7, 8, 12, 1); r(c.shade, 7, 9, 4, 3); r(c.main, 8, 3, 10, 3); r(c.main, 7, 4, 3, 6); r(c.main, 5, 5, 2, 2); r(c.main, 8, 2, 2, 2); r(c.main, 12, 1, 2, 2); r(c.main, 16, 2, 2, 1); r(c.main, 5, 8, 2, 2); return; }
  if (id === 'buzz') { r(c.main, 10, 5, 8, 1); r(c.main, 8, 6, 12, 1); r(c.main, 7, 7, 13, 1); r(c.shade, 7, 8, 11, 1); r(c.main, 7, 8, 3, 3); return; }
  r(c.main, 10, 4, 8, 1); r(c.main, 8, 5, 12, 1); r(c.main, 7, 6, 14, 2); r(c.main, 7, 8, 13, 1); r(c.main, 7, 9, 4, 3); r(c.main, 14, 9, 5, 1);
  if (id === 'spiky') { r(c.main, 7, 3, 2, 3); r(c.main, 5, 6, 3, 2); r(c.main, 5, 9, 3, 2); r(c.main, 11, 2, 2, 3); r(c.main, 10, 1, 1, 2); r(c.main, 15, 2, 2, 3); r(c.main, 14, 1, 1, 2); r(c.main, 19, 3, 2, 3); }
  if (id === 'curly') { r(c.main, 8, 2, 4, 3); r(c.main, 13, 1, 4, 4); r(c.main, 18, 3, 3, 4); r(c.main, 5, 4, 4, 4); r(c.shade, 9, 4, 2, 1); r(c.shade, 15, 3, 2, 1); r(c.shade, 17, 6, 2, 1); r(c.shade, 7, 7, 2, 1); r(c.shade, 8, 10, 2, 1); }
  if (id === 'bowl') { r(c.main, 7, 9, 13, 2); r(c.main, 7, 11, 5, 2); r(c.shade, 7, 12, 5, 1); }
  if (id !== 'curly') { r(c.shade, 9, 6, 3, 1); r(c.shade, 8, 7, 1, 1); }
}
// 옆모습의 팔다리 자리. walk·pass를 번갈아 보이면 걷고, run·tuck을 번갈아 보이면 뛴다.
const STEP = {
  walk: { leg: [[8, 23, 4, 3], [7, 25, 3, 2], [15, 23, 4, 3], [17, 25, 3, 1]], shoe: [[5, 26, 4, 2], [5, 25, 2, 2], [17, 26, 5, 2]], sole: [[17, 28, 5, 1], [5, 28, 3, 1]],
    hem: [[9, 23, 3, 1], [16, 23, 3, 1]], sock: [[7, 25, 3, 1], [17, 25, 3, 1]], sleeve: [[12, 18, 4, 2], [15, 19, 4, 2]], hand: [[19, 19, 2, 2]], under: [[12, 20, 3, 1]], cuff: [[15, 19, 1, 2], [17, 19, 1, 2]], glove: [[18, 19, 3, 2]] },
  pass: { leg: [[9, 23, 4, 2], [8, 24, 3, 2], [13, 23, 4, 4]], shoe: [[6, 24, 3, 3], [13, 26, 5, 2]], sole: [[6, 27, 3, 1], [13, 28, 5, 1]],
    hem: [[9, 23, 3, 1], [13, 23, 4, 1]], sock: [[8, 25, 2, 1], [13, 25, 4, 1]], sleeve: [[12, 18, 4, 2], [13, 19, 3, 2]], hand: [[14, 21, 2, 2]], under: [[12, 20, 1, 1]], cuff: [[13, 19, 3, 1], [13, 20, 3, 1]], glove: [[13, 21, 3, 2]] },
  run: { leg: [[7, 23, 4, 2], [5, 24, 4, 2], [15, 22, 5, 3], [19, 24, 3, 2]], shoe: [[2, 23, 3, 4], [20, 25, 5, 2]], sole: [[1, 23, 1, 4], [20, 27, 5, 1]],
    hem: [[9, 23, 2, 2], [16, 23, 2, 2]], sock: [[5, 24, 2, 2], [19, 24, 2, 1]], sleeve: [[12, 18, 5, 2], [16, 18, 2, 3]], hand: [[18, 17, 2, 2]], under: [[12, 20, 4, 1]], cuff: [[14, 18, 1, 2], [16, 18, 1, 2]], glove: [[17, 17, 3, 2]] },
  tuck: { leg: [[9, 23, 4, 3], [13, 23, 5, 2], [14, 25, 3, 1]], shoe: [[9, 26, 5, 2], [12, 25, 4, 2]], sole: [[9, 28, 5, 1], [15, 25, 1, 2]],
    hem: [[9, 23, 3, 1], [14, 23, 4, 1]], sock: [[9, 25, 3, 1], [14, 25, 2, 1]], sleeve: [[10, 18, 4, 2], [8, 19, 3, 2]], hand: [[6, 20, 2, 2]], under: [[11, 20, 3, 1]], cuff: [[10, 18, 1, 2], [8, 19, 1, 2]], glove: [[6, 20, 3, 2]] },
};
function bodyWalk(r, id, c, pose) {
  const at = STEP[pose]; const all = (m, list) => { for (const p of list) r(m, ...p); };
  const legs = (m) => all(m, at.leg);
  const shoes = (m) => { all(m, at.shoe); all(WHITE, at.sole); };
  const pants = (m) => { r(m, 9, 22, 10, 2); };
  legs(SKIN); shoes(ORANGE);
  r(c.main, 9, 17, 10, 5);
  const arm = (m, d) => { all(m, at.sleeve); all(SKIN, at.hand); all(d, at.under); };
  if (id === 'tee') { pants(JEAN); all(JEAN, at.hem); arm(c.main, c.shade); }
  if (id === 'hoodie') { legs('#4a5c6e'); pants('#4a5c6e'); shoes(ORANGE); r(c.shade, 7, 16, 5, 3); arm(c.main, c.shade); }
  if (id === 'stripe') { legs(JEAN); pants(JEAN); shoes(ORANGE); r(WHITE, 9, 18, 10, 1); r(WHITE, 9, 20, 10, 1); arm(c.main, c.shade); all(WHITE, at.cuff); }
  if (id === 'overall') { r(WHITE, 9, 17, 10, 3); legs(c.main); pants(c.main); shoes(ORANGE); r(c.main, 10, 20, 9, 3); r(c.main, 11, 17, 2, 3); arm(WHITE, STEEL_D); r(c.main, 16, 17, 2, 2); }
  if (id === 'soccer') { pants(WHITE); all(WHITE, at.hem); all(c.main, at.sock); shoes(INK); arm(c.main, c.shade); all(WHITE, at.cuff.slice(0, 1)); }
  if (id === 'dino') { legs(c.main); pants(c.main); shoes(c.main); r(c.main, 5, 21, 4, 3); r(c.main, 3, 20, 3, 3); r(c.main, 2, 18, 2, 3); r(c.shade, 6, 20); r(c.shade, 4, 19); r('#fff2c6', 16, 17, 3, 6); r(GOLD_D, 16, 21, 3, 1); arm(c.main, c.shade); }
  if (id === 'hero') { legs(c.main); pants(c.main); shoes(WHITE); r(c.shade, 9, 22, 10, 1); r(GOLD, 17, 22, 2, 1); r(WHITE, 16, 17, 3, 1); r(WHITE, 17, 18, 2, 1); arm(c.main, c.shade); all(WHITE, at.glove); }
  if (id === 'robot') { legs(STEEL); pants(STEEL); shoes(c.main); r(STEEL_D, 9, 22, 10, 1); r(INK, 16, 17, 3, 4); r('#54c45e', 17, 18); arm(STEEL, STEEL_D); r(c.main, 11, 17, 4, 3); all(c.shade, at.glove); }
  if (id === 'armor') { legs(STEEL_D); pants(STEEL_D); shoes(STEEL); r(STEEL, 9, 17, 10, 5); r(c.main, 16, 17, 2, 5); r(GOLD, 9, 21, 10, 1); arm(STEEL, STEEL_D); r(STEEL, 11, 17, 4, 2); r(STEEL_D, 11, 19, 3, 1); }
}
function faceWalk(r) {
  r(SKIN, 9, 8, 11, 8); r(SKIN, 20, 12, 1, 2); r(INK, 10, 16, 9, 1);
  r(SKIN_D, 11, 12, 1, 2); r(INK, 14, 11, 2, 3); r(WHITE, 15, 11, 1, 1); r(INK, 18, 11, 1, 3); r(BLUSH, 13, 14, 2, 1); r(RED_D, 16, 15, 2, 1);
}

const wipeSides = (px, rows) => { for (let y = 0; y < rows; y += 1) for (let x = 0; x < W; x += 1) if (x < 6 || x > 21) px[y][x] = null; };   // 머리를 감싸는 모자 옆으로 나온 머리 지우기
const wipeTop = (px, rows) => { for (let y = 0; y < rows; y += 1) px[y].fill(null); };   // 모자 아래로 튀어나온 머리 지우기

function drawHat({ px, r }, id, walk) {
  if (id === 'cap') {
    wipeTop(px, 7);
    r(ORANGE, 9, 2, 10, 1); r(ORANGE, 7, 3, 14, 4); r(ORANGE, 6, 5, 16, 2);
    if (walk) { r(ORANGE_D, 14, 7, 10, 1); r(ORANGE_D, 7, 7, 7, 1); r(GOLD, 15, 3, 2, 3); } else { r(ORANGE_D, 6, 7, 16, 1); r(GOLD, 13, 3, 2, 3); r(GOLD, 12, 4, 4, 1); }
  }
  if (id === 'headphones') {
    if (walk) { r(RED, 11, 3, 3, 7); r(INK, 10, 10, 4, 4); r(RED, 11, 11, 2, 2); } else { r(RED, 8, 3, 12, 2); r(RED, 6, 5, 2, 5); r(RED, 20, 5, 2, 5); r(INK, 5, 10, 3, 4); r(INK, 20, 10, 3, 4); r(RED, 5, 11, 2, 2); r(RED, 21, 11, 2, 2); }
  }
  if (id === 'crown') {
    wipeTop(px, 5);
    for (const x of [8, 13, 18]) r(GOLD, x, 1, 2, 3);
    r(GOLD, 8, 3, 12, 3); r(GOLD_D, 8, 5, 12, 1); r(RED, 13, 3, 2, 2); r('#5bc4f5', 9, 4); r('#5bc4f5', 18, 4);
  }
  if (id === 'dinohood') {   // 이빨이 난 보라색 공룡 머리를 뒤집어쓴 모자
    wipeTop(px, 8); wipeSides(px, 14);
    r(GOLD, 13, 1, 2, 2); r(GOLD, 8, 2, 2, 2); r(GOLD, 18, 2, 2, 2);
    r(PLUM, 8, 3, 12, 2); r(PLUM, 6, 5, 16, 3); r(PLUM, 5, 7, 2, 7); r(PLUM_D, 9, 5, 2, 1); r(INK, 9, 6, 2, 1);
    if (walk) { r(PLUM, 5, 7, 6, 9); r(PLUM_D, 10, 9, 1, 7); r(GOLD, 3, 8, 2, 2); r(GOLD, 3, 12, 2, 2); r(PLUM, 9, 5, 2, 2); r(PLUM_D, 17, 5, 2, 1); r(INK, 17, 6, 2, 1); for (const x of [12, 15, 18]) r(WHITE, x, 8, 2, 1); } else { r(PLUM, 21, 7, 2, 7); r(PLUM_D, 17, 5, 2, 1); r(INK, 17, 6, 2, 1); r(PLUM_D, 13, 6, 1, 1); r(PLUM_D, 15, 6, 1, 1); for (const x of [8, 11, 15, 18]) r(WHITE, x, 8, 2, 1); }
  }
  if (id === 'spacehelm') {
    wipeTop(px, 7); wipeSides(px, 16);
    r(GOLD, 13, 1, 2, 1); r(WHITE, 9, 2, 10, 2); r(WHITE, 7, 3, 14, 3); r(WHITE, 5, 5, 18, 2); r(WHITE, 5, 6, 3, 10); r(WHITE, 20, 6, 3, 10);
    r(SKY, 8, 7, 12, 1); r(SKY, 8, 8, 1, 7); r(SKY, 19, 8, 1, 7); r(WHITE, 17, 8, 2, 1); r(STEEL_D, 6, 16, 16, 1); r(RED, 5, 10, 2, 3);
    if (walk) { r(WHITE, 5, 6, 6, 10); r(SKY, 11, 8, 1, 7); r(WHITE, 20, 6, 1, 10); r(SKY, 19, 8, 1, 7); for (let y = 0; y < 16; y += 1) r(null, 21, y, 7); r(RED, 7, 10, 2, 3); } else r(RED, 21, 10, 2, 3);
  }
  if (id === 'hornhelm') {
    wipeTop(px, 7);
    const horn = (x, d) => { r(GOLD, x, 4, 3, 3); r(GOLD, x + (d < 0 ? -1 : 2), 2, 2, 3); r(GOLD_D, x, 6, 3, 1); };
    horn(4, -1); horn(21, 1);
    r(SKY, 9, 2, 10, 1); r(SKY, 7, 3, 14, 4); r(JEAN, 7, 7, 14, 1); r(STEEL, 13, 2, 2, 6); r(WHITE, 9, 4, 2, 1);
    if (walk) { r(STEEL, 13, 2, 2, 2); r(STEEL, 17, 2, 2, 6); }
  }
}
function drawFace(r, id, walk) {
  if (id === 'glasses') {
    const lens = (x, w) => { r(RED, x, 10, w, 5); r('#e6f6ff', x + 1, 11, w - 2, 3); };
    if (walk) { lens(12, 5); lens(17, 4); r(INK, 14, 11, 1, 3); r(INK, 18, 11, 1, 3); r(RED, 9, 11, 3, 1); } else { lens(8, 5); lens(15, 5); r(RED, 13, 11, 2, 1); r(INK, 10, 11, 2, 3); r(INK, 16, 11, 2, 3); r(WHITE, 10, 11); r(WHITE, 16, 11); }
  }
  if (id === 'sunglasses') {
    if (walk) { r(INK, 9, 11, 12, 1); r(INK, 12, 11, 5, 3); r(INK, 18, 11, 3, 3); r('#5bc4f5', 13, 12); r('#5bc4f5', 19, 12); } else { r(INK, 7, 11, 14, 1); r(INK, 8, 11, 5, 3); r(INK, 15, 11, 5, 3); r('#5bc4f5', 9, 12); r('#5bc4f5', 16, 12); }
  }
  if (id === 'mask') {
    const eye = (x, w = 2) => { r(WHITE, x, 11, w, 3); r(INK, x, 12, 1, 2); };
    if (walk) { r(JEAN, 8, 11, 12, 3); r(JEAN, 11, 10, 9, 1); eye(14); r(WHITE, 18, 11, 1, 3); r(INK, 18, 12, 1, 2); } else { r(JEAN, 7, 11, 14, 3); r(JEAN, 8, 10, 12, 1); r(WHITE, 10, 11, 2, 3); r(INK, 10, 12, 2, 2); r(WHITE, 16, 11, 2, 3); r(INK, 16, 12, 2, 2); }
  }
  if (id === 'scarf') {
    if (walk) { r(ORANGE, 9, 14, 12, 3); r(ORANGE_D, 9, 16, 11, 1); r(ORANGE, 5, 14, 4, 2); r(ORANGE_D, 3, 15, 3, 2); r(GOLD, 14, 15); r(GOLD, 17, 15); } else { r(ORANGE, 8, 14, 12, 3); r(ORANGE_D, 9, 16, 10, 1); r(ORANGE, 20, 14, 3, 2); r(ORANGE_D, 22, 15, 3, 2); r(GOLD, 10, 15); r(GOLD, 13, 15, 2, 1); r(GOLD, 17, 15); }
  }
  if (id === 'gum') {
    const x = walk ? 18 : 11;
    r(INK, x, 13, 6, 6); r(INK, x + 1, 12, 4, 1); r(SKY, x + 1, 13, 4, 5); r(SKY, x, 14, 6, 3); r(JEAN, x + 1, 17, 4, 1); r(WHITE, x + 1, 14, 1, 1);
  }
}
// 등에 메는 것: 몸보다 먼저 뒤를 그리고(drawBack), 몸 위에 끈을 얹는다(drawStrap)
function drawBack(r, id, walk) {
  if (id === 'cape' && walk) { r(RED, 5, 17, 6, 5); r(RED, 3, 20, 6, 5); r(RED, 1, 23, 7, 2); r(RED_D, 3, 24, 5, 1); r(RED_D, 6, 20, 1, 4); }
  if (id === 'cape' && !walk) { r(RED, 6, 17, 16, 5); r(RED, 5, 20, 18, 7); r(RED_D, 5, 26, 18, 1); r(RED_D, 7, 22, 1, 4); r(RED_D, 20, 22, 1, 4); }
  if (id === 'jetpack') {
    for (const x of walk ? [4] : [4, 20]) { r(RED, x, 15, 4, 2); r(STEEL, x, 17, 4, 6); r(STEEL_D, x, 20, 4, 1); r(INK, x + 1, 23, 2, 1); r(ORANGE, x, 24, 4, 2); r(GOLD, x + 1, 25, 2, 2); }
  }
  if (id === 'wings') {
    const side = walk ? [(x) => x + 2] : [(x) => x, (x, w) => W - x - w];
    for (const at of side) { const q = (c, x, y, w, hh) => r(c, at(x, w), y, w, hh); q(LEAF, 5, 17, 4, 4); q(LEAF, 3, 16, 4, 4); q(LEAF, 1, 15, 3, 3); q(GOLD, 3, 20, 2, 2); q(GOLD, 5, 21, 2, 2); q(GOLD, 1, 18, 2, 2); q(LEAF_D, 4, 18, 3, 1); }
  }
  if (id === 'board') {
    const x = walk ? 4 : 21; const wheel = walk ? 2 : 25;
    r(ORANGE, wheel, 17, 2, 2); r(ORANGE, wheel, 23, 2, 2); r(GOLD, x, 15, 4, 12); r(GOLD, x + 1, 14, 2, 14); r(RED, x + 1, 19, 2, 3);
  }
}
function drawStrap(r, id, walk) {
  if (id === 'cape') { r(GOLD, 9, 17, walk ? 9 : 10, 1); if (!walk) r(GOLD_D, 13, 17, 2, 2); }
  if (id === 'bag' && walk) { r(GOLD, 5, 17, 4, 6); r(GOLD_D, 5, 20, 4, 1); r(GOLD_D, 5, 22, 4, 1); r(INK, 9, 17, 1, 5); r('#8b5a2b', 10, 17, 1, 3); }
  if (id === 'bag' && !walk) { r('#8b5a2b', 10, 17, 1, 5); r('#8b5a2b', 17, 17, 1, 5); r(GOLD, 6, 18, 1, 2); r(GOLD, 21, 18, 1, 2); }
  if (id === 'jetpack' && !walk) { r(INK, 10, 17, 1, 4); r(INK, 17, 17, 1, 4); }
  if (id === 'board') for (let i = 0; i < 5; i += 1) r('#8b5a2b', walk ? 10 + i : 17 - i, 17 + i);
}

// look과 자세('front' 또는 옆모습 'walk' | 'pass' | 'run' | 'tuck')로 SVG 문자열을 만든다
export function oldHeroSvg(look, pose = 'front') {
  const walk = pose !== 'front'; const b = board(); const { px, r } = b;
  const hc = HAIR_COLORS.find((c) => c.id === look.hairColor) || HAIR_COLORS[0];
  const oc = OUTFIT_COLORS.find((c) => c.id === look.outfitColor) || OUTFIT_COLORS[0];
  drawBack(r, look.back, walk);
  (walk ? hairBackWalk : hairBackFront)(r, look.hair, hc);
  (walk ? bodyWalk : bodyFront)(r, look.outfit, oc, pose);
  drawStrap(r, look.back, walk);
  (walk ? faceWalk : faceFront)(r);
  (walk ? hairWalk : hairFront)(r, look.hair, hc);
  drawFace(r, look.face, walk);
  drawHat(b, look.hat, walk);
  // 바깥 테두리: 빈 점 가운데 색칠한 점과 맞닿은 곳
  const on = (x, y) => px[y]?.[x] != null;
  const edge = [];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) edge.push([x, y]);
  edge.forEach(([x, y]) => { px[y][x] = INK; });
  // 같은 색이 이어진 점은 한 줄로 묶는다
  const paths = {};
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W;) {
    const c = px[y][x]; let e = x + 1; while (e < W && px[y][e] === c) e += 1;
    if (c) paths[c] = `${paths[c] || ''}M${x} ${y}h${e - x}v1h${x - e}z`;
    x = e;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW}" shape-rendering="crispEdges">${Object.entries(paths).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</svg>`;
}
