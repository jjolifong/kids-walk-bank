// 뒤쪽 카메라 화면 (친구 찾기용). 화면에 보여 주기만 하고 찍거나 저장하거나 보내지 않는다. 소리는 받지 않는다.
// 시뮬레이션이면 움직이는 가짜 풍경을 만든다.
export function createCamera({ sim = false } = {}) {
  let stream = null; let fakeTimer = 0; let run = 0;

  const close = (s) => s?.getTracks().forEach((t) => t.stop());

  function fake() {
    const c = document.createElement('canvas'); c.width = 240; c.height = 320;
    const g = c.getContext('2d'); let t = 0;
    const draw = () => {
      t += 1; g.fillStyle = '#b9d7e8'; g.fillRect(0, 0, 240, 160); g.fillStyle = '#8fae7c'; g.fillRect(0, 160, 240, 160);
      for (let i = 0; i < 6; i += 1) { const x = ((i * 60 + t) % 360) - 60; g.fillStyle = i % 2 ? '#6e8f5f' : '#a08568'; g.fillRect(x, 90 + i * 12, 34, 120); }
    };
    draw(); fakeTimer = setInterval(draw, 100);
    return c.captureStream(10);
  }

  // 켜지면 영상 스트림, 거절·없음이면 null. 기다리는 사이에 stop()했으면 바로 끄고 null.
  async function start() {
    stop(); const mine = run; let s = null;
    try {
      s = sim ? fake() : await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    } catch (e) { return null; }
    if (mine !== run) { close(s); return null; }
    stream = s; return s;
  }
  function stop() { run += 1; clearInterval(fakeTimer); close(stream); stream = null; }
  return { start, stop, isOn: () => !!stream };
}
