// 모든 수치(속도 기준, 확률, 보상액)는 이 파일 한 곳에서만 정한다. (계획서 3·5장)
// 단위: 거리 m, 시간 초(sec) 또는 밀리초(ms, 이름에 Ms), 속도 km/h, 돈 원.

export const SCHEMA_VERSION = 9;
// 미션 규칙 개정 번호: 설정에 저장된 값이 이보다 낮으면 거리·하루 횟수를 새 기본값으로 한 번 바꾼다(구조 변경 아님)
export const RULE_REV = 5;

export const DEFAULTS = Object.freeze({
  // 미션 규칙 (계획서 3.1): 거리와 최소 속도는 부모가 직접 정한다. 제한 시간은 없고 안전 상한만 둔다.
  mission: Object.freeze({
    distanceM: 2000,          // 하루 목표 약 2km (4.5km/h로 약 27분)
    slotM: 500,               // 이 거리마다 "신호 포착" 한 칸 — 칸마다 친구 한 마리(또는 보물 상자)
    minSpeedKmh: 3.5,         // 이 속도 이상으로 걸어야 충전 (아이 걸음 기준 중강도의 아래쪽 경계)
    targetStepKmh: 0.5,       // 아이가 목표 속도(알람 기준)를 바꾸는 간격
    maxSlots: 10,             // 칸 수 상한 (칸이 너무 많으면 보상이 지나치게 늘어남)
    resumeMaxAgeSec: 600,     // 걷던 미션은 그날 안에 이어 걷는다. 자정을 막 넘겼어도 이 시간 안이면 이어짐
    checkpointEverySec: 5,    // 진행 상황 임시 저장 간격
    maxDurationSec: 3600,     // 켜 둔 채 잊는 경우를 막는 안전 상한 — 넘으면 멈춘다(이어 걸으면 다시 센다)
    minSecForStars: 20,       // 화면에 ⭐를 미리 보여 주기 시작하는 구간 충전 시간(처음 몇 초의 튐 방지)
  }),
  companionNameMax: 8,        // 내 이름·짝꿍 이름 최대 글자 수
  // 레벨: 지금까지 걸은 거리(m)가 needM 이상이면 그 칭호. 하루 2km면 2·5·10·20·40·70·100일째에 오른다.
  levels: Object.freeze([
    Object.freeze({ title: '새싹 용사', needM: 0 }),
    Object.freeze({ title: '용사', needM: 4000 }),
    Object.freeze({ title: '전사', needM: 10000 }),
    Object.freeze({ title: '기사', needM: 20000 }),
    Object.freeze({ title: '수호자', needM: 40000 }),
    Object.freeze({ title: '영웅', needM: 80000 }),
    Object.freeze({ title: '대영웅', needM: 140000 }),
    Object.freeze({ title: '전설의 영웅', needM: 200000 }),
  ]),
  // 예전에 레벨을 정하던 은행 금액(원). 그때 오른 레벨을 지켜 줄 때만 쓴다(state.js의 v7 → v8).
  oldLevelWon: Object.freeze([0, 1000, 3000, 6000, 10000, 20000, 35000, 50000]),
  limits: Object.freeze({
    distanceM: Object.freeze({ min: 50, max: 3000, step: 50 }),
    minSpeedKmh: Object.freeze({ min: 2, max: 8, step: 0.5 }),
    slotM: Object.freeze({ min: 50, max: 1000, step: 50 }),
    starKmh: Object.freeze({ min: 2, max: 12, step: 0.5 }),   // ⭐ 기준 속도 (탈것 상한 15km/h보다 낮게)
    weeklyWithdrawLimit: Object.freeze({ min: 0, max: 100000, step: 500 }),
    finishBonus: Object.freeze({ min: 0, max: 2000, step: 10 }),
    starBonus: Object.freeze({ min: 0, max: 500, step: 10 }),
    weeklyEarnLimit: Object.freeze({ min: 500, max: 50000, step: 500 }),
    interestRatePct: Object.freeze({ min: 0, max: 10, step: 0.5 }),
    interestCap: Object.freeze({ min: 0, max: 10000, step: 100 }),
    phoneMinutes: Object.freeze({ min: 10, max: 120, step: 10 }),
    goalAmount: Object.freeze({ min: 100, max: 1000000, step: 100 }),
  }),
  // 속도 보너스: 각 500m 칸을 걸은 평균 속도가 이 값 이상이면 더 좋은 친구가 잘 나온다(높은 등급부터 검사)
  speedTiers: Object.freeze([
    Object.freeze({ stars: 2, minKmh: 5.5, chances: Object.freeze({ common: 0.4, rare: 0.4, legend: 0.2 }) }),
    Object.freeze({ stars: 1, minKmh: 4.5, chances: Object.freeze({ common: 0.5, rare: 0.36, legend: 0.14 }) }),
  ]),
  dailyMissionLimit: 1,

  // GPS 보정 (계획서 3.3) — Phase 0 실측 CSV로 다시 조정할 값들
  gps: Object.freeze({
    maxAccuracyM: 25,       // 이보다 부정확한 측정값은 버림
    windowSec: 5,           // 이동창 평균 길이
    maxSpeedKmh: 15,        // 이 속도 초과는 탈것으로 보고 무효
    driftFactor: 1.0,       // 창 안 순이동거리가 accuracy×이 값보다 작으면 정지(드리프트)로 봄
    deviceSpeedMinRatio: 0.5, // 창 안 측정 중 이 비율 이상에 기기 speed가 있으면 그 값들만 평균
    maxCreditGapSec: 10,    // 측정 간격이 이보다 길면 이 시간까지만 거리 인정 (신호 끊김 뒤 몰아주기 방지)
  }),

  // 안내 목소리: 폰의 기본 한국어 음성을 살짝 밝게 낸다 (1이 보통, pitch 최대 2)
  voice: Object.freeze({ pitch: 1.35, rate: 1.05 }),

  // 피드백 타이밍 (계획서 3.4)
  feedback: Object.freeze({
    pulseEverySec: 30,        // 목표 속도 유지 중 "띠링" 간격
    slowWarnSec: 5,           // 이 시간 이상 느리면 경고음
    slowGraceSec: 20,         // 출발 직후 이 시간 동안은 느림 경고를 하지 않음
    slowFirstGapSec: 4,       // 첫 경고(삐빅 3번 + 말)가 끝날 때까지 기다렸다가 반복을 시작
    slowRepeatSec: 2,         // 제 속도로 돌아올 때까지 이 간격으로 짧은 '삐빅'을 계속 울린다
    timerSlackMs: 250,        // 1초 타이머가 조금 일찍 와도 반복 간격이 1초 밀리지 않게 하는 여유
    slowRecoverSec: 3,        // 제 속도로 이만큼 걸어야 느림이 풀림 (기준 근처를 오갈 때 경고가 사라지지 않게)
    slowSpeakEvery: 8,        // 경고음 이 횟수마다 한 번만 말한다 (첫 번째는 항상)
    slowSpeakDelayMs: 1500,   // 첫 경고음이 끝난 뒤 말하기까지 기다리는 시간
    slowRepeatSpeakDelayMs: 400, // 반복 '삐빅' 뒤 말하기까지 기다리는 시간
    stoppedKmh: 1,            // 이 속도 아래는 멈춤: 신호등 앞에서 재촉하지 않도록 한 번만 울린다
    stopConfirmSec: 3,        // 이만큼 이어져야 진짜 멈춤으로 본다 (GPS가 한순간 0으로 읽혀 경고가 끊기지 않게)
    gpsWeakSec: 20,           // 이 시간 이상 유효 측정이 없으면 "신호를 찾고 있어요"
    tooFastRepeatSec: 10,     // 탈것 경고 반복 간격
  }),

  // 포켓 모드 해제: 길게 누르는 시간 (CLAUDE.md 4장)
  pocketHoldMs: 2000,

  // 수집 (계획서 4장)
  rarityChances: Object.freeze({ common: 0.6, rare: 0.3, legend: 0.1 }),
  collectTapsNeeded: 3,

  // 카메라 돋보기 (계획서 4.3). 각도는 도(°)
  finder: Object.freeze({
    hide: Object.freeze({
      motion: Object.freeze({ yawMin: 28, yawMax: 60, pitch: 12 }),  // 제자리에서 살짝 돌면 닿는 범위
      drag: Object.freeze({ yawMin: 13, yawMax: 17, pitch: 14 }),    // 화면 안
    }),
    viewDeg: 50,          // 화면 너비가 담는 각도
    flatPitch: -65,       // 카메라가 이보다 아래를 보면 폰을 세우라고 알려 준다
    lensDeg: 9,           // 이 안에 들어오면 돋보기로 본 것
    nearDeg: 24,          // 이 안이면 "가까워!"
    holdMs: 350,          // 돋보기 안에 이만큼 머물러야 찾은 것
    arrowSec: 5,          // 이 시간이 지나면 멀어도 화살표로 알려 준다
    helpSec: 15,          // 이 시간이 지나면 친구가 돋보기 쪽으로 온다
    helpDegPerSec: 25,
    skipSec: 25,          // 이 시간이 지나면 [바로 만나기]가 나온다(센서가 이상해도 막히지 않게)
    movingKmh: 2,         // 이 속도 이상이면 걷는 중으로 보고 돋보기를 흐리게 한다
    motionWaitMs: 800,    // 폰 움직임 값을 이만큼 기다렸다가 없으면 손가락 끌기로 바꾼다
    buzzMs: 700,          // 가까울 때 진동 간격
  }),

  // 경제 (계획서 5.1)
  economy: Object.freeze({
    // 수입은 ① 완주 보너스 ② 상점에서 파는 돈 ③ 가끔 만나는 보물 상자. 같은 거리를 걸은 형제가 운과 속도로 크게 벌어지지 않게 ①을 크게, ②③의 값 차이를 작게 둔다(v2.16, 값은 v2.20). 7일 모두 걸으면 최저 3,990원.
    finishBonus: 330,           // 목표 거리를 다 걸으면 운과 상관없이 받는 돈
    starBonus: 30,              // 전체 평균 속도의 ⭐ 하나마다 더 받는 돈
    weeklyEarnLimit: 5000,      // 한 주에 벌 수 있는 최대 금액(이자는 따로)
    // 상점은 오늘 미션을 성공한 날만 열린다.
    sellPrice: Object.freeze({ common: 60, rare: 70, legend: 90 }), // 상점 판매가: 희귀할수록 비싸지만 차이는 작게
    // 보물 상자(기록의 이름은 예전 그대로 pouch): 칸마다 이 확률로 친구 대신 나온다. 황금열쇠·돈·친구(희귀나 전설)·짝꿍 가운데 하나가 들었다.
    // 돈은 weight 비율로 뽑는다. 나머지(1 − 세 비율)는 돈. 열쇠와 짝꿍 상자에는 동전도 든다. keyCoins는 7일 최저 금액을 지키려고 가장 싼 친구 값과 같게 둔다.
    pouch: Object.freeze({
      chancePct: 15,
      keyShare: 0.4,            // 상자 가운데 황금열쇠가 든 비율
      friendShare: 0.2,         // 친구가 든 비율
      buddyShare: 0.1,          // 아직 안 열린 짝꿍이 든 비율(다 열렸으면 친구가 대신 나온다)
      friendChances: Object.freeze({ common: 0, rare: 0.75, legend: 0.25 }),
      keyCoins: 60,             // 황금열쇠나 짝꿍과 함께 든 돈
      amounts: Object.freeze([
        Object.freeze({ amount: 60, weight: 60 }),
        Object.freeze({ amount: 70, weight: 30 }),
        Object.freeze({ amount: 90, weight: 10 }),
      ]),
    }),
    // 묶음 판매 덤(원): 등급과 상관없이 같은 금액이라 흔한 친구도 모으는 보람이 있다. 한 번에 같이 팔 때만 적용 (한 벌 세트가 같은 등급 묶음보다 우선)
    bundleBonus: Object.freeze({ fullSet: 40, sameRarity: 20, sameRarityCount: 3 }),
  }),

  // 데이터 없이 쓰기 (계획서 v2.11)
  offline: Object.freeze({
    checkEverySec: 600,         // 와이파이에서 새 버전을 확인하는 간격
    parallel: 8,                // 한꺼번에 받는 파일 수
    imageRetrySec: Object.freeze([2, 5, 15]),   // 그림을 못 받았을 때 다시 받기까지 기다리는 시간
  }),

  // 자동 백업 (계획서 v2.8)
  autoBackup: Object.freeze({
    downloadEveryDays: 7,       // 폴더를 못 쓰는 폰: 이 간격으로 내려받는다
    askAfterDays: 3,            // 출발할 때는 이만큼 저장하지 못했을 때만 허용 창을 띄운다
    wipedRatio: 0.5,            // 기록이 지난 백업의 이 비율보다 적으면 지워진 것으로 보고 멈춘다
  }),

  // 은행 (계획서 5.3·5.4). 한 주는 일요일 0시에 시작한다.
  bank: Object.freeze({
    weeklyWithdrawLimit: 5000,  // 한 주에 찾을 수 있는 최대 금액(원)
    interestRatePct: 2,         // 주 이율(%) — 지난 7일 최저 은행 잔고에 붙는다
    interestCap: 500,           // 이자 1회 상한(원)
    goalNameMax: 20,            // 목표 이름 글자 수
  }),

  // 폰 시간 보상 (계획서 5.7): 목표를 다 걸을 때마다 한 칸, 가득 차면 쿠폰 한 장
  phone: Object.freeze({
    cells: 5,
    minutes: 30,                // 쿠폰 한 장의 기본 시간(분) — 부모가 바꿈
  }),

  // 랜덤박스 (계획서 4.3). 위에서 내려다본 320×320 판의 좌표로 센다.
  claw: Object.freeze({
    size: 320,
    home: Object.freeze({ x: 48, y: 272 }),                               // 집게의 출발점이자 상품 구멍
    max: Object.freeze({ x: 280, y: 40 }),                                // 집게가 갈 수 있는 끝
    area: Object.freeze({ minX: 106, maxX: 274, minY: 46, maxY: 212 }),   // 상자가 놓이는 곳
    boxes: 7, boxGap: 50,
    speed: 115,                 // 집게가 1초에 가는 거리
    catchRadius: 14,            // 상자 한가운데에서 이만큼 안이면 잡힌다(크면 쉬움)
    minMove: 5,                 // 이보다 짧게 스친 누름은 세지 않는다
    guideAfter: 1, magnetAfter: 2,   // 연속 꽝이 이만큼이면 안내선 / 꼭 잡는 자석
    taps: 3,                    // 뽑은 상자를 두드리는 횟수
    prizeShare: Object.freeze({ item: 0.5, phone: 0.2 }),   // 상자 속 비율. 나머지는 친구
    friendChances: Object.freeze({ common: 0, rare: 0.75, legend: 0.25 }),
    phoneMinutes: Object.freeze([20, 30]),   // 폰 시간 쿠폰의 분(같은 확률)
  }),

  // 예산 시뮬레이터 (계획서 5.5)
  budget: Object.freeze({
    monthDays: 30,
    children: 2,                // 아이 수 기본값(폰은 아이마다 따로)
    assumedSuccessRate: 0.75,   // 기록이 모자랄 때 쓰는 성공률
    minDays: 7,                 // 기록이 이 날 수 이상이면 실제 성공률을 쓴다
    windowDays: 28,             // 최근 이 기간의 기록만 본다
  }),

  // 시뮬레이션 속도 버튼 (CLAUDE.md 3장)
  simSpeeds: Object.freeze([
    Object.freeze({ id: 'stop',  label: '멈춤',       kmh: 0 }),
    Object.freeze({ id: 'walk',  label: '걷기 3',     kmh: 3 }),
    Object.freeze({ id: 'slow',  label: '천천히 3.8', kmh: 3.8 }),
    Object.freeze({ id: 'brisk', label: '⭐ 5.0',      kmh: 5.0 }),
    Object.freeze({ id: 'power', label: '⭐⭐ 6.0',    kmh: 6.0 }),
    Object.freeze({ id: 'run',   label: '달리기 8',   kmh: 8 }),
    Object.freeze({ id: 'bike',  label: '자전거 18',  kmh: 18 }),
    Object.freeze({ id: 'weak',  label: '신호 약함',  kmh: 0, weak: true }),
  ]),
});

