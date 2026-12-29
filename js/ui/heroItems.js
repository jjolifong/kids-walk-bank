// 모자·얼굴·등 소품. 머리 자리는 x 0~23, y 0~21 (옆모습은 오른쪽을 봄)
import { INK, R, shape } from './heroDraw.js';
export function drawHat(p, px, id, side, cap, ox, oy) {
  const wipe = (n) => { for (let y = 0; y < oy + n; y += 1) px[y].fill(null); };
  // 머리를 통째로 감싸는 모자: 밖으로 나온 머리카락을 지운다
  const wrap = (s) => { px.forEach((row, y) => row.forEach((c, x) => { if (c && y < oy + 22 && !s.has(x - ox, y - oy)) row[x] = null; })); };
  if (id === 'cap') { wipe(7); cap(); }
  if (id === 'headphones') {
    const band = shape().oval(11.5, 11, 13.6, 13.4).minus(shape().oval(11.5, 11, 11.2, 11)).keep((x, y) => y < 12);
    if (side) { p.fill(shape().poly([6, 13], [7, 0], [11, -1], [10, 13]).keep((x, y) => y > -3), R.red); p.fill(shape().oval(7.5, 14.5, 4.4, 5), R.dark); p.ball(7.5, 14.5, 2.6, 3, R.red, { line: false }); } else { p.fill(band, R.red); for (const x of [-0.5, 23.5]) { p.fill(shape().oval(x, 14.5, 2.9, 4.6), R.dark); p.fill(shape().oval(x + (x < 9 ? -1 : 1), 14.5, 1.6, 2.7), R.red, { line: false }); } }
  }
  if (id === 'crown') {
    wipe(3); const s = shape().poly([3, 6], [1, -4], [6, 0], [11.5, -6], [17, 0], [23, -4], [21, 6]);
    p.fill(s, R.gold); p.rect(R.gold[3], 4, 5, 17, 1); p.rect(R.gold[2], 4, 4, 17, 1);
    for (const [x, y, c] of [[11, 0, R.red], [5, 2, R.sky], [17, 2, R.sky]]) { p.rect(c[1], x, y, 2, 2); p.dot(c[0], x, y); } for (const [x, y] of [[1, -4], [11, -6], [21, -4]]) p.rect(R.red[1], x, y, 2, 2);
  }
  if (id === 'dinohood') {
    const o = shape().oval(11.5, 9.5, 14, 13.4).keep((x, y) => y < 21); const hole = side ? shape().oval(17.5, 15.5, 8, 7.3) : shape().oval(11.5, 15.6, 9.3, 6.8); if (side) o.keep((x) => x < 24);
    wrap(shape().join(o).join(hole)); const spike = shape();
    for (const [x, y] of side ? [[-2, 14], [-2.5, 6], [2, -1], [9, -4]] : [[2, -1], [11.5, -4], [21, -1]]) spike.oval(x, y, 2.6, 2.8);
    p.fill(spike, R.gold); p.fill(o.minus(hole), R.plum);
    for (const [x, y] of side ? [[12, 1.5], [19, 2.5]] : [[6, 1.5], [17, 1.5]]) { p.fill(shape().oval(x, y, 2.5, 2.7), '#fefdfc'); p.rect(INK, Math.round(x) , 1, 2, 3); p.dot('#fefdfc', Math.round(x), 1); }
    if (!side) { p.rect(R.plum[3], 10, 6, 1, 1); p.rect(R.plum[3], 13, 6, 1, 1); }
    for (const x of side ? [13, 17, 21] : [6, 10, 14, 17]) { p.rect('#fefdfc', x, 9, 2, 1); p.dot('#fefdfc', x, 10); }
  }
  if (id === 'spacehelm') {
    const o = shape().oval(11.5, 10.5, 14, 13.5).keep((x, y) => y < 22); const hole = side ? shape().oval(16.5, 13.5, 8.2, 7.8) : shape().oval(11.5, 13.5, 10, 7.8); if (side) o.keep((x) => x < 26);
    wrap(shape().join(o).join(hole)); p.fill(shape().rect(11, -5, 2, 3), R.gold);
    const rim = (side ? shape().oval(16.5, 13.5, 9.3, 8.9) : shape().oval(11.5, 13.5, 11.1, 8.9)).minus(hole);
    p.fill(shape().join(o).minus(hole), R.white, { line: false }); p.fill(rim.keep((x, y) => y < 22), [R.sky[1], R.sky[1], R.sky[2], R.sky[2]], { line: false }); p.rect(R.red[1], 11, -7, 2, 2);
    for (const [x, y] of side ? [[19, 8], [20, 9], [21, 10], [17, 8]] : [[16, 8], [17, 9], [18, 10], [14, 8]]) p.rect('#ffffff', x, y, 2, 1);
    for (const x of side ? [3.5] : [-1.5, 24.5]) { p.fill(shape().oval(x, 13.5, 2, 3.4), R.red); }
  }
  if (id === 'hornhelm') {
    wipe(7); const horn = (m, x) => p.fill(shape().poly([x, 6], [x + 5 * m, 5], [x + 7 * m, 0], [x + 6 * m, -6], [x + 9 * m, -2], [x + 10 * m, 3], [x + 7 * m, 9], [x, 10]), R.cream);
    if (!side) { horn(-1, 2); horn(1, 22); }
    const d = shape().oval(11.5, 9, 12.9, 11.8).keep((x, y) => y < 9); p.fill(d, R.sky);
    p.fill(shape().rect(-1, 7, 26, 3), R.steel); for (const x of [2, 7, 16, 21]) p.dot(R.gold[2], x, 8);
    p.fill(shape().rect(side ? 19 : 10, side ? 2 : -3, side ? 3 : 4, side ? 10 : 14), R.steel);
    if (side) { p.fill(shape().poly([6, 7], [7, 2], [3, -2], [2, -7], [8, -5], [13, 0], [12, 7]), R.cream); }
  }
}
export function drawFaceItem(p, id, side) {
  // 렌즈 자리: 앞 [4..9],[14..19], 옆 [13..19],[21..23]
  const lens = side ? [[13, 7], [21, 2]] : [[3, 7], [14, 7]];
  const ring = (x, w) => { const s = shape().rect(x, 12, w, 7); if (w > 3) s.del(x, 12).del(x + w - 1, 12).del(x, 18).del(x + w - 1, 18); return s; };
  if (id === 'glasses') for (const [x, w] of lens) { const s = ring(x, w); for (const [i, j] of [...s.c.values()]) if (!s.has(i + 1, j) || !s.has(i - 1, j) || !s.has(i, j + 1) || !s.has(i, j - 1)) p.dot(R.red[j > 16 ? 2 : 1], i, j); else if (i + j === x + 14 && w > 3) p.dot('#ffffff', i, j); }
  if (id === 'sunglasses') for (const [x, w] of lens) { const s = ring(x, w); p.fill(s, INK, { line: false }); if (w > 3) { p.rect('#4c7fb0', x + 1, 13, 3, 1); p.rect('#8fd6f7', x + 1, 14, 2, 1); p.dot('#8fd6f7', x + 1, 15); } else p.dot('#8fd6f7', x, 14); }
  if (id === 'glasses' || id === 'sunglasses') { const c = id === 'glasses' ? R.red[2] : INK; if (side) { p.rect(c, 20, 14, 1, 1); p.rect(c, 7, 14, 6, 1); } else { p.rect(c, 10, 14, 4, 1); p.rect(c, 1, 14, 2, 1); p.rect(c, 21, 14, 2, 1); } }
  if (id === 'mask') {
    const s = side ? shape().oval(17, 14.5, 7, 4.2).rect(4, 13, 9, 3).keep((x) => x < 23) : shape().oval(6.5, 14.5, 6.5, 4.2).oval(16.5, 14.5, 6.5, 4.2).rect(9, 12, 6, 4);
    const hole = side ? shape().oval(17, 14.8, 2.6, 2.8).rect(21, 13, 2, 4) : shape().oval(6.5, 14.8, 2.6, 2.8).oval(16.5, 14.8, 2.6, 2.8);
    for (const [x, y] of s.c.values()) if (!hole.has(x, y)) p.dot(R.jean[[0, 1, 2, 3][s.tone(x, y)]], x, y); else if (p.at(x, y) === '#fed5ad') p.dot('#fefdfc', x, y);
  }
}
// 몸과 머리를 다 그린 뒤 맨 앞에 얹는 것
const NECK = { front: [11.5, 23], walk: [13.5, 23], pass: [12.5, 23], run: [13.5, 24], tuck: [13, 24] };
export function drawFront(p, id, pose, dy) {
  const side = pose !== 'front';
  if (id === 'scarf') {
    const [x, y] = NECK[pose]; const f = { front: 0, walk: 0, pass: 2, run: -2, tuck: 0 }[pose];
    if (side) p.fill(shape().poly([x - 5, y - 2], [x - 11, y - 1 + f], [x - 16, y + 2 + f], [x - 15, y + 5 + f], [x - 9, y + 3 + f], [x - 4, y + 2]), R.orange); else p.fill(shape().poly([16, 23], [21, 23], [22, 33], [17, 33]), R.orange);
    const s = shape().oval(x, y - 0.5, side ? 7.5 : 8.5, 2.6); p.fill(s, R.orange); for (let i = -5; i <= 5; i += 3) p.rect(R.gold[1], Math.round(x + i), y - 1, 1, 2); if (!side) p.rect(R.gold[1], 18, 30, 4, 1);
  }
  if (id === 'gum') { const [x, y, n] = side ? [24, 19 + dy, 4.6] : [11.5, 21, 4.6]; p.ball(x, y, n, n, R.sky); p.rect('#ffffff', Math.round(x - 2), Math.round(y - 3), 2, 1); p.rect('#ffffff', Math.round(x - 3), Math.round(y - 2), 1, 2); }
}
// 등 소품: 옆모습은 등(왼쪽) 자리 [x, y]
const SPOT = { walk: [5, 24], pass: [6, 24], run: [-2, 23], tuck: [2, 25] };
export function drawBack(p, id, pose) {
  const side = pose !== 'front'; const [x, y] = SPOT[pose] || []; const f = { walk: 0, pass: 1, run: -3, tuck: -1 }[pose];
  if (id === 'cape') { if (side) p.fill(shape().poly([x + 6, y - 1], [x - 2, y + 3], [x - 9, y + 13 + f], [x - 12, y + 18 + 2 * f], [x - 7, y + 19 + f], [x - 2, y + 17 + f], [x + 6, y + 16]).keep((i) => i > -12), R.red); else { p.fill(shape().poly([4, 23], [20, 23], [26, 30], [28, 43], [23, 45], [19, 43], [15, 45], [9, 45], [5, 43], [1, 45], [-4, 43], [-2, 30]), R.red); for (const i of [-1, 3, 20, 24]) p.rect(R.red[2], i, 37, 1, 6); } }
  if (id === 'bag') { if (side) { const s = shape().oval(x - 1, y + 5, 5, 6.5).rect(x - 5, y + 2, 7, 8); p.fill(s, R.gold); p.fill(shape().rect(x - 6, y + 5, 5, 5), R.orange); p.fill(shape().rect(x - 5, y - 3, 6, 3), R.leaf); } else { p.fill(shape().oval(11.5, 31, 14.6, 7.4), R.gold); p.fill(shape().rect(-2, 21, 28, 5), R.leaf); for (const i of [-3, 25]) p.fill(shape().oval(i, 23, 1.6, 2.6), R.orange); } }
  if (id === 'jetpack') for (const i of side ? [x - 4] : [-2, 20]) { p.fill(shape().poly([i, y ? y + 10 : 35], [i + 6, y ? y + 10 : 35], [i + 3.5, (y || 25) + 18 + (f || 0)], [i + 2.5, (y || 25) + 18 + (f || 0)]), R.orange); p.rect(R.gold[0], i + 2, (y || 25) + 11, 2, 3); p.fill(shape().oval(i + 2.5, (y || 25) + 3.5, 3, 6.4).rect(i, (y || 25) + 3, 6, 7), R.steel); p.fill(shape().oval(i + 2.5, (y || 25) + 1, 3, 4).keep((a, b) => b < (y || 25) + 2), R.red); p.rect(R.steel[3], i, (y || 25) + 8, 6, 1); }
  if (id === 'wings') for (const m of side ? [-1] : [-1, 1]) {
    const bx = side ? x + (pose === 'run' ? 6 : 2) : m < 0 ? 5 : 18; const by = side ? y + 4 : 28; const up = side ? -f * 1.5 : 0; const q = (a, b) => [bx + a * m, by + b + (a > 5 ? -up : 0)];
    const s = shape().poly(q(0, -2), q(5, -9), q(10, -12), q(14, -10), q(15, -3), q(12, -4), q(10, 2), q(7, 0), q(4, 5), q(0, 4)); p.fill(s, R.leaf);
    for (let i = 0; i < 9; i += 1) { const a = q(3 + i, Math.round(-3 - i * 0.75)); if (s.has(...a.map(Math.round))) p.dot(R.leaf[3], ...a.map(Math.round)); const b = q(3 + i, Math.round(-1 - i * 0.15)); if (s.has(...b.map(Math.round))) p.dot(R.gold[1], ...b.map(Math.round)); }
  }
  if (id === 'board') {
    if (side) { for (const j of [y - 1, y + 13]) p.fill(shape().oval(x - 5, j + 1.5, 2, 2), R.orange); p.fill(shape().oval(x - 1, y + 6, 2.6, 12).keep(() => true), R.gold); } else { const s = shape().poly([-5, 18], [-1, 16], [27, 38], [28, 42], [24, 43], [-5, 22]); for (const [a, b] of [[-1, 24], [22, 43]]) p.fill(shape().oval(a, b, 2.2, 2.2), R.sky); p.fill(s, R.gold); }
  }
}
export function drawStrap(p, id, pose) {
  const side = pose !== 'front'; const [x, y] = SPOT[pose] || [];
  const line = (c, a, b, n, dx) => { for (let i = 0; i < n; i += 1) p.rect(c, Math.round(a + dx * i), b + i, 2, 1); };
  if (id === 'cape') { if (side) p.rect(R.gold[1], x + 4, y - 1, 5, 2); else { p.fill(shape().rect(6, 24, 12, 2), R.red); p.fill(shape().oval(11.5, 25, 1.8, 1.8), R.gold); } }
  if (id === 'bag') { if (side) line(R.brown[1], x + 5, y + 1, 7, -0.2); else { line(R.brown[1], 5, 25, 10, 0); line(R.brown[1], 17, 25, 10, 0); } }
  if (id === 'jetpack') { if (side) line(INK, x + 5, y + 1, 6, -0.2); else { line(INK, 5, 25, 9, 0); line(INK, 17, 25, 9, 0); p.rect(R.gold[1], 5, 29, 2, 2); p.rect(R.gold[1], 17, 29, 2, 2); } }
  if (id === 'board') { if (side) line(R.brown[1], x + 4, y + 1, 7, 0.7); else line(R.brown[1], 17, 25, 11, -1.05); }
}
