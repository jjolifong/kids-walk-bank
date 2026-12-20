// 미션 이벤트 → 소리·진동·음성 (계획서 3.4 표). 순수 데이터 변환.
// sound: 효과음 이름, vibrate: 진동 패턴(ms 배열), speak: 음성 문구
const MAP = {
  pulse:     () => ({ sound: 'ding',  vibrate: [120], speak: null }),
  milestone: (e) => ({ sound: 'rise', vibrate: [120, 80, 120], speak: `에너지 ${e.pct}퍼센트!` }),
  slow:      () => ({ sound: 'low',   vibrate: [600], speak: '조금 더 빠르게 걸어볼까?' }),
  tooFast:   () => ({ sound: 'warn',  vibrate: [200, 100, 200, 100, 200], speak: '탈것은 안 돼요!' }),
  gpsWeak:   () => ({ sound: null,    vibrate: null, speak: '신호를 찾고 있어요' }),
  success:   () => ({ sound: 'radar', vibrate: [600, 150, 150, 150, 600], speak: '신호 포착! 멈춰서 화면을 켜 보세요!' }),
  oneMinute: () => ({ sound: 'tick',  vibrate: [150, 100, 150], speak: '1분 남았어!' }),
  fail:      () => ({ sound: 'low',   vibrate: [600], speak: '아깝다!' }),
};

export function feedbackFor(event) {
  const f = MAP[event.type];
  return f ? f(event) : { sound: null, vibrate: null, speak: null };
}
