// 점판에 모양을 찍는 도구와 명암 규칙 (순수 함수)
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
export const INK = '#1d2b3a';
// 명암 네 단계: [밝음, 기본, 그늘, 짙은 그늘]
export const ramp = (main, shade) => [mix(main, '#ffffff', 0.32), main, mix(main, shade, 0.5), mix(main, shade, 0.95)];
export const R = { gold: ['#fff0a8', '#fcd33d', '#e3a51c', '#b97a0a'], orange: ['#ffa262', '#fd732c', '#e45128', '#a83032'], red: ['#ff8a74', '#ec4a38', '#c4302b', '#8e2026'], steel: ['#f4f8fc', '#d3dce8', '#a9b7c9', '#7d8da3'],
  white: ['#ffffff', '#fefdfc', '#d5dae6', '#aab4c6'], sky: ['#b4e8fc', '#5bc4f5', '#3596d3', '#1f6ea8'], leaf: ['#a5e88f', '#5fcb62', '#36a04c', '#1a7434'], plum: ['#cdb8fa', '#a98bea', '#8466c8', '#5f45a0'], brown: ['#b98550', '#94602f', '#74471f', '#553114'],
  jean: ['#5b97cc', '#2c70ad', '#254980', '#1b3763'], slate: ['#7d90a4', '#566a7e', '#42536a', '#2f3e52'], dark: ['#5c6b80', '#3b495c', '#2a3647', '#1d2b3a'], cream: ['#fffbe8', '#fff0c4', '#efd592', '#d3b064'], skin: ['#ffe6cb', '#fed5ad', '#f49b7e', '#c86e4e'] };
export const board = (W, H) => Array.from({ length: H }, () => Array(W).fill(null));
const key = (x, y) => `${x},${y}`;
export class Shape {
  constructor() { this.c = new Map(); }
  has(x, y) { return this.c.has(key(x, y)); }
  add(x, y) { this.c.set(key(x, y), [x, y]); return this; }
  del(x, y) { this.c.delete(key(x, y)); return this; }
  rect(x, y, w, h) { for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) this.add(x + i, y + j); return this; }
  oval(cx, cy, rx, ry) { for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.add(x, y); return this; }
  poly(...p) {
    const ys = p.map((q) => q[1]); const xs = p.map((q) => q[0]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y += 1) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x += 1) {
      let on = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) { const [ax, ay] = p[i]; const [bx, by] = p[j]; const Y = y + 0.01; if ((ay > Y) !== (by > Y) && x < ((bx - ax) * (Y - ay)) / (by - ay) + ax) on = !on; }
      if (on) this.add(x, y);
    }
    return this;
  }
  keep(f) { for (const [k, [x, y]] of this.c) if (!f(x, y)) this.c.delete(k); return this; }
  join(s) { for (const [x, y] of s.c.values()) this.add(x, y); return this; }
  minus(s) { for (const k of s.c.keys()) this.c.delete(k); return this; }
  // 왼쪽 위에서 빛이 온다: 위쪽 가장자리는 밝게, 아래쪽과 오른쪽 가장자리는 어둡게
  tone(x, y) { if (!this.has(x, y + 1)) return 3; if (!this.has(x + 1, y + 1) || !this.has(x, y + 2) || !this.has(x + 1, y)) return 2; if ((!this.has(x - 1, y - 1) || !this.has(x, y - 2)) && this.has(x - 1, y)) return 0; return 1; }
}
export const shape = () => new Shape();
export function pen(px, ox, oy) {
  const dot = (c, x, y) => { const row = px[y + oy]; if (row && x + ox >= 0 && x + ox < row.length) row[x + ox] = c; };
  const at = (x, y) => px[y + oy]?.[x + ox] ?? null;
  return { dot, at,
    rect: (c, x, y, w = 1, h = 1) => { for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) dot(c, x + i, y + j); },
    // 모양을 명암과 함께 찍는다. line이면 이미 그려진 것과 맞닿는 곳에 진한 선을 넣는다.
    fill(s, r, { line = true, flat = false } = {}) {
      if (line) for (const [x, y] of s.c.values()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!s.has(x + a, y + b) && at(x + a, y + b)) dot(INK, x + a, y + b);
      for (const [x, y] of s.c.values()) dot(Array.isArray(r) ? r[flat ? 1 : s.tone(x, y)] : r, x, y);
    },
    ball(cx, cy, rx, ry, r, opt) { const s = shape().oval(cx, cy, rx, ry); this.fill(s, r[1], opt); for (const [x, y] of s.c.values()) { const u = (x - cx) / rx; const v = (y - cy) / ry; const t = u * 0.55 + v * 0.83; dot(r[t > 0.62 ? 3 : t > 0.25 ? 2 : (u + 0.35) ** 2 + (v + 0.4) ** 2 < 0.12 ? 0 : 1], x, y); } },
  };
}
