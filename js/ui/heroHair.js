// 머리 모양 다섯 가지 (짧은 머리는 heroParts.js의 그림을 쓴다). 얼굴 자리: 앞모습 가운데 x=11.5, 옆모습은 오른쪽을 본다.
import { shape, mix } from './heroDraw.js';
const skull = (grow = 0) => shape().oval(11.5, 11, 11.9 + grow, 11.4 + grow);
const strands = (p, r, list) => { for (const [x, y, dx, n] of list) for (let i = 0; i < n; i += 1) if (p.at(Math.round(x + dx * i), y + i)) p.dot(r, Math.round(x + dx * i), y + i); };
export function drawHair(p, id, r, side) {
  if (id === 'spiky') {
    const s = skull().keep((x, y) => (side ? y <= 8 || (x <= 9 && y <= 17) : y <= 7 || ((x <= 1 || x >= 22) && y <= 12)));
    if (side) s.poly([1, 7], [-3, 1], [6, 2]).poly([4, 4], [2, -4], [11, 1]).poly([9, 3], [10, -6], [16, 2]).poly([14, 3], [18, -4], [20, 4]).poly([18, 5], [24, 0], [23, 8]).poly([2, 11], [-4, 8], [2, 5]).poly([3, 17], [-3, 14], [1, 9]).poly([10, 8], [11, 13], [14, 8]).poly([14, 8], [16, 12], [19, 8]).poly([19, 8], [22, 11], [23, 7]).poly([1, 15], [3, 21], [9, 15]);
    else s.poly([1, 8], [-3, 2], [6, 3]).poly([3, 4], [3, -4], [11, 1]).poly([8, 2], [11, -6], [15, 2]).poly([13, 1], [20, -4], [21, 5]).poly([18, 3], [26, 2], [23, 9]).poly([0, 12], [-3, 8], [2, 6]).poly([23, 12], [26, 8], [21, 6]).poly([2, 7], [5, 12], [8, 7]).poly([7, 7], [11, 13], [14, 7]).poly([13, 7], [16, 11], [18, 7]).poly([17, 7], [20, 12], [22, 7]);
    p.fill(s, r, { line: false });
    strands(p, r[2], side ? [[5, 2, 0.5, 4], [11, 1, 0.3, 5], [17, 1, -0.2, 4], [3, 9, 0.6, 5]] : [[5, 1, 0.5, 4], [11, 0, 0.1, 5], [17, 1, -0.4, 4]]);
    strands(p, r[0], side ? [[7, 1, 0.5, 5], [13, 2, 0.3, 4]] : [[6, 1, 0.5, 5], [13, 0, 0.1, 4]]);
  }
  if (id === 'bowl') {
    const s = skull(0.6).keep((x, y) => (side ? y <= 9 || (y <= 10 && x < 20) || (x <= 11 && y <= 16) : y <= 10 || ((x <= 2 || x >= 21) && y <= 15)));
    if (!side) s.rect(0, 9, 3, 7).rect(21, 9, 3, 7).keep((x) => x >= 0 && x <= 23); else s.keep((x) => x >= 0 && x <= 23);
    p.fill(s, r, { line: false });
    for (const [x, y] of s.c.values()) { const d = ((x - 11.5) / 12) ** 2; const b = Math.round(5.6 - 2.6 * d); if (y === b && Math.abs(x - 11.5) < 9 && x % 5 !== 3) p.dot(r[0], x, y); if (y === b + 1 && Math.abs(x - 9) < 5) p.dot(r[0], x, y); }
    strands(p, r[2], (side ? [3, 7, 12, 16, 20] : [3, 6, 9, 13, 16, 20]).map((x) => [x, 8, 0, 3])); if (side) strands(p, r[2], [[2, 12, 0, 4], [5, 12, 0, 4], [8, 12, 0, 4]]);
  }
  if (id === 'curly') {
    const c = side ? [[3, 17, 3.4], [0.5, 13, 3.8], [7, 14, 3.4], [-0.5, 8, 4], [5, 9, 4], [21, 5, 3.6], [2, 3, 4], [16, 8, 3.2], [11, 8, 3.6], [18, 1.5, 4], [7, 0, 4], [12.5, -1.5, 4.2], [10, 4, 3.6], [16, 4.5, 3.4], [21, 8, 2.6]]
      : [[-0.5, 13, 3.4], [23.5, 13, 3.4], [-1, 8, 3.9], [24, 8, 3.9], [2, 3, 4], [21, 3, 4], [4, 8, 3.2], [19, 8, 3.2], [6.5, 0, 4], [16.5, 0, 4], [11.5, -1.6, 4.2], [7, 5, 3.6], [15, 5, 3.6], [11.5, 7.6, 3.2]];
    const all = shape(); for (const [x, y, n] of c) all.oval(x, y, n, n); for (let y = 0; y < 8; y += 1) for (let x = 2; x < 22; x += 1) all.add(x, y); p.fill(all, r[2], { line: false });
    for (const [x, y, n] of c) p.ball(x, y, n, n, [r[0], r[1], r[2], r[2]], { line: false });
    for (const [x, y, n] of c) for (let a = 0.2; a < 2; a += 0.25) { const X = Math.round(x + Math.cos(a) * n * 0.95); const Y = Math.round(y + Math.sin(a) * n * 0.95); if (all.has(X, Y)) p.dot(r[3], X, Y); }
  }
  if (id === 'buzz' || id === 'mohawk') {
    const thin = id === 'mohawk' ? [r[1], r[2], r[3], r[3]].map((c) => mix(c, '#f4b48c', 0.38)) : [r[0], r[1], r[2], r[2]].map((c) => mix(c, '#f4b48c', 0.12));
    const s = skull(-0.2).keep((x, y) => (side ? y <= 6 || (x <= 13 && y <= 8) || (x <= 9 && y <= 12) || (x <= 5 && y <= 17) : y <= 6 || ((x <= 3 || x >= 20) && y <= 8) || ((x <= 1 || x >= 22) && y <= 11)));
    p.fill(s, thin[1], { line: false });
    for (const [x, y] of s.c.values()) { if (!s.has(x, y + 1) && y > 3) p.dot(thin[2], x, y); else if ((x + y * 3) % 7 === 0) p.dot(thin[2], x, y); else if (y > 1 && y < 5 && x > 4 && x < 10 && (x + y) % 2) p.dot(thin[0], x, y); }
  }
  if (id === 'mohawk') {
    const s = shape();
    if (side) s.poly([20, 7], [21, 1], [17, 2], [16, -5], [12, -1], [8, -6], [6, 0], [0, -4], [1, 3], [-4, 3], [-1, 8], [-4, 11], [1, 13], [3, 9], [7, 5], [14, 4]);
    else s.poly([7, 7], [5, -1], [9, 0], [8, -5], [12, -2], [15, -6], [15, 0], [19, -2], [17, 7], [14, 10], [12, 8], [10, 10]);
    p.fill(s, r);
    strands(p, r[2], side ? [[8, -2, 0.2, 5], [14, -2, 0, 5], [2, 0, 0.5, 5]] : [[9, 0, 0.2, 7], [15, 0, -0.2, 7]]); strands(p, r[0], side ? [[10, -1, 0.1, 4]] : [[11, 0, 0, 6]]);
  }
}
