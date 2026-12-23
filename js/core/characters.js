// 기본 친구 12종. 그림은 assets/characters/{id}.svg (Gemini 오리지널 픽셀 그림)
export const CHARACTER_POOL = Object.freeze([
  { id: 'c01', name: '꼬물이',   rarity: 'common' },
  { id: 'c02', name: '개굴이',   rarity: 'common' },
  { id: 'c03', name: '병아리',   rarity: 'common' },
  { id: 'c04', name: '토실이',   rarity: 'common' },
  { id: 'c05', name: '말랑이',   rarity: 'common' },
  { id: 'c06', name: '반짝이',   rarity: 'common' },
  { id: 'r01', name: '불꽃여우', rarity: 'rare' },
  { id: 'r02', name: '숲사슴',   rarity: 'rare' },
  { id: 'r03', name: '구름양',   rarity: 'rare' },
  { id: 'r04', name: '별고래',   rarity: 'rare' },
  { id: 'l01', name: '아기용',   rarity: 'legend' },
  { id: 'l02', name: '무지개새', rarity: 'legend' },
]);

export const RARITY_LABEL = Object.freeze({ common: '흔함', rare: '희귀', legend: '전설' });
