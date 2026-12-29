// 랜덤박스: 황금열쇠 하나로 한 판 (순수 함수, 계획서 4.3)
// claw: { keys: [{ id, ts, sim? }], misses, items: [{ id, ts, sim? }], prize: null | { kind: 'item', id } | { kind: 'char', charId } | { kind: 'phone', minutes } }
// 잡는 것은 멈춘 자리로만 정해지고, 상자에는 꾸미기 상품(아직 없는 것만)·희귀나 전설 친구·폰 시간 쿠폰이 들어 있다.
// 열쇠는 집게를 내리는 순간에 쓰고 결과도 그때 저장한다. 앱이 꺼져도 열쇠를 잃거나 두 번 받지 않는다.
import { DEFAULTS } from './defaults.js';
import { PRIZES } from './look.js';
import { rollCharacter } from './spawn.js';
import { addCoupon } from './phoneTime.js';

const C = DEFAULTS.claw;
export const emptyClaw = () => ({ keys: [], misses: 0, items: [], prize: null });
export const addKey = (claw, { id, ts, sim = false }) => (claw.keys.some((k) => k.id === id) ? claw : { ...claw, keys: [...claw.keys, { id, ts, ...(sim ? { sim: true } : {}) }] });
export const missingPrizes = (claw) => PRIZES.filter((p) => !claw.items.some((x) => x.id === p.id));

// 이번 판의 도움: 한 번 꽝이면 안내선, 두 번 연속이면 자석(가장 가까운 상자를 꼭 잡는다)
export const assist = (claw) => ({ guide: claw.misses >= C.guideAfter, magnet: claw.misses >= C.magnetAfter });

// 상자를 겹치지 않게 흩어 놓는다. 출발점과 구멍이 있는 왼쪽 아래는 비운다.
export function layoutBoxes(rng, n = C.boxes) {
  const out = []; const { minX, maxX, minY, maxY } = C.area;
  for (let gap = C.boxGap; out.length < n; gap *= 0.9) {
    for (let t = 0; t < 400 && out.length < n; t += 1) {
      const b = { x: Math.round(minX + rng() * (maxX - minX)), y: Math.round(minY + rng() * (maxY - minY)) };
      if (out.every((o) => Math.hypot(o.x - b.x, o.y - b.y) >= gap)) out.push(b);
    }
  }
  return out;
}

// 집게를 내린 자리에서 잡히는 상자. 빗나가면 어느 쪽으로 얼마나 모자랐는지(dx: 오른쪽, dy: 위쪽이 +)도 준다.
export function aim(boxes, x, y, magnet = false) {
  let index = -1; let best = Infinity;
  boxes.forEach((b, i) => { const d = Math.hypot(b.x - x, b.y - y); if (d < best) { best = d; index = i; } });
  const b = boxes[index];
  return { index, hit: magnet || best <= C.catchRadius, dx: b.x - x, dy: y - b.y };
}

const pick = (rng, list) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
// 폰 시간 보상을 꺼 두면 그 몫은 꾸미기 상품으로, 상품을 다 모았으면 상품 몫은 친구로 간다.
function rollPrize(rng, claw, pool, phoneOn) {
  const left = missingPrizes(claw); const r = rng();
  if (phoneOn && r < C.prizeShare.phone) return { kind: 'phone', minutes: pick(rng, C.phoneMinutes) };
  if (left.length && r < C.prizeShare.phone + C.prizeShare.item) return { kind: 'item', id: pick(rng, left).id };
  return { kind: 'char', charId: rollCharacter(rng, pool, C.friendChances).id };
}

// 집게를 내렸다: 열쇠 하나를 쓰고, 잡았으면 상품을 정해 둔다(상자는 openPrize에서 연다).
export function playRound(claw, hit, { rng, pool, phoneOn = true }) {
  if (!claw.keys.length) throw new Error('no key');
  if (claw.prize) throw new Error('prize waiting');
  const [key, ...keys] = claw.keys;
  if (!hit) return { ...claw, keys, misses: claw.misses + 1 };
  return { ...claw, keys, misses: 0, prize: { ...rollPrize(rng, claw, pool, phoneOn), ...(key.sim ? { sim: true } : {}) } };
}

// 상자를 다 열었다: 아이템은 보관함으로, 친구는 도감으로, 쿠폰은 폰 시간으로
export function openPrize(profile, nowMs) {
  const { prize } = profile.claw;
  if (!prize) return profile;
  const claw = { ...profile.claw, prize: null };
  if (prize.kind === 'char') return { ...profile, claw, collection: { ...profile.collection, [prize.charId]: (profile.collection[prize.charId] || 0) + 1 } };
  if (prize.kind === 'phone') return { ...profile, claw, phone: addCoupon(profile.phone, { id: `r${nowMs}`, ts: nowMs, minutes: prize.minutes, sim: !!prize.sim }) };
  if (claw.items.some((x) => x.id === prize.id)) return { ...profile, claw };
  return { ...profile, claw: { ...claw, items: [...claw.items, { id: prize.id, ts: nowMs, ...(prize.sim ? { sim: true } : {}) }] } };
}

export const clearSimClaw = (claw) => ({
  ...claw, keys: claw.keys.filter((k) => !k.sim), items: claw.items.filter((x) => !x.sim), prize: claw.prize?.sim ? null : claw.prize,
});

// 꽝일 때의 도움말: 맞은 쪽을 먼저 칭찬하고, 모자란 쪽을 알려 준다
export function missHint({ dx, dy }) {
  const ok = C.catchRadius * 0.7; const more = (d) => (d > 0 ? '조금 더' : '조금 덜');
  if (Math.abs(dx) <= ok) return `오른쪽은 딱! 위로 ${more(dy)}!`;
  if (Math.abs(dy) <= ok) return `위로는 딱! 오른쪽으로 ${more(dx)}!`;
  return `오른쪽 ${more(dx)}, 위로 ${more(dy)}!`;
}
