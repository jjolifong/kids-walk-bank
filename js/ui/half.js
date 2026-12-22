// 협동 보상 반쪽 그림: 이모지를 왼쪽/오른쪽 절반만 보여 준다
import { h } from './dom.js';

export const SIDE_LABEL = { left: '왼쪽', right: '오른쪽' };

export function halfIcon(side, { big = false } = {}) {
  return h('span', { class: `half ${side}${big ? ' big' : ''}`, role: 'img', 'aria-label': `${SIDE_LABEL[side]} 반쪽` }, h('i', {}, '🍗'));
}

// 찾은 주 표시: "12/20 주"
export function weekLabel(ms) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} 주`;
}
