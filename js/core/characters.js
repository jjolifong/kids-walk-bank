// 임시 캐릭터 풀 (Phase 1: 이모지). Phase 2에서 Gemini 오리지널 SVG로 교체한다.
// 이모지는 유니코드 표준 문자이며 특정 캐릭터 IP가 아니다.
export const CHARACTER_POOL = Object.freeze([
  { id: 'c01', name: '꼬물이',   rarity: 'common', emoji: '🐛' },
  { id: 'c02', name: '개굴이',   rarity: 'common', emoji: '🐸' },
  { id: 'c03', name: '병아리',   rarity: 'common', emoji: '🐥' },
  { id: 'c04', name: '토실이',   rarity: 'common', emoji: '🐹' },
  { id: 'c05', name: '말랑이',   rarity: 'common', emoji: '🐙' },
  { id: 'c06', name: '반짝이',   rarity: 'common', emoji: '🐠' },
  { id: 'r01', name: '불꽃여우', rarity: 'rare',   emoji: '🦊' },
  { id: 'r02', name: '숲사슴',   rarity: 'rare',   emoji: '🦌' },
  { id: 'r03', name: '구름양',   rarity: 'rare',   emoji: '🐑' },
  { id: 'r04', name: '별고래',   rarity: 'rare',   emoji: '🐳' },
  { id: 'l01', name: '아기용',   rarity: 'legend', emoji: '🐉' },
  { id: 'l02', name: '무지개새', rarity: 'legend', emoji: '🦜' },
]);

export const RARITY_LABEL = Object.freeze({ common: '흔함', rare: '희귀', legend: '전설' });
