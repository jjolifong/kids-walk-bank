// 아주 작은 DOM 헬퍼. h('button', { class: 'primary', onclick: fn }, '글자')
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.append(c.nodeType ? c : document.createTextNode(String(c)));
  };
  children.forEach(add);
  return el;
}

// 거짓 값(false·null)이 화면에 글자로 찍히지 않게 걸러서 넣는다. root.append/replaceChildren을 직접 쓰지 말 것.
const clean = (children) => children.flat(Infinity).filter((c) => c != null && c !== false);
export const push = (root, ...children) => root.append(...clean(children));
export const show = (root, ...children) => root.replaceChildren(...clean(children));

export const won = (n) => `${n.toLocaleString('ko-KR')}원`;
export const mmss = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
export function clock(ms) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
