// 모든 수치(속도 기준, 확률, 보상액)는 이 파일 한 곳에서만 정한다. (계획서 3·5장)
// 단위: 거리 m, 시간 초(sec) 또는 밀리초(ms, 이름에 Ms), 속도 km/h, 돈 원.

export const SCHEMA_VERSION = 2;

export const DEFAULTS = Object.freeze({
  // 난이도 프리셋 (계획서 3.1)
  presets: Object.freeze({
    easy:   Object.freeze({ label: '쉬움', distanceM: 300, timeLimitSec: 600, minSpeedKmh: 3.5 }),
    normal: Object.freeze({ label: '보통', distanceM: 400, timeLimitSec: 600, minSpeedKmh: 4.0 }),
    hard:   Object.freeze({ label: '도전', distanceM: 600, timeLimitSec: 720, minSpeedKmh: 4.5 }),
  }),
  defaultPreset: 'normal',
  dailyMissionLimit: 2,

  // GPS 보정 (계획서 3.3) — Phase 0 실측 CSV로 다시 조정할 값들
  gps: Object.freeze({
    maxAccuracyM: 25,       // 이보다 부정확한 측정값은 버림
    windowSec: 5,           // 이동창 평균 길이
    maxSpeedKmh: 15,        // 이 속도 초과는 탈것으로 보고 무효
    driftFactor: 1.0,       // 창 안 순이동거리가 accuracy×이 값보다 작으면 정지(드리프트)로 봄
    deviceSpeedMinRatio: 0.5, // 창 안 측정 중 이 비율 이상에 기기 speed가 있으면 그 값들만 평균
    maxCreditGapSec: 10,    // 측정 간격이 이보다 길면 이 시간까지만 거리 인정 (신호 끊김 뒤 몰아주기 방지)
  }),

  // 피드백 타이밍 (계획서 3.4)
  feedback: Object.freeze({
    pulseEverySec: 30,        // 목표 속도 유지 중 "띠링" 간격
    slowWarnSec: 10,          // 이 시간 이상 느리면 경고
    slowGraceSec: 20,         // 출발 직후 이 시간 동안은 느림 경고를 하지 않음
    slowRepeatSec: 30,        // 느림 경고 반복 간격
    gpsWeakSec: 20,           // 이 시간 이상 유효 측정이 없으면 "신호를 찾고 있어요"
    tooFastRepeatSec: 10,     // 탈것 경고 반복 간격
    oneMinuteLeftSec: 60,
    gaugeMilestones: Object.freeze([25, 50, 75]),
  }),

  // 포켓 모드 해제: 길게 누르는 시간 (CLAUDE.md 4장)
  pocketHoldMs: 2000,

  // 수집 (계획서 4장)
  rarityChances: Object.freeze({ common: 0.6, rare: 0.3, legend: 0.1 }),
  collectTapsNeeded: 3,

  // 경제 (계획서 5.1)
  economy: Object.freeze({
    wage: 300,                                   // 미션 성공 기본급
    sellPrice: Object.freeze({ common: 50, rare: 150, legend: 500 }), // 상점 판매가
    // 묶음 판매 보너스: 한 번에 같이 팔 때만 적용 (한 벌 세트가 같은 등급 묶음보다 우선)
    bundleBonus: Object.freeze({ fullSet: 0.5, sameRarity: 0.2, sameRarityCount: 3 }),
  }),

  // 시뮬레이션 속도 버튼 (CLAUDE.md 3장)
  simSpeeds: Object.freeze([
    Object.freeze({ id: 'stop',  label: '멈춤',       kmh: 0 }),
    Object.freeze({ id: 'walk',  label: '걷기 3',     kmh: 3 }),
    Object.freeze({ id: 'fast',  label: '빠르게 4.5', kmh: 4.5 }),
    Object.freeze({ id: 'run',   label: '달리기 8',   kmh: 8 }),
    Object.freeze({ id: 'bike',  label: '자전거 18',  kmh: 18 }),
    Object.freeze({ id: 'weak',  label: '신호 약함',  kmh: 0, weak: true }),
  ]),
});

// 저장되는 사용자 설정의 기본값 (state.settings)
export function defaultSettings() {
  return {
    preset: DEFAULTS.defaultPreset,
    wage: DEFAULTS.economy.wage,
    dailyMissionLimit: DEFAULTS.dailyMissionLimit,
    simMode: false,
    soundOn: true,
    voiceOn: true,
    vibrateOn: true,
  };
}
