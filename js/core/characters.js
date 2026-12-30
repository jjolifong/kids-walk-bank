// 기본 친구 24종(흔함 6 · 희귀 10 · 전설 8). 그림은 assets/characters/{id}.svg와 굵은 점 그림 old/{id}.svg (Gemini 오리지널 픽셀 그림)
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
  { id: 'r05', name: '번개치타', rarity: 'rare' },
  { id: 'r06', name: '눈꽃토끼', rarity: 'rare' },
  { id: 'r07', name: '바위거북', rarity: 'rare' },
  { id: 'r08', name: '달빛부엉이', rarity: 'rare' },
  { id: 'r09', name: '잎새카멜레온', rarity: 'rare' },
  { id: 'r10', name: '솜사탕판다', rarity: 'rare' },
  { id: 'l01', name: '아기용',   rarity: 'legend' },
  { id: 'l02', name: '무지개새', rarity: 'legend' },
  { id: 'l03', name: '황금사자', rarity: 'legend' },
  { id: 'l04', name: '얼음늑대', rarity: 'legend' },
  { id: 'l05', name: '불사조',  rarity: 'legend' },
  { id: 'l06', name: '유니콘',  rarity: 'legend' },
  { id: 'l07', name: '은하호랑이', rarity: 'legend' },
  { id: 'l08', name: '수정매머드', rarity: 'legend' },
]);

export const RARITY_LABEL = Object.freeze({ common: '흔함', rare: '희귀', legend: '전설' });
