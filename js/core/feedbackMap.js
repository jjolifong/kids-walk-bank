// 미션 이벤트 → 소리·진동·음성 (계획서 3.4 표). 순수 데이터 변환.
// sound: 효과음 이름, vibrate: 진동 패턴(ms 배열), speak: 음성 문구
// speakDelayMs: 소리가 끝난 뒤 말하도록 기다리는 시간(없으면 바로)
import { DEFAULTS } from './defaults.js';

const MAP = {
  pulse:     () => ({ sound: 'ding',  vibrate: [120], speak: null }),
  slot:      (e) => ({ sound: 'rise', vibrate: [120, 80, 120], speak: `${e.index}번째 신호 포착!${e.stars >= 2 ? ' 별 둘! 전설 친구가 더 잘 나와요!' : e.stars === 1 ? ' 별 하나! 좋은 친구가 더 잘 나와요!' : ''} 멈춰서 화면을 켜면 잡을 수 있어요` }),
  slow:      (e) => ({ sound: 'alarm', vibrate: [300, 150, 300, 150, 300], speak: e.speak === false ? null : '조금 더 빠르게 걸어볼까?', speakDelayMs: DEFAULTS.feedback.slowSpeakDelayMs }),
  recovered: () => ({ sound: 'ding',  vibrate: [120], speak: null }),
  tooFast:   () => ({ sound: 'warn',  vibrate: [200, 100, 200, 100, 200], speak: '탈것은 안 돼요!' }),
  gpsWeak:   () => ({ sound: null,    vibrate: null, speak: '신호를 찾고 있어요' }),
  success:   () => ({ sound: 'radar', vibrate: [600, 150, 150, 150, 600], speak: '목표 달성! 멈춰서 화면을 켜 보세요!' }),
  timeout:   () => ({ sound: 'low',   vibrate: [600], speak: '시간이 너무 오래 지났어. 다시 해 볼까?' }),
  hiddenReturn: () => ({ sound: 'low', vibrate: [300], speak: '화면을 벗어난 동안은 기록이 멈춰요' }),
};

export function feedbackFor(event) {
  const f = MAP[event.type];
  return f ? f(event) : { sound: null, vibrate: null, speak: null };
}
