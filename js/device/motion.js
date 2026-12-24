// 폰을 움직인 방향(기울기 센서). 값이 오지 않는 기기·PC·시뮬레이션에서는 onNone을 불러 손가락 끌기로 바꾸게 한다.
export function createMotion({ onAngles, onNone, waitMs, sim = false }) {
  let timer = 0; let got = false; let on = false;
  const listen = (e) => {
    if (!on || e.alpha == null || e.beta == null || e.gamma == null) return;
    got = true; clearTimeout(timer);
    onAngles({ alpha: e.alpha, beta: e.beta, gamma: e.gamma });
  };
  return {
    start() {
      on = true; got = false;
      if (!sim) window.addEventListener('deviceorientation', listen);
      timer = setTimeout(() => { if (on && !got) onNone(); }, sim ? 0 : waitMs);
    },
    stop() { on = false; clearTimeout(timer); window.removeEventListener('deviceorientation', listen); },
  };
}
