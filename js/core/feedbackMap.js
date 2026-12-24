// 미션 이벤트 → 소리·진동·음성 (계획서 3.4 표). 순수 데이터 변환.
// sound: 효과음 이름, vibrate: 진동 패턴(ms 배열), speak: 음성 문구
// speakDelayMs: 소리가 끝난 뒤 말하도록 기다리는 시간(없으면 바로)
import { DEFAULTS } from './defaults.js';

const MAP = {
  pulse:     () => ({ sound: 'ding',  vibrate: [120], speak: null }),
  slot:      (e) => ({ sound: 'rise', vibrate: [120, 80, 120], speak: `삐빅! ${e.index}번 친구 등장!${e.stars >= 2 ? ' 별 둘! 전설 친구가 더 잘 나와!' : e.stars === 1 ? ' 별 하나! 귀한 친구가 더 잘 나와!' : ''} 멈추고 확인!` }),
  slow:      (e) => ({ sound: e.repeat ? 'beep' : 'alarm', vibrate: e.repeat ? [200, 100, 200] : [300, 150, 300, 150, 300], speak: e.speak === false ? null : e.repeat ? '조금 더 힘내!' : '조금만 더 빠르게 걷자!',
    speakDelayMs: e.repeat ? DEFAULTS.feedback.slowRepeatSpeakDelayMs : DEFAULTS.feedback.slowSpeakDelayMs }),
  recovered: () => ({ sound: 'ding',  vibrate: [120], speak: null }),
  tooFast:   () => ({ sound: 'warn',  vibrate: [200, 100, 200, 100, 200], speak: '바퀴 감지! 걸어야 올라가!' }),
  gpsWeak:   () => ({ sound: null,    vibrate: null, speak: '위치 찾는 중. 잠깐만!' }),
  success:   (e) => ({ sound: 'radar', vibrate: [600, 150, 150, 150, 600], speak: `${e.distanceM ? `${e.distanceM}미터` : '목표'} 클리어! 상점 열림! 멈추고 화면을 봐!` }),
  timeout:   () => ({ sound: 'low',   vibrate: [600], speak: '시간이 다 됐어. 여기서 멈출게!' }),
  hiddenReturn: () => ({ sound: 'low', vibrate: [300], speak: '화면을 벗어나면 기록이 멈춰!' }),
};

export function feedbackFor(event) {
  const f = MAP[event.type];
  return f ? f(event) : { sound: null, vibrate: null, speak: null };
}
