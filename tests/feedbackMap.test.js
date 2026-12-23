import test from 'node:test';
import assert from 'node:assert/strict';
import { feedbackFor } from '../js/core/feedbackMap.js';

test('계획서 3.4 표의 문구', () => {
  assert.equal(feedbackFor({ type: 'slot', index: 2, total: 4, stars: 0 }).speak, '2번째 신호 포착! 멈춰서 화면을 켜면 잡을 수 있어요');
  assert.equal(feedbackFor({ type: 'tooFast' }).speak, '탈것은 안 돼요!');
  assert.equal(feedbackFor({ type: 'slow' }).speak, '조금 더 빠르게 걸어볼까?');
  assert.equal(feedbackFor({ type: 'slow', speak: false }).speak, null);
  assert.equal(feedbackFor({ type: 'gpsWeak' }).speak, '신호를 찾고 있어요');
  assert.equal(feedbackFor({ type: 'slot', index: 1, total: 4, stars: 1 }).speak, '1번째 신호 포착! 별 하나! 좋은 친구가 더 잘 나와요! 멈춰서 화면을 켜면 잡을 수 있어요');
  assert.equal(feedbackFor({ type: 'slot', index: 3, total: 4, stars: 2 }).speak, '3번째 신호 포착! 별 둘! 전설 친구가 더 잘 나와요! 멈춰서 화면을 켜면 잡을 수 있어요');
  assert.equal(feedbackFor({ type: 'hiddenReturn' }).speak, '화면을 벗어난 동안은 기록이 멈춰요');
  assert.equal(feedbackFor({ type: 'success' }).speak, '목표 달성! 멈춰서 화면을 켜 보세요!');
});
test('진동 횟수: 신호 포착 2회, 탈것 3회, 성공은 길게-짧게-길게', () => {
  const count = (e) => feedbackFor(e).vibrate.filter((_, i) => i % 2 === 0).length;
  assert.equal(count({ type: 'slot', index: 1, total: 4, stars: 0 }), 2);
  assert.equal(count({ type: 'tooFast' }), 3);
  assert.equal(count({ type: 'slow' }), 3);
  assert.deepEqual(feedbackFor({ type: 'success' }).vibrate, [600, 150, 150, 150, 600]);
});
test('모르는 이벤트는 아무것도 하지 않는다', () => {
  assert.deepEqual(feedbackFor({ type: 'zzz' }), { sound: null, vibrate: null, speak: null });
});
