// 옷 아홉 가지. 별 티셔츠 몸 그림(다섯 자세)의 점을 자리별로 나눠 다시 칠하므로 자세가 그대로 이어진다.
import { PARTS } from './heroParts.js';
import { INK, R, shape } from './heroDraw.js';
const LV = { A: 1, S: 1, P: 1, O: 1, W: 1, Y: 1, a: 2, s: 2, b: 2, p: 2, o: 2, w: 2, q: 3, d: 3, R: 3 };
// 손이 있는 자리 [x, y, 반지름]
const HAND = { front: [[2, 36, 3.2], [22, 36, 3.2]], walk: [[1, 33, 3.4], [25, 32, 3.4]], pass: [[11, 37, 3]], run: [[-4, 30, 3], [25, 24, 4]], tuck: [[20, 26, 3.4], [3, 28, 1.6]] };
const WAIST = { front: 36, walk: 35, pass: 35, run: 34, tuck: 34 };
function cells(pose) {
  const b = PARTS[`body_tee_${pose}`]; const out = [];
  b.rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return; const x = b.x + i; const y = b.y + j; let z = 'ink';
    if ('AaqY'.includes(c) && y < WAIST[pose] + 6) z = 'shirt'; else if ('Pp'.includes(c)) z = 'pants';
    else if ('Ssdb'.includes(c)) z = y < 25 && x > 5 && x < 19 ? 'neck' : HAND[pose].some(([hx, hy, n]) => (x - hx) ** 2 + (y - hy) ** 2 <= n * n) ? 'hand' : y <= WAIST[pose] + 3 && !(pose === 'run' && y > 33) ? 'arm' : 'leg';
    else if ('OoWwLR'.includes(c)) z = 'Ww'.includes(c) ? 'sole' : 'shoe';
    out.push({ x, y, c, z, lv: LV[c] || 1 });
  }));
  return out;
}
const memo = {}; const of = (pose) => (memo[pose] ||= cells(pose));
export function drawBody(p, id, A, pose, colorId) {
  const all = of(pose); const front = pose === 'front';
  const z = { shirt: A, neck: R.skin, arm: R.skin, hand: R.skin, pants: R.jean, leg: R.skin, shoe: R.orange, sole: R.white };
  const long = (m) => { z.pants = m; z.leg = m; };
  if (id === 'hoodie') { z.arm = A; long(R.slate); }
  if (id === 'stripe') long(R.jean);
  if (id === 'overall') { z.shirt = R.white; long(A); }
  if (id === 'soccer') { z.pants = R.white; z.shoe = R.dark; z.leg = R.skin; }
  if (id === 'dino') { z.arm = A; long(A); z.shoe = A; z.sole = R.cream; }
  if (id === 'hero') { z.arm = A; long(A); z.hand = R.white; z.shoe = R.white; z.sole = [A[2], A[2], A[3], A[3]]; }
  if (id === 'robot') { z.shirt = R.steel; z.arm = R.steel; long(R.steel); z.hand = [A[1], A[2], A[3], A[3]]; z.shoe = A; z.sole = [A[2], A[3], A[3], A[3]]; }
  if (id === 'armor') { z.shirt = R.steel; z.arm = R.slate; long(R.slate); z.hand = R.steel; z.shoe = R.steel; z.sole = [R.steel[2], R.steel[2], R.steel[3], R.steel[3]]; }
  if (id === 'dino') tail(p, A, pose);
  for (const { x, y, z: k, lv } of all) p.dot(k === 'ink' ? INK : z[k][lv], x, y);
  // 줄마다 웃옷의 왼쪽 끝과 오른쪽 끝
  const shirt = all.filter((q) => q.z === 'shirt'); const rows = {};
  for (const q of shirt) { const r = (rows[q.y] ||= { y: q.y, l: 99, r: -99 }); r.l = Math.min(r.l, q.x); r.r = Math.max(r.r, q.x); }
  const cap = { front: 99, walk: 17, pass: 99, run: 14, tuck: 11 }[pose]; for (const r of Object.values(rows)) r.r = Math.min(r.r, cap);   // 팔이 아닌 가슴 끝
  const ys = Object.keys(rows).map(Number).sort((a, b) => a - b); const top = ys[0]; const bot = WAIST[pose] - 1;
  const paint = (f) => { for (const q of shirt) { const c = f(q); if (c) p.dot(c, q.x, q.y); } };
  const low = (n) => (q) => q.y > Math.max(...shirt.filter((s) => s.x === q.x).map((s) => s.y)) - n;
  if (id !== 'tee') paint((q) => (q.c === 'Y' ? z.shirt[1] : null));
  else paint((q) => (q.c === 'Y' ? (colorId === 'yellow' ? '#fefdfc' : '#fcda4d') : null));
  if (id === 'hoodie') {
    if (front) { const h = shape().poly([4, 22], [20, 22], [17, 27], [12, 26], [7, 27]); for (const [x, y] of h.c.values()) if (p.at(x, y) && p.at(x, y) !== INK && y >= 24) p.dot(A[y === 24 ? 1 : 2], x, y); p.rect('#fefdfc', 9, 26, 1, 4); p.rect('#fefdfc', 14, 26, 1, 4); p.rect(A[3], 8, 32, 8, 1); p.rect(A[2], 7, 33, 10, 2); p.dot(A[3], 7, 33); p.dot(A[3], 16, 33); }
    else { const r = rows[top + 1]; const s = shape().oval(r.l + 1.5, top + 0.5, 4.6, 2.1); p.fill(s, [A[1], A[2], A[2], A[3]]); paint((q) => (q.y >= bot - 2 && q.y < bot && q.x > rows[q.y].r - 5 ? A[2] : null)); }
  }
  if (id === 'stripe') paint((q) => ((q.y - top) % 4 < 2 && q.y > top ? R.white[q.lv] : null));
  if (id === 'overall') {
    if (front) { p.fill(shape().rect(7, 28, 10, 8), A); p.rect(A[2], 7, 24, 2, 4); p.rect(A[2], 15, 24, 2, 4); p.rect(R.gold[1], 7, 28, 2, 2); p.rect(R.gold[1], 15, 28, 2, 2); p.rect(A[3], 9, 31, 6, 1); p.rect(A[2], 9, 32, 6, 2); }
    else { paint((q) => (q.y > top + 5 && q.c !== 'q' && q.x > rows[q.y].r - 7 && q.x <= rows[q.y].r ? A[q.lv] : null)); paint((q) => (q.y <= top + 5 && q.y > top && (q.x === rows[q.y].r - 3 || q.x === rows[q.y].r - 2) ? A[2] : null)); const r = rows[top + 5]; p.rect(R.gold[1], r.r - 3, top + 5, 2, 2); }
  }
  if (id === 'soccer') {
    paint((q) => (q.c === 'q' && q.y > top + 2 ? R.white[2] : null));
    const legs = all.filter((q) => q.z === 'leg'); for (const q of legs) { const lowY = front ? 41 : null; if (front ? q.y >= lowY : all.some((s) => s.z === 'shoe' && Math.abs(s.x - q.x) <= 3 && Math.abs(s.y - q.y) <= 4)) p.dot(A[q.lv], q.x, q.y); }
    if (front) { p.rect('#fefdfc', 8, 28, 2, 6); p.rect('#fefdfc', 7, 29, 1, 1); p.rect('#fefdfc', 12, 28, 4, 6); p.rect(A[1], 13, 29, 2, 4); p.rect('#fefdfc', 8, 25, 8, 1); }
    else paint((q) => (q.x === rows[q.y].r - 1 && q.y > top + 2 ? R.white[1] : null));
  }
  if (id === 'dino' || id === 'hero' || id === 'robot' || id === 'armor') {
    if (id === 'dino') { if (front) { const s = shape().oval(11.5, 31, 5.4, 6.4).keep((x, y) => y >= 26 && y < 37); p.fill(s, R.cream, { line: false }); for (const y of [28, 31, 34]) p.rect(R.cream[3], 8, y, 8, 1); } else paint((q) => (q.x > rows[q.y].r - 4 && q.x <= rows[q.y].r && q.y > top + 1 && q.c !== 'q' ? R.cream[(q.y - top) % 3 === 0 ? 3 : 1] : null)); }
    if (id === 'hero') { if (front) { p.fill(shape().poly([6, 25], [9, 25], [11.5, 29], [14.5, 25], [18, 25], [12.5, 34], [11, 34]), R.white, { line: false }); } else paint((q) => (q.y > top && q.y < top + 6 && q.x > rows[q.y].r - (6 - (q.y - top)) ? R.white[1] : null)); }
    if (id === 'robot') { if (front) { p.fill(shape().rect(7, 26, 10, 7), R.dark); p.rect('#5fe07a', 9, 28, 2, 2); p.rect('#5fe07a', 13, 28, 2, 2); p.rect('#5fe07a', 10, 31, 4, 1); p.fill(shape().oval(3.5, 27, 2.8, 2.8), A); p.fill(shape().oval(19.5, 27, 2.8, 2.8), A); } else { paint((q) => (q.x > rows[q.y].r - 4 && q.x <= rows[q.y].r && q.y > top + 2 && q.y < bot - 2 && q.c !== 'q' ? (q.y === top + 4 && q.x === rows[q.y].r - 1 ? '#5fe07a' : R.dark[1]) : null)); } }
    if (id === 'armor') { if (front) { p.fill(shape().rect(9, 25, 6, 11), A); p.fill(shape().poly([12, 26.5], [15, 30], [12, 34], [9, 30]), R.gold, { line: false }); p.fill(shape().oval(3.8, 26.5, 3.3, 2.8), R.steel); p.fill(shape().oval(19.2, 26.5, 3.3, 2.8), R.steel); } else paint((q) => (q.x > rows[q.y].r - 4 && q.x <= rows[q.y].r && q.y > top + 1 && q.c !== 'q' ? A[q.lv] : null)); }
    const belt = { hero: R.gold, robot: [R.steel[2], R.steel[2], R.steel[3], R.steel[3]], armor: R.gold }[id];
    if (belt) { if (front) p.rect(belt[1], 6, 35, 12, 1); else { const b = low(1); paint((q) => (q.y >= bot - 2 && b(q) ? belt[1] : null)); } if (id === 'hero' && front) p.rect(R.gold[2], 10, 35, 4, 1); }
    if (id === 'robot' || id === 'armor') for (const q of all) if (q.z === 'leg' && (front ? q.y === 40 : (q.x + q.y) % 5 === 0)) p.dot((id === 'robot' ? R.steel : R.slate)[3], q.x, q.y);
    if (!front && (id === 'robot' || id === 'armor')) { const s = { walk: [9, 26], pass: [9.5, 26], run: [3.5, 25.5], tuck: [5.5, 27] }[pose]; p.fill(shape().oval(s[0], s[1], 3, 2.8), id === 'robot' ? A : R.steel); }
  }
}
function tail(p, A, pose) {
  const [x, y] = { front: [17, 36], walk: [8, 34], pass: [8, 34], run: [6, 35], tuck: [6, 34] }[pose]; const m = pose === 'front' ? 1 : -1; const lift = { run: 3, tuck: 1 }[pose] || 0;
  const s = shape().poly([x, y - 5], [x + 5 * m, y - 2], [x + 8 * m, y - 4 - lift], [x + 10 * m, y - 10 - lift], [x + 12 * m, y - 5 - lift], [x + 10 * m, y + 1 - lift], [x + 5 * m, y + 4], [x, y + 4]);
  const k = shape(); for (const [i, j] of [[4, -3], [7, -5 - lift]]) k.poly([x + i * m - 2, y + j + 2], [x + i * m, y + j - 2], [x + i * m + 2, y + j + 2]);
  p.fill(k, R.gold); p.fill(s, A);
}
