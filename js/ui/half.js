// 협동 보상 반쪽 그림: 찾은 절반은 그대로, 형제가 찾을 절반은 그림자로 보여 준다
import { h } from './dom.js';
import { art } from './art.js';

export const SIDE_LABEL = { left: '왼쪽', right: '오른쪽' };

export function halfIcon(side, { big = false } = {}) {
  return h('span', { class: `half ${side}${big ? ' big' : ''}`, role: 'img', 'aria-label': `${SIDE_LABEL[side]} 반쪽` }, art('chicken', 0, 'ghost'), art('chicken'));
}

// 찾은 주 표시: "12/20 주"
export function weekLabel(ms) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} 주`;
}
