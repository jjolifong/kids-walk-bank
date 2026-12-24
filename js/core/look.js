// 내 캐릭터 꾸미기 목록과 기본 모습 (순수 데이터·함수). 그림은 js/ui/hero.js가 이 id들로 그린다.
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
]);
export const FACES = Object.freeze([
  { id: 'none', name: '없음' }, { id: 'sunglasses', name: '선글라스' }, { id: 'glasses', name: '안경' }, { id: 'mask', name: '히어로 가면' },
]);
export const BACKS = Object.freeze([
  { id: 'none', name: '없음' }, { id: 'bag', name: '탐험 배낭' }, { id: 'cape', name: '망토', level: 4 },
]);

// 처음 모습은 지금까지의 용사와 같다
export const defaultLook = () => ({ hair: 'short', hairColor: 'black', outfit: 'tee', outfitColor: 'sky', hat: 'cap', face: 'none', back: 'none' });
