// 짝꿍: 용사와 함께 걷는 친구 (순수 함수). 그림은 bipi가 assets/ui/, 나머지는 assets/companions/{id}-{동작}.svg
import { DEFAULTS } from './defaults.js';
import { levelOf } from './level.js';

// level이 있으면 그 레벨이 될 때 열린다. 보물 상자에서 먼저 만나면 profile.buddies에 적고 바로 연다.
export const COMPANIONS = Object.freeze([
  { id: 'bipi', name: '비피' },
  { id: 'croc', name: '아기 악어' },
  { id: 'dog', name: '댕댕이' },
  { id: 'cat', name: '고양이' },
  { id: 'penguin', name: '펭귄' },
  { id: 'reindeer', name: '아기 순록' },
  { id: 'hedgehog', name: '고슴도치', level: 3 },
  { id: 'shark', name: '상어', level: 5 },
  { id: 'eagle', name: '독수리', level: 7 },
  { id: 'dragon', name: '아기 용', level: 8 },
]);

export const emptyCompanion = () => ({ id: 'bipi', names: {} });   // names: 아이가 지어 준 이름 { [id]: 이름 }

export const cleanName = (text) => [...String(text ?? '').replace(/\s+/g, ' ').trim()].slice(0, DEFAULTS.companionNameMax).join('').trim();

const known = (id) => COMPANIONS.find((c) => c.id === id);

const metInBox = (profile, id) => !!profile.buddies?.some((x) => x.id === id);
export const isCompanionOpen = (profile, id) => {
  const c = known(id);
  return !!c && (!c.level || metInBox(profile, id) || levelOf(profile).level >= c.level);
};
// 보물 상자에서 나올 수 있는(아직 안 열린) 짝꿍들
export const lockedCompanions = (profile) => COMPANIONS.filter((c) => !isCompanionOpen(profile, c.id)).map((c) => c.id);
// 보물 상자에서 짝꿍을 만났다
export const meetCompanion = (profile, { id, ts, sim = false }) => (metInBox(profile, id) ? profile
  : { ...profile, buddies: [...profile.buddies, { id, ts, ...(sim ? { sim: true } : {}) }] });
// from 레벨에서 to 레벨로 오르며 새로 열린 짝꿍(상자에서 이미 만난 짝꿍은 뺀다)
export const companionsBetween = (profile, from, to) => COMPANIONS.filter((c) => c.level > from && c.level <= to && !metInBox(profile, c.id));

// 지금 함께 걷는 친구. 저장값이 이상하거나 잠겨 있으면 비피로 돌아간다. id를 주면 잠긴 짝꿍도 알려 준다.
export function companionOf(profile, id) {
  const now = profile.companion?.id;
  const c = known(id ?? (isCompanionOpen(profile, now) ? now : null)) || COMPANIONS[0];
  const own = profile.companion?.names?.[c.id];
  return { id: c.id, name: (typeof own === 'string' && cleanName(own)) || c.name, defaultName: c.name };
}

export function chooseCompanion(profile, id) {
  if (!isCompanionOpen(profile, id)) return profile;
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
