// 동행 친구: 용사와 함께 걷는 친구 (순수 함수). 그림은 bipi가 assets/ui/, 나머지는 assets/companions/{id}-{동작}.svg
import { DEFAULTS } from './defaults.js';

export const COMPANIONS = Object.freeze([
  { id: 'bipi', name: '비피' },
  { id: 'croc', name: '아기 악어' },
  { id: 'dog', name: '댕댕이' },
  { id: 'cat', name: '고양이' },
  { id: 'penguin', name: '펭귄' },
  { id: 'reindeer', name: '아기 순록' },
]);

export const emptyCompanion = () => ({ id: 'bipi', names: {} });   // names: 아이가 지어 준 이름 { [id]: 이름 }

export const cleanName = (text) => [...String(text ?? '').replace(/\s+/g, ' ').trim()].slice(0, DEFAULTS.companionNameMax).join('').trim();

const known = (id) => COMPANIONS.find((c) => c.id === id);

// 지금 함께 걷는 친구. 저장값이 이상하면 비피로 돌아간다.
export function companionOf(profile, id = profile.companion?.id) {
  const c = known(id) || COMPANIONS[0];
  const own = profile.companion?.names?.[c.id];
  return { id: c.id, name: (typeof own === 'string' && cleanName(own)) || c.name, defaultName: c.name };
}

export function chooseCompanion(profile, id) {
  if (!known(id)) return profile;
  return { ...profile, companion: { names: {}, ...profile.companion, id } };
}

// 이름 짓기. 비우거나 원래 이름과 같으면 원래 이름으로 돌아간다.
export function renameCompanion(profile, id, text) {
  const c = known(id); if (!c) return profile;
  const { [id]: _old, ...names } = profile.companion?.names || {};
  const name = cleanName(text);
  if (name && name !== c.name) names[id] = name;
  return { ...profile, companion: { ...emptyCompanion(), ...profile.companion, names } };
}

// "비피랑", "댕댕이랑", "펭귄이랑" — 받침이 있으면 '이랑'
export function withName(name) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return `${name}${code >= 0 && code <= 11171 && code % 28 > 0 ? '이랑' : '랑'}`;
}
