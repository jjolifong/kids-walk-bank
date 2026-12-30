// 홈의 움직이는 그림: 주인공과 짝꿍이 나란히 걷다가 가끔 뛰고, 뒤 풍경이 지나간다. 오늘 다 걸었으면 멈춰서 기뻐한다.
import { h } from './dom.js';
import { buddyImg, heroImg, setSize } from './art.js';

const DOT = 4.5;                                              // 그림 속 점 하나의 크기(px). css/toy.css의 --d와 같다
const LAYERS = [['cloud', 120], ['far', 70], ['hill', 26], ['ground', 9]];   // 뒤에서 앞으로, 한 바퀴 도는 시간(초)
const WALK = { steps: 44, ms: 230, speed: 1 };                // 10초쯤 걷고
const RUN = { steps: 26, ms: 125, speed: 2.4 };               // 3초쯤 뛴다
const CHEER_MS = 190;
const GAIT = ['walk', 'pass', 'run', 'tuck'];

/**
 * done: 오늘은 끝(멈춰서 기뻐함). line: 짝꿍이 하는 말, runLine: 뛸 때 하는 말(없으면 line 그대로).
 * 반환 { el, stop } — 화면을 떠날 때 stop()을 부른다.
 */
export function createTrail(ctx, { done = false, line, runLine = line, onHero, onBuddy, extra }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // 폰에서 애니메이션을 꺼 두었으면 풍경은 멈추고 천천히 걷기만 한다
  const layers = LAYERS.map(([name]) => h('div', { class: 'lay', style: { backgroundImage: `url(assets/ui/trail-${name}.svg)` } }));
  const actor = (cls, label, onclick, poses, img) => {
    const pics = Object.fromEntries(poses.map((p) => [p, img(p)]));
    const body = h('span', { class: 'bod' }, Object.values(pics));
    return { el: h('button', { class: `who ${cls}`, 'aria-label': label, onclick }, body), pose: (p, up = 0) => {
      for (const [k, el] of Object.entries(pics)) el.classList.toggle('on', k === p);
      body.style.transform = up ? `translateY(${-up * DOT}px)` : '';
    } };
  };
  const hero = actor('hero', '나 꾸미기', onHero, done ? ['front'] : GAIT, (p) => heroImg(ctx, p));
  const buddy = actor('buddy', '짝꿍 바꾸기', onBuddy, done ? ['jump'] : GAIT, (p) => buddyImg(ctx, p));
  setSize(buddy.el, ctx, done ? 'jump' : 'walk');
  const words = h('div', {}, line);
  const el = h('div', { class: 'trail' }, layers, [14, 19, 52, 56].map((x) => h('i', { class: 'puff', style: { left: `${x}%` } })),
    buddy.el, hero.el, h('div', { class: 'nine bub' }, words), extra);

  let running = false; let beat = 0; let left = WALK.steps; let timer = 0; let alive = true;
  const moves = done || calm ? [] : layers.map((x, i) => x.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-25%)' }], { duration: LAYERS[i][1] * 1000, iterations: Infinity }));

  function change() {
    running = !running; const now = running ? RUN : WALK;
    left = now.steps; words.textContent = running ? runLine : line;
    el.classList.toggle('run', running); moves.forEach((m) => { m.playbackRate = now.speed; });
  }
  function step() {
    beat += 1; const a = beat % 2 === 1;
    if (done) { hero.pose('front', beat % 4 === 1 ? 2 : 0); buddy.pose('jump', beat % 4 < 2 ? 0 : 2); return CHEER_MS; }
    if (!calm && left-- <= 0) change();
    // 짝꿍은 반 박자 어긋나게 발을 디딘다
    if (running) { hero.pose(a ? 'run' : 'tuck', a ? 2 : 0); buddy.pose(a ? 'tuck' : 'run', a ? 0 : 2); return RUN.ms; }
    hero.pose(a ? 'walk' : 'pass', a ? 0 : 1); buddy.pose(a ? 'pass' : 'walk', a ? 1 : 0);
    return calm ? WALK.ms * 2 : WALK.ms;
  }
  const loop = () => { clearTimeout(timer); if (alive && !document.hidden) timer = setTimeout(loop, step()); };
  const onVisibility = () => { moves.forEach((m) => (document.hidden ? m.pause() : m.play())); loop(); };   // 안 보일 때는 쉬어 배터리를 아낀다
  document.addEventListener('visibilitychange', onVisibility);
  if (done && calm) { hero.pose('front'); buddy.pose('jump'); } else loop();

  return { el, stop() { alive = false; clearTimeout(timer); moves.forEach((m) => m.cancel()); document.removeEventListener('visibilitychange', onVisibility); } };
}
