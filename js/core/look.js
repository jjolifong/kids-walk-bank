// 내 캐릭터 꾸미기 목록과 기본 모습 (순수 데이터·함수). 그림은 js/ui/hero.js가 이 id들로 그린다.
export const HAIRS = Object.freeze([
  { id: 'short', name: '짧은 머리' }, { id: 'spiky', name: '삐죽 머리' }, { id: 'bob', name: '단발' },
  { id: 'long', name: '긴 머리' }, { id: 'twin', name: '양갈래' }, { id: 'curly', name: '곱슬머리' },
]);
export const HAIR_COLORS = Object.freeze([
  { id: 'black', name: '검정', main: '#3b4657', shade: '#1d2b3a' }, { id: 'brown', name: '갈색', main: '#8b5a2b', shade: '#5f3a17' },
  { id: 'gold', name: '금색', main: '#ffd43b', shade: '#d99a0b' }, { id: 'red', name: '빨강', main: '#e8502e', shade: '#a92e12' },
  { id: 'blue', name: '파랑', main: '#4a9fe8', shade: '#1668a8' }, { id: 'pink', name: '분홍', main: '#ff9ac1', shade: '#d65a8c' },
]);
export const OUTFITS = Object.freeze([
  { id: 'tee', name: '별 티셔츠' }, { id: 'hoodie', name: '후드티' }, { id: 'stripe', name: '줄무늬 티' },
  { id: 'overall', name: '멜빵바지' }, { id: 'dress', name: '원피스' }, { id: 'armor', name: '기사 갑옷' },
]);
export const OUTFIT_COLORS = Object.freeze([
  { id: 'sky', name: '하늘', main: '#5bc4f5', shade: '#1668a8' }, { id: 'red', name: '빨강', main: '#f0563f', shade: '#a92e12' },
  { id: 'yellow', name: '노랑', main: '#ffd43b', shade: '#c98a00' }, { id: 'green', name: '초록', main: '#54c45e', shade: '#1a7434' },
  { id: 'purple', name: '보라', main: '#a98bea', shade: '#6545a8' }, { id: 'pink', name: '분홍', main: '#ff9ac1', shade: '#c94a7d' },
]);
export const ITEMS = Object.freeze([
  { id: 'none', name: '없음' }, { id: 'cap', name: '탐험 모자' }, { id: 'ribbon', name: '리본' },
  { id: 'glasses', name: '안경' }, { id: 'cape', name: '망토', level: 4 }, { id: 'crown', name: '왕관', level: 6 },
]);

// 처음 모습은 지금까지의 용사와 같다
export const defaultLook = () => ({ hair: 'short', hairColor: 'black', outfit: 'tee', outfitColor: 'sky', item: 'cap' });