// 저장되는 사용자 설정의 기본값 (state.settings)
export function defaultSettings() {
  return {
    distanceM: DEFAULTS.mission.distanceM,
    minSpeedKmh: DEFAULTS.mission.minSpeedKmh,
    targetKmh: null,             // 아이가 정한 목표 속도: 이보다 느리면 알람 (null이면 최소 속도와 같음)
    slotM: DEFAULTS.mission.slotM,
    star1Kmh: DEFAULTS.speedTiers.find((t) => t.stars === 1).minKmh,
    star2Kmh: DEFAULTS.speedTiers.find((t) => t.stars === 2).minKmh,
    finishBonus: DEFAULTS.economy.finishBonus,
    starBonus: DEFAULTS.economy.starBonus,
    weeklyEarnLimit: DEFAULTS.economy.weeklyEarnLimit,
    pouchOn: true,
    pouchChancePct: DEFAULTS.economy.pouch.chancePct,
    weeklyWithdrawLimit: DEFAULTS.bank.weeklyWithdrawLimit,
    interestRatePct: DEFAULTS.bank.interestRatePct,
    interestCap: DEFAULTS.bank.interestCap,
    budgetChildren: DEFAULTS.budget.children,
    clawOn: true,                // 황금열쇠와 랜덤박스 켜기
    phoneOn: true,               // 폰 시간 보상(배터리) 켜기
    phoneMinutes: DEFAULTS.phone.minutes,
    ruleRev: RULE_REV,
    dailyMissionLimit: DEFAULTS.dailyMissionLimit,
    finderOn: false,             // 카메라 돋보기로 친구 찾기 (부모가 켠다)
    artStyle: 'new',             // 그림: 'new' 고운 점, 'old' 예전의 굵은 점 (아이가 꾸미기에서 고른다)
    simMode: false,
    soundOn: true,
    voiceOn: true,
    vibrateOn: true,
  };
}
