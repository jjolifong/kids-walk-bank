// 폰 시간 배터리 그림: 왼쪽에 휴대폰, 오른쪽에 5칸 배터리
import { h } from './dom.js';
import { art } from './art.js';
import { DEFAULTS } from '../core/defaults.js';

// count: 찬 칸 수, fresh: 방금 찬 칸을 반짝이게
export function batteryRow(count, { big = false, fresh = false } = {}) {
  const size = DEFAULTS.phone.cells;
  return h('div', { class: `battery-row${big ? ' big' : ''}`, role: 'img', 'aria-label': `폰 배터리 ${size}칸 중 ${count}칸` },
    art('phone', 0, 'phone'),
    h('div', { class: 'battery' }, Array.from({ length: size }, (_, i) => h('i', { class: i < count ? (fresh && i === count - 1 ? 'on fresh' : 'on') : '' }))));
}
