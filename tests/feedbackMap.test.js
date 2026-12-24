import test from 'node:test';
import assert from 'node:assert/strict';
import { feedbackFor } from '../js/core/feedbackMap.js';

test('계획서 3.4 표의 문구', () => {
  assert.equal(feedbackFor({ type: 'slot', index: 2, total: 4, stars: 0 }).speak, '삐빅! 2번 친구 등장! 멈추고 확인!');
  assert.equal(feedbackFor({ type: 'tooFast' }).speak, '바퀴 감지! 걸어야 올라가!');
  assert.equal(feedbackFor({ type: 'slow' }).speak, '조금만 더 빠르게 걷자!');
  assert.equal(feedbackFor({ type: 'slow', repeat: true, speak: true }).speak, '조금 더 힘내!');
  assert.equal(feedbackFor({ type: 'slow', speak: false }).speak, null);
  assert.equal(feedbackFor({ type: 'slow' }).sound, 'alarm'); assert.equal(feedbackFor({ type: 'slow', repeat: true }).sound, 'beep');
  assert.equal(feedbackFor({ type: 'gpsWeak' }).speak, '위치 찾는 중. 잠깐만!');
  assert.equal(feedbackFor({ type: 'slot', index: 1, total: 4, stars: 1 }).speak, '삐빅! 1번 친구 등장! 별 하나! 귀한 친구가 더 잘 나와! 멈추고 확인!');
  assert.equal(feedbackFor({ type: 'slot', index: 3, total: 4, stars: 2 }).speak, '삐빅! 3번 친구 등장! 별 둘! 전설 친구가 더 잘 나와! 멈추고 확인!');
  assert.equal(feedbackFor({ type: 'hiddenReturn' }).speak, '화면을 벗어나면 기록이 멈춰!');
  assert.equal(feedbackFor({ type: 'success' }).speak, '목표 클리어! 상점 열림! 멈추고 화면을 봐!');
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
