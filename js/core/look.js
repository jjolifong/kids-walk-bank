// 내 캐릭터 꾸미기 목록과 기본 모습 (순수 데이터·함수). 그림은 js/ui/hero.js가 이 id들로 그린다.
import { levelOf } from './level.js';
import { cleanName } from './companions.js';

export const HAIRS = Object.freeze([
  { id: 'short', name: '짧은 머리' }, { id: 'spiky', name: '삐죽 머리' }, { id: 'bowl', name: '바가지 머리' },
  { id: 'curly', name: '곱슬머리' }, { id: 'mohawk', name: '닭벼슬 머리' }, { id: 'buzz', name: '까까머리' },
]);
export const HAIR_COLORS = Object.freeze([
  { id: 'black', name: '검정', main: '#3b4657', shade: '#1d2b3a' }, { id: 'brown', name: '갈색', main: '#8b5a2b', shade: '#5f3a17' },
  { id: 'gold', name: '금색', main: '#ffd43b', shade: '#d99a0b' }, { id: 'red', name: '빨강', main: '#e8502e', shade: '#a92e12' },
  { id: 'blue', name: '파랑', main: '#4a9fe8', shade: '#1668a8' }, { id: 'silver', name: '은색', main: '#d5dee8', shade: '#93a5b8' },
]);
export const OUTFITS = Object.freeze([
  { id: 'tee', name: '별 티셔츠' }, { id: 'hoodie', name: '후드티' }, { id: 'stripe', name: '줄무늬 티' },
  { id: 'overall', name: '멜빵바지' }, { id: 'soccer', name: '축구복' }, { id: 'dino', name: '공룡 옷' },
  { id: 'hero', name: '히어로 슈트' }, { id: 'robot', name: '로봇 슈트' }, { id: 'armor', name: '기사 갑옷' },
]);
export const OUTFIT_COLORS = Object.freeze([
  { id: 'sky', name: '하늘', main: '#5bc4f5', shade: '#1668a8' }, { id: 'red', name: '빨강', main: '#f0563f', shade: '#a92e12' },
  { id: 'yellow', name: '노랑', main: '#ffd43b', shade: '#c98a00' }, { id: 'green', name: '초록', main: '#54c45e', shade: '#1a7434' },
  { id: 'purple', name: '보라', main: '#a98bea', shade: '#6545a8' }, { id: 'orange', name: '주황', main: '#ff9a3d', shade: '#c84308' },
]);
export const HATS = Object.freeze([
  { id: 'none', name: '없음' }, { id: 'cap', name: '탐험 모자' }, { id: 'headphones', name: '헤드폰' }, { id: 'crown', name: '왕관', level: 6 },
  { id: 'dinohood', name: '공룡 모자', prize: true }, { id: 'spacehelm', name: '우주 헬멧', prize: true }, { id: 'hornhelm', name: '뿔 투구', prize: true },
]);
export const FACES = Object.freeze([
  { id: 'none', name: '없음' }, { id: 'sunglasses', name: '선글라스' }, { id: 'glasses', name: '안경' }, { id: 'mask', name: '히어로 가면' },
  { id: 'scarf', name: '질주 스카프', prize: true }, { id: 'gum', name: '왕풍선껌', prize: true },
]);
export const BACKS = Object.freeze([
  { id: 'none', name: '없음' }, { id: 'bag', name: '탐험 배낭' }, { id: 'cape', name: '망토', level: 4 },
  { id: 'jetpack', name: '제트팩', prize: true }, { id: 'wings', name: '아기 용 날개', prize: true }, { id: 'board', name: '스케이트보드', prize: true },
]);

// 처음 모습은 지금까지의 용사와 같다
export const defaultLook = () => ({ hair: 'short', hairColor: 'black', outfit: 'tee', outfitColor: 'sky', hat: 'cap', face: 'none', back: 'none' });

// 저장하는 칸 → 고를 수 있는 목록
export const PARTS = Object.freeze({ hair: HAIRS, hairColor: HAIR_COLORS, outfit: OUTFITS, outfitColor: OUTFIT_COLORS, hat: HATS, face: FACES, back: BACKS });

const DEFAULT_NAME = '용사';
const find = (part, id) => PARTS[part].find((o) => o.id === id);
// 레벨이 모자란 선물이거나, 아직 인형뽑기에서 못 뽑은 상품이면 잠긴다
export const isLocked = (option, level, items = []) => (option.level || 1) > level || (!!option.prize && !items.some((x) => x.id === option.id));
// 인형뽑기 상품: 어느 칸(part)에 입는지도 함께
export const PRIZES = Object.freeze(Object.entries(PARTS).flatMap(([part, list]) => list.filter((o) => o.prize).map((o) => ({ ...o, part }))));

// 지금 모습. 모르는 값은 기본 모습으로, 잠긴 것은 '없음'으로 보여 준다.
export function lookOf(profile) {
  const base = defaultLook(); const { level } = levelOf(profile.ledger);
  return Object.fromEntries(Object.keys(PARTS).map((part) => {
    const o = find(part, profile.look?.[part]);
    return [part, !o ? base[part] : isLocked(o, level, profile.claw?.items) ? 'none' : o.id];
  }));
}

export function choosePart(profile, part, id) {
  const o = PARTS[part] && find(part, id);
  if (!o || isLocked(o, levelOf(profile.ledger).level, profile.claw?.items)) return profile;
  return { ...profile, look: { ...lookOf(profile), [part]: id } };
}

// 내 이름 짓기. 비우면 '용사'
export const renameProfile = (profile, text) => ({ ...profile, name: cleanName(text) || DEFAULT_NAME });

// 이 레벨이 되면 열리는 선물
export const giftsAt = (level) => [...HATS, ...FACES, ...BACKS].filter((o) => o.level === level);
