// 아이가 스스로 정하는 목표 속도: [−] 4.5 [+]. 이보다 느려지면 알람이 울린다. 홈과 걷는 화면에서 함께 쓴다.
import { h, show } from './dom.js';
import { DEFAULTS } from '../core/defaults.js';
import { targetKmhOf, stepTargetKmh, starsFor, buildTiers, minutesFor } from '../core/mission.js';
import { starRow } from './art.js';

// distanceM을 주면 그 속도로 걸리는 시간도 보여 준다
export function paceRow(ctx, { distanceM = null, onChange = () => {} } = {}) {
  const mid = h('div', { class: 'pace-mid', role: 'status' });
  const step = (dir) => () => {
    const next = stepTargetKmh(ctx.state.settings, dir);
    if (next === targetKmhOf(ctx.state.settings)) { ctx.toast(dir > 0 ? '이 정도면 충분해!' : '이보다 느리면 거리가 안 올라가!'); return; }
    ctx.update((st) => ({ ...st, settings: { ...st.settings, targetKmh: next } }));
    paint(); onChange(next);
  };
  function paint() {
    const s = ctx.state.settings; const kmh = targetKmhOf(s); const stars = starsFor(kmh, buildTiers(s.star1Kmh, s.star2Kmh));
    show(mid, h('b', {}, `목표 시속 ${kmh.toFixed(1)}km`, stars ? starRow(stars, 18) : null),
      h('small', {}, distanceM ? `${distanceM}m 걷는 데 약 ${minutesFor(distanceM, kmh)}분` : '이보다 느리면 알람!'));
  }
  paint();
  return h('div', { class: 'pace-row' },
    h('button', { 'aria-label': `목표 속도 ${DEFAULTS.mission.targetStepKmh} 낮추기`, onclick: step(-1) }, '−'), mid,
    h('button', { 'aria-label': `목표 속도 ${DEFAULTS.mission.targetStepKmh} 높이기`, onclick: step(1) }, '+'));
}
