// 효과음(Web Audio) · 진동 · 음성(TTS). 오디오 컨텍스트는 [미션 시작] 터치 시점에 open()으로 연다.
import { feedbackFor } from '../core/feedbackMap.js';
import { DEFAULTS } from '../core/defaults.js';

export function createFeedback(getSettings) {
  let ctx = null;
  let speakTimer = 0;   // 경고음 뒤에 말하려고 기다리는 중인 음성

  function open() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ctx = new AC(); }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }
  function tone(freq, startSec, durSec, type = 'sine', vol = 0.3) {
    if (!ctx) return;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    const t0 = ctx.currentTime + startSec;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + durSec + 0.05);
  }
  const beep = (at) => { tone(1480, at, 0.14, 'square', 0.6); tone(1980, at + 0.15, 0.18, 'square', 0.6); }; // 삐빅! — 폰 스피커에서 잘 들리는 높은 음
  const SOUNDS = {
    ding:  () => { tone(1320, 0, 0.18); tone(1760, 0.12, 0.25); },
    rise:  () => { tone(660, 0, 0.14); tone(880, 0.12, 0.14); tone(1320, 0.24, 0.3); },
    low:   () => { tone(260, 0, 0.35, 'triangle', 0.35); },
    alarm: () => { for (let i = 0; i < 3; i++) beep(i * 0.45); },   // 첫 경고: 삐빅! ×3
    beep:  () => beep(0),                                         // 이어지는 경고: 삐빅! ×1
    warn:  () => { tone(330, 0, 0.3, 'sawtooth', 0.22); tone(247, 0.3, 0.4, 'sawtooth', 0.22); },
    radar: () => { for (let i = 0; i < 3; i++) tone(1000, i * 0.28, 0.16, 'square', 0.22); },
    tick:  () => { for (let i = 0; i < 4; i++) tone(900, i * 0.25, 0.05, 'square', 0.15); },
    pop:   () => { tone(520, 0, 0.08, 'triangle', 0.35); },
    gear:  () => { tone(190, 0, 0.05, 'square', 0.1); },                        // 뽑기 집게가 움직이는 소리
    clunk: () => { tone(150, 0, 0.1, 'square', 0.3); tone(95, 0.05, 0.12, 'square', 0.3); },
    boing: () => { [300, 420, 340, 460].forEach((f, i) => tone(f, i * 0.09, 0.1, 'triangle', 0.3)); },
    crack1: () => { tone(440, 0, 0.12, 'square', 0.25); },                       // 상자를 두드릴 때마다 높아진다
    crack2: () => { tone(554, 0, 0.12, 'square', 0.28); tone(660, 0.07, 0.12, 'triangle', 0.25); },
    crack3: () => { [659, 784, 988, 1175].forEach((f, i) => tone(f, i * 0.12, 0.16, 'triangle', 0.28)); },
    fanfare: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.3, 'triangle', 0.3)); },
  };

  function play(name) { const s = getSettings(); if (s.soundOn && SOUNDS[name]) SOUNDS[name](); }
  function vibrate(pattern) { const s = getSettings(); if (s.vibrateOn && pattern && 'vibrate' in navigator) navigator.vibrate(pattern); }
  function hush() { clearTimeout(speakTimer); if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  function speak(text) {
    const s = getSettings();
    clearTimeout(speakTimer);
    if (!s.voiceOn || !text || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR'; u.pitch = DEFAULTS.voice.pitch; u.rate = DEFAULTS.voice.rate;
    const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('ko'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  // 미션 이벤트 하나를 소리·진동·음성으로
  function handle(event) {
    const f = feedbackFor(event);
    if (f.sound) play(f.sound);
    if (f.vibrate) vibrate(f.vibrate);
    if (f.speak && f.speakDelayMs) { clearTimeout(speakTimer); speakTimer = setTimeout(() => speak(f.speak), f.speakDelayMs); }
    else if (f.speak) speak(f.speak);
  }
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  return { open, play, vibrate, speak, hush, handle };
}
