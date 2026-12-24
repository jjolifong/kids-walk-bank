import test from 'node:test';
import assert from 'node:assert/strict';
import { weekdayFileName, isWeekdayFile, recordCount, signature, looksWiped, decideBackup, afterSave } from '../js/core/autoBackup.js';
import { createInitialState } from '../js/core/state.js';
import { makeEntry } from '../js/core/ledger.js';

const DAY = 86400000; const NOW = new Date(2026, 11, 25, 10).getTime();
const withLedger = (n) => { const s = createInitialState(1); s.profiles[0].ledger = Array.from({ length: n }, (_, i) => makeEntry({ type: 'sell', amount: 100, ts: i + 1 }, `e${i}`)); return s; };
const saved = (s, at = NOW, extra = {}) => afterSave({ mode: 'folder', ...extra }, s, at);

test('요일마다 파일 하나: 이레면 7개, 다음 주에는 같은 이름', () => {
  const names = Array.from({ length: 14 }, (_, i) => weekdayFileName(NOW + i * DAY));
  assert.equal(new Set(names).size, 7); assert.equal(names[0], '용돈은행_금.json'); assert.equal(names[0], names[7]);
  assert.ok(names.every(isWeekdayFile)); assert.ok(!isWeekdayFile('다른파일.json'));
});

test('바뀐 것이 있을 때만 저장한다', () => {
  const s = withLedger(5); const m = saved(s);
  assert.equal(decideBackup(m, s, NOW + 1, 'deposit').action, 'skip');
  assert.equal(decideBackup(m, withLedger(6), NOW + 1, 'deposit').action, 'save');
  assert.notEqual(signature(s), signature(withLedger(6)));
  assert.equal(signature(s), signature({ ...s, parent: { pinHash: 'x' } }));
});

test('켜지 않았거나 기록이 없으면 저장하지 않는다', () => {
  assert.equal(decideBackup({}, withLedger(5), NOW, 'manual').action, 'skip');
  assert.equal(decideBackup({ mode: 'folder' }, createInitialState(1), NOW, 'start').action, 'skip');
});

test('지워진 게임으로 좋은 백업을 덮지 않는다', () => {
  const m = saved(withLedger(10));
  for (const r of ['deposit', 'start', 'manual']) {
    assert.equal(decideBackup(m, createInitialState(1), NOW + DAY, r).action, 'pause');
    assert.equal(decideBackup(m, withLedger(2), NOW + DAY, r).action, 'pause');
  }
  assert.equal(decideBackup(m, withLedger(8), NOW + DAY, 'deposit').action, 'save');   // 테스트 기록을 조금 지운 정도는 괜찮다
  assert.equal(looksWiped(0, 0), false);
  assert.equal(decideBackup({ ...m, paused: true }, withLedger(20), NOW + DAY, 'deposit').action, 'pause');   // 부모가 확인할 때까지 멈춘다
});

test('허용 창은 저금할 때나 며칠 저장하지 못했을 때만', () => {
  const m = saved(withLedger(5)); const s = withLedger(6);
  assert.equal(decideBackup(m, s, NOW + DAY, 'deposit').ask, true);
  assert.equal(decideBackup(m, s, NOW + DAY, 'start').ask, false);
  assert.equal(decideBackup(m, s, NOW + 3 * DAY, 'start').ask, true);
});

test('내려받기 방식은 일주일에 한 번', () => {
  const m = saved(withLedger(5), NOW, { mode: 'download' }); const s = withLedger(6);
  assert.equal(decideBackup(m, s, NOW + 6 * DAY, 'deposit').action, 'skip');
  assert.equal(decideBackup(m, s, NOW + 7 * DAY, 'start').action, 'save');
});

test('저장하면 멈춤·실패 표시가 풀린다', () => {
  const m = afterSave({ mode: 'folder', paused: true, fail: 'denied' }, withLedger(3), NOW);
  assert.equal(m.paused, false); assert.equal(m.fail, null); assert.equal(m.records, recordCount(withLedger(3)));
});
