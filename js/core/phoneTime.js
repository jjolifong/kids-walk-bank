// 폰 시간 보상: 목표를 다 걸은 날마다 배터리가 한 칸 차고, 가득 차면 쿠폰 한 장이 된다 (순수 함수, 계획서 5.7)
// phone: { cells: [{ runId, ts, sim? }], coupons: [{ id, ts, minutes, usedAt, cells, sim? }] }
// 앱은 폰 사용 시간을 재거나 늘리지 못한다. 쿠폰을 보고 부모가 직접 시간을 준다.
import { DEFAULTS } from './defaults.js';
import { dateKey } from './state.js';

const SIZE = DEFAULTS.phone.cells;
export const emptyPhone = () => ({ cells: [], coupons: [] });

// 다 찬 칸은 쿠폰으로 바꾼다. 시간(분)은 채운 순간의 설정으로 정해져 나중에 바뀌지 않는다.
function mint(phone, minutes) {
  let { cells, coupons } = phone;
  while (cells.length >= SIZE) {
    const used = cells.slice(0, SIZE); const last = used.at(-1);
    coupons = [...coupons, { id: `p${last.runId}`, ts: last.ts, minutes, usedAt: null, cells: used, ...(used.some((c) => c.sim) ? { sim: true } : {}) }];
    cells = cells.slice(SIZE);
  }
  return { cells, coupons };
}

const allCells = (phone) => [...phone.coupons.flatMap((c) => c.cells), ...phone.cells];

// 하루에 한 칸. 하루 미션 횟수를 늘려도, 같은 미션(runId)이 다시 와도 더 채우지 않는다. 시뮬레이션은 시험할 수 있게 여러 칸을 채운다.
export function addCell(phone, { runId, ts, sim = false }, minutes) {
  if (chargeFrom(phone, runId)) return phone;
  if (!sim && allCells(phone).some((c) => !c.sim && dateKey(c.ts) === dateKey(ts))) return phone;
  return mint({ ...phone, cells: [...phone.cells, { runId, ts, ...(sim ? { sim: true } : {}) }] }, minutes);
}

// 그 미션으로 채운 결과: { count: 몇 번째 칸, coupon: 그때 완성된 쿠폰 | null }. 채운 적이 없으면 null.
export function chargeFrom(phone, runId) {
  const i = phone.cells.findIndex((c) => c.runId === runId);
  if (i >= 0) return { count: i + 1, coupon: null };
  for (const coupon of phone.coupons) {
    const k = coupon.cells.findIndex((c) => c.runId === runId);
    if (k >= 0) return { count: k + 1, coupon: k === SIZE - 1 ? coupon : null };
  }
  return null;
}

// 랜덤박스에서 나온 쿠폰. 배터리 칸과는 상관없다.
export const addCoupon = (phone, { id, ts, minutes, sim = false }) => (phone.coupons.some((c) => c.id === id) ? phone
  : { ...phone, coupons: [...phone.coupons, { id, ts, minutes, usedAt: null, cells: [], ...(sim ? { sim: true } : {}) }] });

export const unusedCoupons = (phone) => phone.coupons.filter((c) => !c.usedAt);
export const useCoupon = (phone, id, nowMs) => ({ ...phone, coupons: phone.coupons.map((c) => (c.id === id && !c.usedAt ? { ...c, usedAt: nowMs } : c)) });

// 배터리 비우기: 부모가 보상을 이미 주었을 때 0칸부터 다시 시작한다. 모아 둔 쿠폰은 그대로 둔다.
// 비운 칸은 이미 쓴 쿠폰으로 남겨서, 비운 날 한 번 더 걸어도 하루 한 칸을 지킨다. 시험용 칸은 그냥 버린다.
export function resetCells(phone, nowMs, minutes) {
  const cells = phone.cells.filter((c) => !c.sim);
  return { ...phone, cells: [], coupons: cells.length ? [...phone.coupons, { id: `r${nowMs}`, ts: nowMs, minutes, usedAt: nowMs, cells }] : phone.coupons };
}

// 시뮬레이션 칸을 지운다. 시험으로 완성된 쿠폰에 섞인 진짜 칸은 배터리로 돌려준다.
export function clearSimPhone(phone, minutes = DEFAULTS.phone.minutes) {
  const back = phone.coupons.filter((c) => c.sim).flatMap((c) => c.cells);
  return mint({ cells: [...back, ...phone.cells].filter((c) => !c.sim), coupons: phone.coupons.filter((c) => !c.sim) }, minutes);
}
